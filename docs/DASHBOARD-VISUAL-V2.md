# Dashboard MUVENS OS — edição visual V2

Objetivo: substituir o painel com muitos cartões numéricos por uma **visão da agência em cinco áreas**, pensada para leitura em menos de um minuto. A rota principal é \`/dashboard\`; \`/inicio\` agora redireciona para o mesmo painel, evitando duas versões concorrentes.

## Hierarquia da página

1. **Resumo do dia** — uma frase dinâmica com pedidos novos e atrasos; data e seletor mensal; ação principal "Criar tarefa".
2. **KPIs principais** — no máximo quatro destaques para admin: leads no período, projetos ativos, recebido no período e prazos vencidos. Não exibir valores financeiros para perfis sem autorização.
3. **Operação** — barra horizontal proporcional às tarefas abertas, dividida em Na fila / Em produção / Revisão e entrega, e até três tarefas reais em destaque. Abre o Kanban completo em /projetos.
4. **Marketing e redes sociais** — alcance mensurado, interações, barras por canal e um post real em destaque. Se nenhuma API ou relatório fornecer dados, mostrar “—” e orientar a conexão; jamais inventar números. Somar alcance entre canais não significa audiência única; impressões do LinkedIn não entram no alcance. Abre /social-insights.
5. **Meta e tendência** — anel de progresso da meta mensal e barras compactas de recebimentos versus despesas nos últimos seis meses. Abre /metas e /financeiro; exclusivo para perfis financeiros.

## Conteúdo removido da tela executiva

Não repetir listas completas de contratado, emitido, contas a receber, despesas fixas, variáveis, contratos, pipeline ou histórico de 12 meses. Essas informações continuam disponíveis em **CRM**, **Financeiro**, **Metas**, **Projetos** e **Desempenho das Redes**.

## Fonte e segurança

- Financeiro / Comercial: RPC de dashboard já existente; não simular dados se falhar.
- Operação: consultas \`count: exact\` por status e últimas tarefas autorizadas pela RLS.
- Redes: \`social_period_metrics\` com \`metric_flags\` para disponibilidades e \`social_post_metrics\` para conteúdos.
- Metas: tabela de \`goals\` e cálculo de progresso já existente.
- Papéis: admin vê as cinco áreas; comercial não vê financeiro; financeiro não vê relatórios de redes/CRM; designer e gestor de tráfego não recebem dados financeiros indevidos.
- Sem alterações de schema ou permissões nesta PR.

## Critérios de aceite

- [ ] \`/dashboard\` e \`/inicio\` exibem o mesmo painel executivo.
- [ ] Menu "Início" ativo na rota /dashboard e link da logo retorna para ela.
- [ ] Quatro KPIs no perfil admin; sem duplicação de oito ou dez cards secundários.
- [ ] Gráficos somente com dados reais; mês sem dados mostra estado vazio.
- [ ] Número das tarefas exibido como \`#00001 [MUVENS] ...\` quando o cadastro existe e está visível ao usuário.
- [ ] A barra de operação reflete a soma dos status consultados.
- [ ] Posts e alcance não misturam métricas incomparáveis entre plataformas.
- [ ] Filtro do mês altera os indicadores mensais sem alterar o resumo operacional do dia.
- [ ] Testar responsividade, acessibilidade dos títulos, perfis, estado de erro e links.
- [ ] CI TypeScript, testes unitários, SQL e build Next.js passando.
