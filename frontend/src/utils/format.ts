// Formatação PT-PT
export const eur = (n: number | string | null | undefined) => {
  const v = Number(n || 0);
  return v.toLocaleString("pt-PT", { style: "currency", currency: "EUR", minimumFractionDigits: 2 });
};

export const eurCompact = (n: number | string | null | undefined) => {
  const v = Number(n || 0);
  if (Math.abs(v) >= 1_000_000) return `€${(v / 1_000_000).toFixed(1)}M`;
  if (Math.abs(v) >= 1_000) return `€${(v / 1_000).toFixed(1)}k`;
  return `€${v.toFixed(0)}`;
};

export const pct = (n: number | string | null | undefined, digits = 1) => {
  const v = Number(n || 0);
  return `${v.toFixed(digits)}%`;
};

// dd/mm/aaaa
export const ptDate = (iso?: string | null) => {
  if (!iso) return "—";
  try {
    const d = new Date(iso.length === 10 ? iso + "T00:00:00" : iso);
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  } catch {
    return iso;
  }
};

export const toISODate = (ddmmyyyy: string): string | null => {
  const parts = ddmmyyyy.split("/");
  if (parts.length !== 3) return null;
  const [dd, mm, yyyy] = parts;
  if (dd.length !== 2 || mm.length !== 2 || yyyy.length !== 4) return null;
  return `${yyyy}-${mm}-${dd}`;
};

export const ESTADO_LABELS: Record<string, string> = {
  planeamento: "Planeamento",
  em_curso: "Em curso",
  pausada: "Pausada",
  concluida: "Concluída",
  vendida: "Vendida",
  pendente: "Pendente",
  aprovado: "Aprovado",
  rejeitado: "Rejeitado",
  aberta: "Aberta",
  fechada: "Fechada",
  pago: "Pago",
  vencido: "Vencido",
  parcial: "Parcial",
  atrasada: "Atrasada",
  novo: "Novo",
  em_analise: "Em análise",
  respondido: "Respondido",
  fechado: "Fechado",
};

export const ROLE_LABELS: Record<string, string> = {
  admin: "Administrador",
  gestor: "Gestor de Obra",
  financeiro: "Financeiro",
  leitura: "Leitura",
};

export const CATEGORIA_DESPESA_LABELS: Record<string, string> = {
  aquisicao: "Aquisição",
  projeto: "Projeto",
  licencas: "Licenças",
  demolicao: "Demolição",
  materiais: "Materiais",
  mao_de_obra: "Mão de obra",
  especialidades: "Especialidades",
  transporte: "Transporte",
  aluguer: "Aluguer equipamentos",
  taxas: "Taxas",
  impostos: "Impostos",
  marketing: "Marketing",
  comissao: "Comissão imobiliária",
  imprevistos: "Imprevistos",
  financiamento: "Financiamento",
};

export const TIPO_PEDIDO_LABELS: Record<string, string> = {
  contacto: "Contacto",
  proposta: "Proposta",
  orcamento: "Orçamento",
  fornecedor: "Fornecedor",
};

export const FASE_NOMES = [
  "Demolição",
  "Estrutura",
  "Eletricidade",
  "Canalização",
  "Revestimentos",
  "Carpintaria",
  "Pintura",
  "Acabamentos",
  "Limpeza final",
];
