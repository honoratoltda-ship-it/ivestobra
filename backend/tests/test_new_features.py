"""
Iteration 2 regression tests: Alertas endpoint, Resend email mock,
attachment (base64) upload on public leads / orcamentos / faturas,
badge-count sources (alertas + leads novo).
"""
import pytest
from conftest import BASE_URL, auth_headers


# ---------- /api/alertas ----------
class TestAlertas:
    def test_alertas_requires_auth(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/alertas")
        assert r.status_code == 401

    def test_alertas_admin(self, api_client, admin_token):
        r = api_client.get(f"{BASE_URL}/api/alertas", headers=auth_headers(admin_token))
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        assert len(data) > 0, "Seed deve produzir alertas (faturas vencidas + atrasos + leads)"
        tipos = {a["tipo"] for a in data}
        # Seed includes at least leads 'novo' and an overdue invoice (FAT2025/006 vencido)
        assert "lead_nova" in tipos
        # Validate structure
        for a in data:
            assert "tipo" in a and "titulo" in a and "mensagem" in a
            assert a["severidade"] in ("error", "warning", "info")

    def test_alertas_leitura_can_read(self, api_client, leitura_token):
        r = api_client.get(f"{BASE_URL}/api/alertas", headers=auth_headers(leitura_token))
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_alertas_contains_overdue_invoice(self, api_client, admin_token):
        r = api_client.get(f"{BASE_URL}/api/alertas", headers=auth_headers(admin_token))
        alertas = r.json()
        fatura_vencidas = [a for a in alertas if a["tipo"] == "fatura_vencida"]
        # FAT2025/006 has venc 2025-04-15 (past) and estado vencido
        assert len(fatura_vencidas) >= 1, "Seed inclui fatura vencida"
        a0 = fatura_vencidas[0]
        assert a0["severidade"] == "error"
        assert a0["entity"] == "fatura"


# ---------- Email MOCK ----------
class TestEmailMock:
    def test_public_lead_returns_email_status_mock(self, api_client):
        payload = {
            "nome": "TEST_EmailMock",
            "email": "test_emailmock@example.com",
            "tipo_pedido": "contacto",
            "mensagem": "teste mock resend",
        }
        r = api_client.post(f"{BASE_URL}/api/public/leads", json=payload)
        assert r.status_code == 200
        d = r.json()
        assert d.get("email_status") == "mock", \
            f"RESEND_API_KEY vazio -> esperado status 'mock', obtido {d.get('email_status')}"


# ---------- Anexo base64 em public lead ----------
class TestPublicLeadAttachment:
    def test_create_lead_with_attachment(self, api_client, admin_token):
        # 1x1 transparent PNG data URI
        b64_png = (
            "data:image/png;base64,"
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mMAAQAABQABoIJXOQAAAABJRU5ErkJggg=="
        )
        payload = {
            "nome": "TEST_Anexo Lead",
            "email": "test_anexo@example.com",
            "tipo_pedido": "orcamento",
            "mensagem": "Com anexo",
            "anexo_base64": b64_png,
            "anexo_nome": "pixel.png",
        }
        r = api_client.post(f"{BASE_URL}/api/public/leads", json=payload)
        assert r.status_code == 200
        lid = r.json()["id"]
        # Verify persisted via admin GET
        leads = api_client.get(f"{BASE_URL}/api/leads", headers=auth_headers(admin_token)).json()
        created = next((l for l in leads if l["id"] == lid), None)
        assert created is not None
        assert created.get("anexo_nome") == "pixel.png"
        assert created.get("anexo_base64", "").startswith("data:image/png;base64,")


# ---------- Anexo em orçamentos / faturas ----------
class TestOrcamentoFaturaAnexo:
    def test_orcamento_aceita_anexo(self, api_client, admin_token):
        obras = api_client.get(f"{BASE_URL}/api/obras", headers=auth_headers(admin_token)).json()
        oid = obras[0]["id"]
        payload = {
            "obra_id": oid, "titulo": "TEST_Orc Anexo",
            "valor_total": 100,
            "anexo_base64": "data:application/pdf;base64,JVBERi0xLjQK",
            "anexo_nome": "fake.pdf",
        }
        r = api_client.post(f"{BASE_URL}/api/orcamentos", json=payload,
                            headers=auth_headers(admin_token))
        assert r.status_code == 200
        d = r.json()
        assert d["anexo_nome"] == "fake.pdf"
        # Cleanup
        api_client.delete(f"{BASE_URL}/api/orcamentos/{d['id']}",
                          headers=auth_headers(admin_token))

    def test_fatura_aceita_anexo(self, api_client, admin_token):
        obras = api_client.get(f"{BASE_URL}/api/obras", headers=auth_headers(admin_token)).json()
        oid = obras[0]["id"]
        payload = {
            "obra_id": oid, "numero": "TEST-FAT-ANEXO",
            "subtotal": 100, "iva": 23, "total": 123, "estado": "pendente",
            "anexo_base64": "data:application/pdf;base64,JVBERi0xLjQK",
            "anexo_nome": "fatura.pdf",
        }
        r = api_client.post(f"{BASE_URL}/api/faturas", json=payload,
                            headers=auth_headers(admin_token))
        assert r.status_code == 200
        d = r.json()
        assert d["anexo_nome"] == "fatura.pdf"
        assert d["anexo_base64"].startswith("data:application/pdf")
        # Verify GET persists
        g = api_client.get(f"{BASE_URL}/api/faturas/{d['id']}",
                           headers=auth_headers(admin_token))
        assert g.json()["anexo_nome"] == "fatura.pdf"
        # Cleanup
        api_client.delete(f"{BASE_URL}/api/faturas/{d['id']}",
                          headers=auth_headers(admin_token))


# ---------- Badge counts source ----------
class TestBadgeCounts:
    def test_leads_novo_present(self, api_client, admin_token):
        leads = api_client.get(f"{BASE_URL}/api/leads", headers=auth_headers(admin_token)).json()
        novo = [l for l in leads if l.get("estado") == "novo"]
        assert len(novo) >= 2, "Seed tem pelo menos 2 leads 'novo' (+ eventualmente criadas em testes)"
