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

## Integrações / MOCKS
- **Notificação por email para honoratoimv@gmail.com é MOCKED** (log apenas). Preparado para ativar Resend/SMTP — bastará fornecer a API key e chamar o serviço em `create_lead()`.
- Upload de ficheiros: estrutura preparada nos modelos (anexo_base64), ainda sem UI de upload (pode ser adicionado com expo-document-picker).

## Próximas melhorias sugeridas
1. Ativar envio real de emails (Resend ou SMTP)
2. UI de upload de anexos para orçamentos/faturas/leads (base64 via expo-document-picker/image-picker)
3. Brute-force lockout no /api/auth/login + rate limiting em /api/public/leads
4. Exportação PDF dos relatórios
5. Notificações push (Expo Notifications) para alertas de faturas vencidas
