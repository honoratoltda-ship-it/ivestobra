from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import uuid
import bcrypt
import jwt
import asyncio
import logging
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Any, Dict
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Response, UploadFile, File, Form, Query
from fastapi.responses import JSONResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr, field_validator

try:
    import resend as _resend_module
except ImportError:
    _resend_module = None

# ---------- Configuration ----------
MONGO_URL = os.environ['MONGO_URL']
DB_NAME = os.environ['DB_NAME']
JWT_SECRET = os.environ['JWT_SECRET']
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_MINUTES = 60 * 24  # 24 hours

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

app = FastAPI(title="Gestão de Obra e Investimento API")
api = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("gestao")

# ---------- Email (Resend) ----------
RESEND_API_KEY = os.environ.get("RESEND_API_KEY", "").strip()
SENDER_EMAIL = os.environ.get("SENDER_EMAIL", "onboarding@resend.dev").strip()
CONTACT_EMAIL = os.environ.get("CONTACT_EMAIL", "honoratoimv@gmail.com").strip()
if RESEND_API_KEY and _resend_module:
    _resend_module.api_key = RESEND_API_KEY
    EMAIL_ENABLED = True
    logger.info("[EMAIL] Resend ativo")
else:
    EMAIL_ENABLED = False
    logger.info("[EMAIL] Resend em modo MOCK (sem API key)")

async def send_email_safe(to: str, subject: str, html: str, attachments: Optional[List[Dict[str, Any]]] = None) -> Dict[str, Any]:
    if not EMAIL_ENABLED or not _resend_module:
        logger.info(f"[EMAIL MOCK] to={to} subject={subject!r} attachments={len(attachments or [])}")
        return {"status": "mock", "to": to}
    try:
        params: Dict[str, Any] = {"from": SENDER_EMAIL, "to": [to], "subject": subject, "html": html}
        if attachments:
            params["attachments"] = attachments
        result = await asyncio.to_thread(_resend_module.Emails.send, params)
        logger.info(f"[EMAIL] Enviado id={result.get('id')} to={to}")
        return {"status": "sent", "id": result.get("id")}
    except Exception as e:
        logger.error(f"[EMAIL] Falha: {e}")
        return {"status": "error", "error": str(e)}

# ---------- Attachment validation ----------
MAX_ATTACHMENT_BYTES = 7 * 1024 * 1024  # ~5MB file => ~6.7MB base64

def validate_attachment(b64: Optional[str], name: Optional[str]) -> None:
    if not b64:
        return
    if len(b64) > MAX_ATTACHMENT_BYTES:
        raise HTTPException(status_code=413, detail="Anexo demasiado grande (máx. 5MB)")
    # Accept data URI or raw base64
    if "," in b64[:100]:
        header = b64.split(",", 1)[0].lower()
        if not header.startswith("data:"):
            raise HTTPException(status_code=400, detail="Formato de anexo inválido")
        mime = header[5:].split(";", 1)[0]
        allowed = ("application/pdf", "image/")
        if not any(mime.startswith(a) for a in allowed):
            raise HTTPException(status_code=400, detail="Tipo de ficheiro não permitido. Use PDF ou imagem.")

# ---------- Helpers ----------
def now_utc() -> datetime:
    return datetime.now(timezone.utc)

def iso(dt: Optional[datetime]) -> Optional[str]:
    if not dt:
        return None
    if isinstance(dt, str):
        return dt
    return dt.isoformat()

def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()

def verify_password(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode(), hashed.encode())
    except Exception:
        return False

def create_access_token(user_id: str, email: str, role: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "role": role,
        "exp": now_utc() + timedelta(minutes=ACCESS_TOKEN_MINUTES),
        "type": "access",
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def clean_doc(doc: Dict[str, Any]) -> Dict[str, Any]:
    if not doc:
        return doc
    doc.pop("_id", None)
    doc.pop("password_hash", None)
    for k, v in list(doc.items()):
        if isinstance(v, datetime):
            doc[k] = v.isoformat()
    return doc

async def get_current_user(request: Request) -> Dict[str, Any]:
    auth = request.headers.get("Authorization", "")
    token = None
    if auth.startswith("Bearer "):
        token = auth[7:]
    else:
        token = request.cookies.get("access_token")
    if not token:
        raise HTTPException(status_code=401, detail="Não autenticado")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user = await db.users.find_one({"id": payload["sub"]})
        if not user:
            raise HTTPException(status_code=401, detail="Utilizador não encontrado")
        return clean_doc(user)
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Sessão expirada")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token inválido")

def require_roles(*roles: str):
    async def dep(user = Depends(get_current_user)):
        if user.get("role") not in roles and "admin" not in roles:
            # admin always allowed
            if user.get("role") != "admin":
                raise HTTPException(status_code=403, detail="Sem permissão")
        return user
    return dep

def is_writer(user: Dict[str, Any]) -> bool:
    return user.get("role") in ("admin", "gestor", "financeiro")

def require_writer(user = Depends(get_current_user)):
    if not is_writer(user):
        raise HTTPException(status_code=403, detail="Perfil de leitura não pode alterar dados")
    return user

# ---------- Models ----------
class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: str = "leitura"  # admin, gestor, financeiro, leitura

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserOut(BaseModel):
    id: str
    name: str
    email: str
    role: str
    created_at: Optional[str] = None

class Obra(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    nome: str
    referencia: str = ""
    morada: str = ""
    tipo_imovel: str = ""
    area_m2: float = 0
    data_inicio: Optional[str] = None
    duracao_meses: Optional[int] = None
    data_fim_estimada: Optional[str] = None
    valor_aquisicao: float = 0
    valor_venda_estimado: float = 0
    comissao_imobiliaria: float = 5.0  # %
    margem_alvo: float = 20.0  # %
    observacoes: str = ""
    estado: str = "planeamento"  # planeamento, em_curso, pausada, concluida, vendida
    created_at: Optional[str] = None
    updated_at: Optional[str] = None

class Fase(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    obra_id: str
    nome: str
    orcamento_previsto: float = 0
    custo_real: float = 0
    data_inicio: Optional[str] = None
    data_fim_prevista: Optional[str] = None
    data_fim_real: Optional[str] = None
    fornecedor_id: Optional[str] = None
    percentagem: float = 0
    notas: str = ""
    estado: str = "pendente"  # pendente, em_curso, concluida, atrasada

class Fornecedor(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    nome: str
    nif: str = ""
    contacto_pessoa: str = ""
    email: str = ""
    telefone: str = ""
    morada: str = ""
    categoria: str = ""  # construcao, eletricidade, canalizacao, etc
    prazo_entrega_dias: int = 0
    condicoes_pagamento: str = ""
    avaliacao: float = 0  # 0-5
    notas: str = ""

class ItemOrcamento(BaseModel):
    descricao: str
    quantidade: float = 1
    unidade: str = "un"
    preco_unitario: float = 0
    subtotal: float = 0

class Orcamento(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    obra_id: str
    fornecedor_id: Optional[str] = None
    titulo: str
    estado: str = "pendente"  # pendente, aprovado, rejeitado
    valor_total: float = 0
    prazo_dias: int = 0
    condicoes_pagamento: str = ""
    notas: str = ""
    anexo_base64: Optional[str] = None
    anexo_nome: Optional[str] = None
    itens: List[ItemOrcamento] = []
    created_at: Optional[str] = None

    @field_validator("anexo_base64")
    @classmethod
    def _val_anexo(cls, v):
        if v and len(v) > MAX_ATTACHMENT_BYTES:
            raise ValueError("Anexo demasiado grande (máx. 5MB)")
        return v

class Cotacao(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    obra_id: str
    fase_id: Optional[str] = None
    titulo: str
    descricao: str = ""
    propostas: List[Dict[str, Any]] = []  # [{fornecedor_id, preco, prazo_dias, condicoes, observacoes}]
    estado: str = "aberta"  # aberta, fechada
    created_at: Optional[str] = None

class Fatura(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    obra_id: str
    fase_id: Optional[str] = None
    fornecedor_id: Optional[str] = None
    numero: str
    data_emissao: Optional[str] = None
    data_vencimento: Optional[str] = None
    subtotal: float = 0
    iva: float = 0
    total: float = 0
    estado: str = "pendente"  # pendente, pago, vencido, parcial
    anexo_base64: Optional[str] = None
    anexo_nome: Optional[str] = None
    notas: str = ""
    created_at: Optional[str] = None

    @field_validator("anexo_base64")
    @classmethod
    def _val_anexo_f(cls, v):
        if v and len(v) > MAX_ATTACHMENT_BYTES:
            raise ValueError("Anexo demasiado grande (máx. 5MB)")
        return v

class Pagamento(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    fatura_id: str
    data_pagamento: Optional[str] = None
    valor: float = 0
    metodo: str = "transferencia"  # transferencia, mbway, cheque, numerario, cartao
    referencia: str = ""
    observacoes: str = ""

class Despesa(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    obra_id: str
    categoria: str  # aquisicao, projeto, licencas, demolicao, materiais, mao_de_obra, especialidades, transporte, aluguer, taxas, impostos, marketing, comissao, imprevistos, financiamento
    descricao: str
    valor: float = 0
    data: Optional[str] = None
    notas: str = ""

class Lead(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    nome: str
    empresa: str = ""
    email: EmailStr
    telefone: str = ""
    tipo_pedido: str = "contacto"  # contacto, proposta, orcamento, fornecedor
    imovel_obra: str = ""
    mensagem: str = ""
    orcamento_estimado: Optional[float] = None
    anexo_base64: Optional[str] = None
    anexo_nome: Optional[str] = None
    estado: str = "novo"  # novo, em_analise, respondido, fechado
    created_at: Optional[str] = None

# ---------- Auth Endpoints ----------
@api.post("/auth/register")
async def register(data: UserCreate):
    email = data.email.lower()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email já registado")
    if data.role not in ("admin", "gestor", "financeiro", "leitura"):
        raise HTTPException(status_code=400, detail="Perfil inválido")
    user_id = str(uuid.uuid4())
    doc = {
        "id": user_id,
        "name": data.name,
        "email": email,
        "password_hash": hash_password(data.password),
        "role": data.role,
        "created_at": now_utc().isoformat(),
    }
    await db.users.insert_one(doc)
    token = create_access_token(user_id, email, data.role)
    return {
        "token": token,
        "user": {"id": user_id, "name": data.name, "email": email, "role": data.role},
    }

@api.post("/auth/login")
async def login(data: UserLogin):
    email = data.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Credenciais inválidas")
    token = create_access_token(user["id"], user["email"], user["role"])
    return {
        "token": token,
        "user": {"id": user["id"], "name": user["name"], "email": user["email"], "role": user["role"]},
    }

@api.get("/auth/me")
async def me(user = Depends(get_current_user)):
    return user

@api.get("/auth/users")
async def list_users(user = Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Só administradores")
    users = await db.users.find().to_list(500)
    return [clean_doc(u) for u in users]

# ---------- Generic CRUD Factory ----------
def make_crud(prefix: str, collection_name: str, model_cls):
    @api.get(f"/{prefix}")
    async def list_items(user = Depends(get_current_user)):
        items = await db[collection_name].find().sort("created_at", -1).to_list(2000)
        return [clean_doc(i) for i in items]

    @api.post(f"/{prefix}")
    async def create_item(payload: dict, user = Depends(require_writer)):
        obj = model_cls(**payload)
        doc = obj.model_dump()
        doc["created_at"] = now_utc().isoformat()
        doc["updated_at"] = now_utc().isoformat()
        await db[collection_name].insert_one(doc.copy())
        return clean_doc(doc)

    @api.get(f"/{prefix}/{{item_id}}")
    async def get_item(item_id: str, user = Depends(get_current_user)):
        item = await db[collection_name].find_one({"id": item_id})
        if not item:
            raise HTTPException(status_code=404, detail="Não encontrado")
        return clean_doc(item)

    @api.put(f"/{prefix}/{{item_id}}")
    async def update_item(item_id: str, payload: dict, user = Depends(require_writer)):
        payload.pop("id", None)
        payload.pop("_id", None)
        payload["updated_at"] = now_utc().isoformat()
        result = await db[collection_name].find_one_and_update(
            {"id": item_id}, {"$set": payload}, return_document=True
        )
        if not result:
            raise HTTPException(status_code=404, detail="Não encontrado")
        return clean_doc(result)

    @api.delete(f"/{prefix}/{{item_id}}")
    async def delete_item(item_id: str, user = Depends(require_writer)):
        r = await db[collection_name].delete_one({"id": item_id})
        if r.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Não encontrado")
        return {"ok": True}

make_crud("obras", "obras", Obra)
make_crud("fases", "fases", Fase)
make_crud("fornecedores", "fornecedores", Fornecedor)
make_crud("orcamentos", "orcamentos", Orcamento)
make_crud("cotacoes", "cotacoes", Cotacao)
make_crud("faturas", "faturas", Fatura)
make_crud("pagamentos", "pagamentos", Pagamento)
make_crud("despesas", "despesas", Despesa)

# ---------- Filtered endpoints ----------
@api.get("/obras/{obra_id}/fases")
async def fases_da_obra(obra_id: str, user = Depends(get_current_user)):
    items = await db.fases.find({"obra_id": obra_id}).to_list(500)
    return [clean_doc(i) for i in items]

@api.get("/obras/{obra_id}/faturas")
async def faturas_da_obra(obra_id: str, user = Depends(get_current_user)):
    items = await db.faturas.find({"obra_id": obra_id}).to_list(500)
    return [clean_doc(i) for i in items]

@api.get("/obras/{obra_id}/orcamentos")
async def orcamentos_da_obra(obra_id: str, user = Depends(get_current_user)):
    items = await db.orcamentos.find({"obra_id": obra_id}).to_list(500)
    return [clean_doc(i) for i in items]

@api.get("/obras/{obra_id}/despesas")
async def despesas_da_obra(obra_id: str, user = Depends(get_current_user)):
    items = await db.despesas.find({"obra_id": obra_id}).to_list(500)
    return [clean_doc(i) for i in items]

@api.get("/faturas/{fatura_id}/pagamentos")
async def pagamentos_fatura(fatura_id: str, user = Depends(get_current_user)):
    items = await db.pagamentos.find({"fatura_id": fatura_id}).to_list(500)
    return [clean_doc(i) for i in items]

# ---------- Leads (público + admin) ----------
@api.post("/public/leads")
async def create_lead(payload: dict):
    # No auth required
    try:
        obj = Lead(**payload)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Dados inválidos: {e}")
    doc = obj.model_dump()
    validate_attachment(doc.get("anexo_base64"), doc.get("anexo_nome"))
    doc["created_at"] = now_utc().isoformat()
    await db.leads.insert_one(doc.copy())
    logger.info(f"[LEAD] Novo pedido de {doc['nome']} <{doc['email']}> tipo={doc['tipo_pedido']}")

    tipo = doc.get("tipo_pedido", "contacto").capitalize()
    html = f"""
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px">
      <h2 style="color:#1B4332;border-bottom:2px solid #1B4332;padding-bottom:10px">Novo pedido recebido</h2>
      <table style="width:100%;border-collapse:collapse">
        <tr><td style="padding:8px 0;color:#666"><b>Tipo</b></td><td style="padding:8px 0">{tipo}</td></tr>
        <tr><td style="padding:8px 0;color:#666"><b>Nome</b></td><td style="padding:8px 0">{doc.get('nome','')}</td></tr>
        <tr><td style="padding:8px 0;color:#666"><b>Empresa</b></td><td style="padding:8px 0">{doc.get('empresa','') or '—'}</td></tr>
        <tr><td style="padding:8px 0;color:#666"><b>Email</b></td><td style="padding:8px 0"><a href="mailto:{doc.get('email','')}">{doc.get('email','')}</a></td></tr>
        <tr><td style="padding:8px 0;color:#666"><b>Telefone</b></td><td style="padding:8px 0">{doc.get('telefone','') or '—'}</td></tr>
        <tr><td style="padding:8px 0;color:#666"><b>Imóvel / obra</b></td><td style="padding:8px 0">{doc.get('imovel_obra','') or '—'}</td></tr>
        <tr><td style="padding:8px 0;color:#666"><b>Orçamento est.</b></td><td style="padding:8px 0">{doc.get('orcamento_estimado') or '—'}</td></tr>
      </table>
      <h3 style="color:#1B4332;margin-top:20px">Mensagem</h3>
      <p style="background:#F5F5F1;padding:14px;border-left:3px solid #1B4332;white-space:pre-wrap">{doc.get('mensagem','')}</p>
      <p style="color:#888;font-size:12px;margin-top:30px">Recebido em {doc.get('created_at','')[:19].replace('T',' ')}</p>
    </div>
    """
    # Prepare attachment for Resend if present
    attachments = None
    anexo_b64 = doc.get("anexo_base64")
    if anexo_b64:
        raw_b64 = anexo_b64.split(",", 1)[1] if "," in anexo_b64[:100] else anexo_b64
        attachments = [{"filename": doc.get("anexo_nome") or "anexo", "content": raw_b64}]
    email_result = await send_email_safe(
        to=CONTACT_EMAIL,
        subject=f"[Gestão de Obra] Novo {tipo.lower()} de {doc.get('nome','')}",
        html=html,
        attachments=attachments,
    )
    return {
        "ok": True, "id": doc["id"],
        "mensagem": "Pedido recebido com sucesso. Entraremos em contacto brevemente.",
        "email_status": email_result.get("status"),
    }

@api.get("/leads")
async def list_leads(user = Depends(get_current_user)):
    items = await db.leads.find().sort("created_at", -1).to_list(1000)
    return [clean_doc(i) for i in items]

@api.put("/leads/{lead_id}")
async def update_lead(lead_id: str, payload: dict, user = Depends(require_writer)):
    payload.pop("id", None)
    payload.pop("_id", None)
    r = await db.leads.find_one_and_update({"id": lead_id}, {"$set": payload}, return_document=True)
    if not r:
        raise HTTPException(status_code=404, detail="Lead não encontrada")
    return clean_doc(r)

@api.delete("/leads/{lead_id}")
async def delete_lead(lead_id: str, user = Depends(require_writer)):
    r = await db.leads.delete_one({"id": lead_id})
    if r.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Lead não encontrada")
    return {"ok": True}

# ---------- Dashboard ----------
@api.get("/dashboard/kpis")
async def dashboard_kpis(user = Depends(get_current_user)):
    obras = await db.obras.find().to_list(1000)
    faturas = await db.faturas.find().to_list(5000)
    pagamentos = await db.pagamentos.find().to_list(5000)
    despesas = await db.despesas.find().to_list(5000)
    fases = await db.fases.find().to_list(5000)

    obras_ativas = len([o for o in obras if o.get("estado") in ("planeamento", "em_curso")])
    custo_previsto = sum(float(f.get("orcamento_previsto", 0)) for f in fases)
    custo_real = sum(float(d.get("valor", 0)) for d in despesas)
    valor_faturado = sum(float(f.get("total", 0)) for f in faturas)
    valor_pago = sum(float(p.get("valor", 0)) for p in pagamentos)
    valor_pendente = valor_faturado - valor_pago

    # Lucro estimado
    total_venda = sum(float(o.get("valor_venda_estimado", 0)) for o in obras)
    total_aquisicao = sum(float(o.get("valor_aquisicao", 0)) for o in obras)
    total_comissao = sum(
        float(o.get("valor_venda_estimado", 0)) * float(o.get("comissao_imobiliaria", 0)) / 100
        for o in obras
    )
    lucro_estimado = total_venda - total_aquisicao - custo_real - total_comissao
    investimento_total = total_aquisicao + custo_real
    roi = (lucro_estimado / investimento_total * 100) if investimento_total > 0 else 0

    # Alertas
    hoje = now_utc().date().isoformat()
    alertas = []
    for f in faturas:
        if f.get("estado") not in ("pago",) and f.get("data_vencimento") and f.get("data_vencimento") < hoje:
            alertas.append({"tipo": "fatura_vencida", "mensagem": f"Fatura {f.get('numero')} vencida", "id": f.get("id")})
    for fase in fases:
        if fase.get("orcamento_previsto") and float(fase.get("custo_real", 0)) > float(fase.get("orcamento_previsto", 0)) * 1.1:
            alertas.append({"tipo": "derrapagem", "mensagem": f"Fase {fase.get('nome')} ultrapassou orçamento", "id": fase.get("id")})
    for fase in fases:
        if fase.get("data_fim_prevista") and fase.get("data_fim_prevista") < hoje and fase.get("estado") != "concluida":
            alertas.append({"tipo": "atraso", "mensagem": f"Fase {fase.get('nome')} em atraso", "id": fase.get("id")})

    # Gastos por mês
    gastos_por_mes: Dict[str, float] = {}
    for d in despesas:
        data = d.get("data") or d.get("created_at") or ""
        if isinstance(data, str) and len(data) >= 7:
            mes = data[:7]
            gastos_por_mes[mes] = gastos_por_mes.get(mes, 0) + float(d.get("valor", 0))

    # Custo previsto vs real por obra
    por_obra = []
    for o in obras:
        fases_obra = [f for f in fases if f.get("obra_id") == o.get("id")]
        desp_obra = [d for d in despesas if d.get("obra_id") == o.get("id")]
        prev = sum(float(f.get("orcamento_previsto", 0)) for f in fases_obra)
        real = sum(float(d.get("valor", 0)) for d in desp_obra)
        por_obra.append({"obra_id": o.get("id"), "nome": o.get("nome"), "previsto": prev, "real": real})

    leads_novas = await db.leads.count_documents({"estado": "novo"})

    return {
        "obras_ativas": obras_ativas,
        "custo_previsto": custo_previsto,
        "custo_real": custo_real,
        "orcamento_consumido_pct": (custo_real / custo_previsto * 100) if custo_previsto > 0 else 0,
        "valor_faturado": valor_faturado,
        "valor_pago": valor_pago,
        "valor_pendente": valor_pendente,
        "lucro_estimado": lucro_estimado,
        "roi": roi,
        "investimento_total": investimento_total,
        "alertas": alertas,
        "gastos_por_mes": sorted([{"mes": k, "valor": v} for k, v in gastos_por_mes.items()], key=lambda x: x["mes"]),
        "por_obra": por_obra,
        "leads_novas": leads_novas,
    }

# ---------- Alertas ----------
@api.get("/alertas")
async def list_alertas(user = Depends(get_current_user)):
    faturas = await db.faturas.find().to_list(5000)
    fases = await db.fases.find().to_list(5000)
    leads_novas = await db.leads.find({"estado": "novo"}).sort("created_at", -1).to_list(200)
    obras = await db.obras.find().to_list(1000)
    obra_map = {o["id"]: o.get("nome", "") for o in obras}

    hoje = now_utc().date().isoformat()
    out = []
    for f in faturas:
        if f.get("estado") != "pago" and f.get("data_vencimento") and f.get("data_vencimento") < hoje:
            out.append({
                "tipo": "fatura_vencida", "titulo": f"Fatura {f.get('numero')} vencida",
                "mensagem": f"Obra: {obra_map.get(f.get('obra_id'),'—')} · Vencida em {f.get('data_vencimento')}",
                "severidade": "error", "entity": "fatura", "entity_id": f.get("id"),
                "created_at": f.get("created_at"),
            })
    for fase in fases:
        prev = float(fase.get("orcamento_previsto", 0) or 0)
        real = float(fase.get("custo_real", 0) or 0)
        if prev > 0 and real > prev * 1.1:
            out.append({
                "tipo": "derrapagem",
                "titulo": f"Fase {fase.get('nome')} ultrapassou orçamento",
                "mensagem": f"Obra: {obra_map.get(fase.get('obra_id'),'—')} · Previsto: {prev:.2f}€ · Real: {real:.2f}€",
                "severidade": "warning", "entity": "fase", "entity_id": fase.get("id"),
                "created_at": fase.get("created_at"),
            })
        if fase.get("data_fim_prevista") and fase.get("data_fim_prevista") < hoje and fase.get("estado") != "concluida":
            out.append({
                "tipo": "atraso", "titulo": f"Fase {fase.get('nome')} em atraso",
                "mensagem": f"Obra: {obra_map.get(fase.get('obra_id'),'—')} · Fim previsto {fase.get('data_fim_prevista')}",
                "severidade": "warning", "entity": "fase", "entity_id": fase.get("id"),
                "created_at": fase.get("created_at"),
            })
    for ld in leads_novas:
        out.append({
            "tipo": "lead_nova", "titulo": f"Nova lead: {ld.get('nome')}",
            "mensagem": f"{ld.get('tipo_pedido','contacto').capitalize()} · {ld.get('email')}",
            "severidade": "info", "entity": "lead", "entity_id": ld.get("id"),
            "created_at": ld.get("created_at"),
        })
    # sort by severity then date desc
    sev_order = {"error": 0, "warning": 1, "info": 2}
    out.sort(key=lambda a: (sev_order.get(a.get("severidade"), 3), a.get("created_at") or ""), reverse=False)
    return out

# ---------- Contact info público ----------
@api.get("/public/contact")
async def public_contact():
    return {
        "email": os.environ.get("CONTACT_EMAIL", "honoratoimv@gmail.com"),
        "telefone": os.environ.get("CONTACT_PHONE", "+351918139370"),
    }

@api.get("/")
async def root():
    return {"app": "Gestão de Obra e Investimento", "version": "1.0"}

# ---------- Seed ----------
SAMPLE_OBRAS = [
    {
        "nome": "Reabilitação Baixa Lisboa", "referencia": "LX-001",
        "morada": "Rua da Prata 45, 1100-417 Lisboa", "tipo_imovel": "Apartamento T3",
        "area_m2": 120, "data_inicio": "2025-01-15", "duracao_meses": 8,
        "data_fim_estimada": "2025-09-15", "valor_aquisicao": 380000,
        "valor_venda_estimado": 620000, "comissao_imobiliaria": 5.0,
        "margem_alvo": 25, "estado": "em_curso",
        "observacoes": "Prédio pombalino com valor patrimonial.",
    },
    {
        "nome": "Moradia Cascais Mar", "referencia": "CSC-002",
        "morada": "Av. Marginal 220, Cascais", "tipo_imovel": "Moradia V4",
        "area_m2": 280, "data_inicio": "2024-10-01", "duracao_meses": 12,
        "data_fim_estimada": "2025-10-01", "valor_aquisicao": 850000,
        "valor_venda_estimado": 1400000, "comissao_imobiliaria": 4.0,
        "margem_alvo": 30, "estado": "em_curso",
        "observacoes": "Vista mar frontal.",
    },
    {
        "nome": "Loft Porto Ribeira", "referencia": "PRT-003",
        "morada": "Rua das Flores 12, 4050-262 Porto", "tipo_imovel": "Loft T1",
        "area_m2": 75, "data_inicio": "2025-03-01", "duracao_meses": 6,
        "data_fim_estimada": "2025-09-01", "valor_aquisicao": 210000,
        "valor_venda_estimado": 350000, "comissao_imobiliaria": 5.0,
        "margem_alvo": 22, "estado": "planeamento",
        "observacoes": "Imóvel histórico em zona turística.",
    },
]

SAMPLE_FORNECEDORES = [
    {"nome": "Construções Silva & Filhos, Lda.", "nif": "509876543", "email": "geral@silvafilhos.pt",
     "telefone": "+351213456789", "morada": "Rua do Operário 15, Lisboa", "categoria": "construcao",
     "prazo_entrega_dias": 30, "condicoes_pagamento": "30 dias", "avaliacao": 4.5,
     "notas": "Empreiteiro de confiança, já trabalhou em 3 obras.", "contacto_pessoa": "João Silva"},
    {"nome": "Eletro Lumina, Unipessoal", "nif": "510234567", "email": "info@eletrolumina.pt",
     "telefone": "+351226789012", "morada": "Av. da República 88, Porto", "categoria": "eletricidade",
     "prazo_entrega_dias": 15, "condicoes_pagamento": "Pronto pagamento", "avaliacao": 4.0,
     "notas": "Especialista em instalações de luxo.", "contacto_pessoa": "Marta Costa"},
    {"nome": "HidroCanal Serviços", "nif": "511345678", "email": "encomendas@hidrocanal.pt",
     "telefone": "+351215550123", "morada": "Rua da Canalização 22, Amadora", "categoria": "canalizacao",
     "prazo_entrega_dias": 10, "condicoes_pagamento": "15 dias", "avaliacao": 3.8,
     "notas": "Preços competitivos.", "contacto_pessoa": "António Rodrigues"},
    {"nome": "Madeiras Atlânticas", "nif": "512456789", "email": "vendas@matlanticas.pt",
     "telefone": "+351234567890", "morada": "Zona Ind. Aveiro, lote 7", "categoria": "carpintaria",
     "prazo_entrega_dias": 45, "condicoes_pagamento": "50% adiant., 50% entrega", "avaliacao": 4.7,
     "notas": "Madeiras nobres e soalhos premium.", "contacto_pessoa": "Pedro Tavares"},
    {"nome": "Tintas & Cores Iberia", "nif": "513567890", "email": "geral@tintascores.pt",
     "telefone": "+351219876543", "morada": "Rua das Tintas 10, Sintra", "categoria": "pintura",
     "prazo_entrega_dias": 7, "condicoes_pagamento": "30 dias", "avaliacao": 4.2,
     "notas": "Stock grande, entrega rápida.", "contacto_pessoa": "Sofia Gomes"},
]

async def seed_admin_and_sample():
    # indexes
    await db.users.create_index("email", unique=True)
    await db.obras.create_index("id", unique=True)
    await db.fornecedores.create_index("id", unique=True)
    await db.fases.create_index("obra_id")
    await db.faturas.create_index("obra_id")
    await db.orcamentos.create_index("obra_id")
    await db.despesas.create_index("obra_id")
    await db.leads.create_index("created_at")

    admin_email = os.environ.get("ADMIN_EMAIL", "admin@gestao.pt").lower()
    admin_password = os.environ.get("ADMIN_PASSWORD", "Admin2026!")
    admin_name = os.environ.get("ADMIN_NAME", "Administrador")

    existing = await db.users.find_one({"email": admin_email})
    if not existing:
        await db.users.insert_one({
            "id": str(uuid.uuid4()),
            "name": admin_name,
            "email": admin_email,
            "password_hash": hash_password(admin_password),
            "role": "admin",
            "created_at": now_utc().isoformat(),
        })
        logger.info(f"[SEED] Admin criado: {admin_email}")
    elif not verify_password(admin_password, existing["password_hash"]):
        await db.users.update_one({"email": admin_email}, {"$set": {"password_hash": hash_password(admin_password)}})
        logger.info(f"[SEED] Password admin atualizada")

    # Seed test users per role
    role_users = [
        ("gestor@gestao.pt", "Gestor2026!", "Gestor de Obra", "gestor"),
        ("financeiro@gestao.pt", "Financeiro2026!", "Financeiro", "financeiro"),
        ("leitura@gestao.pt", "Leitura2026!", "Leitura", "leitura"),
    ]
    for email, pw, name, role in role_users:
        if not await db.users.find_one({"email": email}):
            await db.users.insert_one({
                "id": str(uuid.uuid4()), "name": name, "email": email,
                "password_hash": hash_password(pw), "role": role,
                "created_at": now_utc().isoformat(),
            })

    # Only seed data once
    if await db.obras.count_documents({}) > 0:
        return

    # Obras
    obra_ids = []
    for od in SAMPLE_OBRAS:
        obj = Obra(**od).model_dump()
        obj["created_at"] = now_utc().isoformat()
        obj["updated_at"] = now_utc().isoformat()
        await db.obras.insert_one(obj.copy())
        obra_ids.append(obj["id"])

    # Fornecedores
    forn_ids = []
    for fd in SAMPLE_FORNECEDORES:
        obj = Fornecedor(**fd).model_dump()
        obj["created_at"] = now_utc().isoformat()
        await db.fornecedores.insert_one(obj.copy())
        forn_ids.append(obj["id"])

    # Fases (para cada obra, 4 fases principais)
    fases_nomes = ["Demolição", "Estrutura", "Eletricidade", "Canalização", "Revestimentos", "Pintura", "Acabamentos"]
    fase_ids_por_obra = {}
    for oidx, obra_id in enumerate(obra_ids):
        fase_ids_por_obra[obra_id] = []
        for fidx, fnome in enumerate(fases_nomes[:5]):
            prev = [15000, 45000, 18000, 12000, 22000][fidx]
            real = prev * (0.7 + 0.15 * oidx + 0.05 * fidx)
            estado = "concluida" if fidx < 2 else ("em_curso" if fidx == 2 else "pendente")
            pct = 100 if fidx < 2 else (60 if fidx == 2 else 0)
            fase = Fase(
                obra_id=obra_id, nome=fnome,
                orcamento_previsto=prev, custo_real=round(real, 2),
                data_inicio=f"2025-0{fidx+1}-01", data_fim_prevista=f"2025-0{fidx+2}-15",
                fornecedor_id=forn_ids[fidx % len(forn_ids)],
                percentagem=pct, estado=estado,
                notas=f"Fase {fnome} da obra."
            ).model_dump()
            fase["created_at"] = now_utc().isoformat()
            await db.fases.insert_one(fase.copy())
            fase_ids_por_obra[obra_id].append(fase["id"])

    # Despesas (reflectir custo real das fases por categoria)
    categorias = ["materiais", "mao_de_obra", "especialidades", "transporte", "taxas"]
    for obra_id in obra_ids:
        for i, cat in enumerate(categorias):
            desp = Despesa(
                obra_id=obra_id, categoria=cat,
                descricao=f"Despesa {cat.replace('_', ' ')}",
                valor=round(5000 + i * 2500 + (obra_ids.index(obra_id) * 1000), 2),
                data=f"2025-0{(i % 6) + 1}-10",
                notas=""
            ).model_dump()
            desp["created_at"] = now_utc().isoformat()
            await db.despesas.insert_one(desp.copy())

    # Orçamentos (6 total)
    orc_sample = [
        (0, 0, "Materiais demolição Obra 1", 14500, [
            {"descricao": "Caçambas de entulho", "quantidade": 5, "unidade": "un", "preco_unitario": 200, "subtotal": 1000},
            {"descricao": "Mão de obra demolição", "quantidade": 120, "unidade": "h", "preco_unitario": 25, "subtotal": 3000},
            {"descricao": "Equipamento protecção", "quantidade": 1, "unidade": "lote", "preco_unitario": 800, "subtotal": 800},
            {"descricao": "Outros materiais", "quantidade": 1, "unidade": "lote", "preco_unitario": 9700, "subtotal": 9700},
        ]),
        (0, 1, "Instalação eléctrica completa Obra 1", 18200, [
            {"descricao": "Quadro eléctrico novo", "quantidade": 1, "unidade": "un", "preco_unitario": 1500, "subtotal": 1500},
            {"descricao": "Cabo eléctrico 2.5mm", "quantidade": 500, "unidade": "m", "preco_unitario": 2.5, "subtotal": 1250},
            {"descricao": "Tomadas e interruptores", "quantidade": 80, "unidade": "un", "preco_unitario": 18, "subtotal": 1440},
            {"descricao": "Mão de obra electricista", "quantidade": 1, "unidade": "lote", "preco_unitario": 14010, "subtotal": 14010},
        ]),
        (1, 2, "Canalização moradia Cascais", 24800, [
            {"descricao": "Tubagens PEX", "quantidade": 300, "unidade": "m", "preco_unitario": 8, "subtotal": 2400},
            {"descricao": "Louças sanitárias premium", "quantidade": 4, "unidade": "un", "preco_unitario": 1200, "subtotal": 4800},
            {"descricao": "Mão obra canalizador", "quantidade": 1, "unidade": "lote", "preco_unitario": 17600, "subtotal": 17600},
        ]),
        (1, 3, "Soalho madeira nobre", 32000, [
            {"descricao": "Soalho carvalho maciço", "quantidade": 200, "unidade": "m²", "preco_unitario": 120, "subtotal": 24000},
            {"descricao": "Aplicação e acabamento", "quantidade": 1, "unidade": "lote", "preco_unitario": 8000, "subtotal": 8000},
        ]),
        (2, 4, "Pintura completa Loft Porto", 6800, [
            {"descricao": "Tinta plástica premium", "quantidade": 40, "unidade": "L", "preco_unitario": 35, "subtotal": 1400},
            {"descricao": "Mão de obra pintor", "quantidade": 1, "unidade": "lote", "preco_unitario": 5400, "subtotal": 5400},
        ]),
        (2, 0, "Demolição loft", 4500, [
            {"descricao": "Trabalhos de demolição controlada", "quantidade": 1, "unidade": "lote", "preco_unitario": 4500, "subtotal": 4500},
        ]),
    ]
    for oi, fi, tit, total, itens in orc_sample:
        orc = Orcamento(
            obra_id=obra_ids[oi], fornecedor_id=forn_ids[fi],
            titulo=tit, estado="aprovado" if oi != 2 else "pendente",
            valor_total=total, prazo_dias=30, condicoes_pagamento="30 dias",
            itens=[ItemOrcamento(**x) for x in itens],
        ).model_dump()
        orc["created_at"] = now_utc().isoformat()
        await db.orcamentos.insert_one(orc.copy())

    # Faturas (8 total)
    fatura_samples = [
        (0, 0, "FAT2025/001", "2025-02-10", "2025-03-10", 12000, 2760, 14760, "pago"),
        (0, 1, "FAT2025/002", "2025-03-05", "2025-04-05", 15000, 3450, 18450, "pago"),
        (0, 2, "FAT2025/003", "2025-04-15", "2025-05-15", 8500, 1955, 10455, "parcial"),
        (1, 0, "FAT2025/004", "2024-12-20", "2025-01-20", 28000, 6440, 34440, "pago"),
        (1, 3, "FAT2025/005", "2025-02-28", "2025-03-30", 25000, 5750, 30750, "pendente"),
        (1, 4, "FAT2025/006", "2025-03-15", "2025-04-15", 6500, 1495, 7995, "vencido"),
        (2, 1, "FAT2025/007", "2025-03-20", "2025-04-20", 4200, 966, 5166, "pendente"),
        (2, 2, "FAT2025/008", "2025-04-01", "2025-05-01", 3800, 874, 4674, "pendente"),
    ]
    fatura_ids = []
    for oi, fi, numero, emissao, venc, sub, iva, total, estado in fatura_samples:
        fat = Fatura(
            obra_id=obra_ids[oi], fornecedor_id=forn_ids[fi], numero=numero,
            data_emissao=emissao, data_vencimento=venc, subtotal=sub, iva=iva,
            total=total, estado=estado, notas=f"Fatura {numero}",
        ).model_dump()
        fat["created_at"] = now_utc().isoformat()
        await db.faturas.insert_one(fat.copy())
        fatura_ids.append(fat["id"])

    # Pagamentos (para as pagas)
    pagos_idx = [0, 1, 3]  # índices de faturas pagas totalmente
    for i in pagos_idx:
        f = fatura_samples[i]
        pag = Pagamento(
            fatura_id=fatura_ids[i], data_pagamento=f[4], valor=f[7],
            metodo="transferencia", referencia=f"REF-{f[2]}",
            observacoes="Pagamento total",
        ).model_dump()
        pag["created_at"] = now_utc().isoformat()
        await db.pagamentos.insert_one(pag.copy())
    # Fatura parcial
    pag = Pagamento(
        fatura_id=fatura_ids[2], data_pagamento="2025-05-01", valor=5000,
        metodo="transferencia", referencia="REF-FAT2025/003-PARCIAL",
        observacoes="Pagamento parcial",
    ).model_dump()
    pag["created_at"] = now_utc().isoformat()
    await db.pagamentos.insert_one(pag.copy())

    # Cotações (comparação de fornecedores)
    cot = Cotacao(
        obra_id=obra_ids[0], titulo="Cotação instalação AVAC",
        descricao="Pedido de cotação para AVAC apartamento T3",
        propostas=[
            {"fornecedor_id": forn_ids[0], "preco": 18500, "prazo_dias": 30, "condicoes": "30 dias", "observacoes": "Equipamento Daikin"},
            {"fornecedor_id": forn_ids[1], "preco": 16200, "prazo_dias": 45, "condicoes": "15 dias", "observacoes": "Equipamento Mitsubishi"},
            {"fornecedor_id": forn_ids[2], "preco": 19800, "prazo_dias": 21, "condicoes": "Pronto", "observacoes": "Equipamento Samsung, garantia 10 anos"},
        ],
    ).model_dump()
    cot["created_at"] = now_utc().isoformat()
    await db.cotacoes.insert_one(cot.copy())

    # Leads (4)
    leads_samples = [
        {"nome": "Carlos Mendes", "empresa": "CM Invest", "email": "carlos@cminvest.pt",
         "telefone": "+351912345678", "tipo_pedido": "proposta",
         "imovel_obra": "Apartamento Campo de Ourique",
         "mensagem": "Pretendo receber proposta para reabilitação de T2.",
         "orcamento_estimado": 85000, "estado": "novo"},
        {"nome": "Ana Ferreira", "empresa": "", "email": "ana.ferreira@gmail.com",
         "telefone": "+351919876543", "tipo_pedido": "contacto",
         "imovel_obra": "", "mensagem": "Gostava de agendar reunião sobre serviços.",
         "orcamento_estimado": None, "estado": "em_analise"},
        {"nome": "João Matos", "empresa": "Matos Construções", "email": "geral@matos.pt",
         "telefone": "+351934567890", "tipo_pedido": "fornecedor",
         "imovel_obra": "", "mensagem": "Queremos apresentar os nossos serviços de carpintaria.",
         "orcamento_estimado": None, "estado": "respondido"},
        {"nome": "Sofia Lourenço", "empresa": "SL Imobiliária", "email": "sofia@slimob.pt",
         "telefone": "+351925432109", "tipo_pedido": "orcamento",
         "imovel_obra": "Moradia Oeiras",
         "mensagem": "Peço orçamento para obras de renovação completa.",
         "orcamento_estimado": 150000, "estado": "novo"},
    ]
    for ld in leads_samples:
        obj = Lead(**ld).model_dump()
        obj["created_at"] = now_utc().isoformat()
        await db.leads.insert_one(obj.copy())

    logger.info("[SEED] Dados de exemplo criados com sucesso")

@app.on_event("startup")
async def startup_event():
    await seed_admin_and_sample()

@app.on_event("shutdown")
async def shutdown_event():
    client.close()

# ---------- CORS ----------
app.include_router(api)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
