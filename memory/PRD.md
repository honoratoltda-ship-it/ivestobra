# PRD — Gestão de Obra e Investimento

## Visão
Aplicação móvel profissional (Expo/React Native) para **gestão integrada de obras e investimento imobiliário** em Portugal. Plataforma única para investidores e gestores validarem orçamentos, compararem cotações, acompanharem fases de obra, controlarem faturas e pagamentos, e projetarem retorno financeiro.

## Stack
- **Frontend**: Expo 54 + React Native + expo-router + TypeScript + react-native-gifted-charts
- **Backend**: FastAPI + MongoDB (motor) + PyJWT + bcrypt
- **Auth**: JWT customizado (Authorization: Bearer) com 4 perfis (admin, gestor, financeiro, leitura)
- **Idioma**: Português de Portugal | **Moeda**: EUR (€) | **Datas**: dd/mm/aaaa
- **Tema**: claro e escuro (sincroniza com sistema por defeito)

## Área pública
- `/` — Landing page com hero, secções de funcionalidades, CTA de contacto, footer com email/telefone oficiais
- `/contacto` — Formulário de contacto/proposta (sem autenticação). Cria lead em `/api/public/leads`
- Contactos oficiais visíveis: honoratoimv@gmail.com · +351918139370 (mailto: e tel:)

## Área autenticada (sidebar drawer)
1. **Dashboard** — 8 KPIs (obras ativas, custo previsto/real, orçamento consumido %, valor pago/pendente, lucro estimado, ROI), alertas (faturas vencidas, derrapagem, atrasos), gráfico de gastos por mês e comparação previsto vs real por obra
2. **Obras** — CRUD completo com valor aquisição/venda, comissão imobiliária, margem alvo, estado
3. **Fases da obra** — associadas a obras, com orçamento previsto vs real, % conclusão, fornecedor
4. **Fornecedores** — NIF, categoria, avaliação, condições de pagamento
5. **Orçamentos** — com tabela de itens (descrição, quantidade, preço), cálculo automático do total
6. **Cotações** — comparação de propostas de vários fornecedores, **destaque automático do menor preço** e diferença percentual
7. **Faturas** — com subtotal, IVA, total, estado (pendente/pago/vencido/parcial)
8. **Pagamentos** — parciais ou totais, métodos (transferência, MBWay, cheque, numerário, cartão)
9. **Custos** — 15 categorias de despesa (aquisição, materiais, mão de obra, licenças, impostos, etc.)
10. **Relatórios** — gráfico de despesas por categoria (pie chart) + rentabilidade detalhada por obra
11. **Leads / Propostas** — gestão de pedidos públicos com estados (novo, em análise, respondido, fechado)
12. **Definições** — perfil, tema, contactos, gestão de utilizadores (admin)

## Dados de exemplo (seeded on startup)
- 4 utilizadores (um por perfil)
- 3 obras (Reabilitação Baixa Lisboa, Moradia Cascais Mar, Loft Porto Ribeira)
- 5 fornecedores · 15 fases · 15 despesas · 6 orçamentos · 8 faturas · 4 pagamentos · 1 cotação · 4 leads

## Credenciais (ver `/app/memory/test_credentials.md`)
- **Admin**: admin@gestao.pt / Admin2026!
- **Gestor**: gestor@gestao.pt / Gestor2026!
- **Financeiro**: financeiro@gestao.pt / Financeiro2026!
- **Leitura**: leitura@gestao.pt / Leitura2026!

## Permissões (RBAC)
- **admin**: acesso total + gestão de utilizadores
- **gestor / financeiro**: criar/editar/eliminar em todos os módulos
- **leitura**: apenas visualização (botões de criar ocultos, API devolve 403)

## Integrações / Estado atual
- **Resend Email** — SDK instalado (`resend>=2.0.0`). Se `RESEND_API_KEY` em `/app/backend/.env` estiver vazio, a app funciona em **modo mock** (log apenas com prefixo `[EMAIL MOCK]`). Basta colocar a API key e reiniciar o backend para ativar envio real para `honoratoimv@gmail.com` com suporte a anexos (PDF/imagem automaticamente incluídos no email).
- **Upload de anexos** — implementado em: formulário público de contacto, Orçamentos, Faturas. Guardado como base64 no MongoDB. **Validação server-side**: máx. 5MB (413 Payload Too Large se ultrapassar), tipos aceites PDF e imagens.
- **Alertas in-app** — endpoint `GET /api/alertas` agrega faturas vencidas, derrapagens de orçamento (>10%), fases em atraso e leads novas. Ecrã dedicado `/(app)/alertas` com filtros por tipo e click-through para a entidade relacionada. Badges de contagem no menu lateral e indicador de alerta no header.

## Próximas melhorias sugeridas
1. Fornecer Resend API key em `backend/.env` (`RESEND_API_KEY=re_...`) e verificar domínio em resend.com para ativar envio real
2. Brute-force lockout no /api/auth/login + rate limiting e honeypot em /api/public/leads
3. Exportação PDF dos relatórios + notificações push nativas (Expo Notifications) no telemóvel
4. Preview de anexos dentro da app (mostrar imagem/PDF inline)
