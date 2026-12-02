# Home visual — MUVENS OS (feed da agência)

## Objetivo
Transformar a **tela inicial do sistema** em um hub mobile-first inspirado na hierarquia visual do feed de redes sociais, sem copiar a interface do Instagram. O foco é leitura rápida, ações claras e atualizações reais da operação.

### Acesso
- **/inicio**: Home/feed da agência, rota padrão após login.
- **/dashboard**: Dashboard executivo com os cinco indicadores/áreas da V2, preservado como visão analítica.
- **/**: redireciona para /inicio.
- O menu lateral e o logotipo retornam a /inicio.
- No **mobile**, uma barra inferior fixa dá acesso a Início, Tarefas, CRM (ou Clientes), Agenda e Mais. Mais abre o menu lateral completo. Itens respeitam permissões do perfil.
- A busca no topo do feed usa o modal global de busca já existente; notificações abrem /alertas.

## Blocos do feed (mobile e desktop)

1. Cabeçalho: saudação, data, alertas e busca mobile.
2. Faixa de ações tipo stories (rolagem horizontal): Novo lead, Diagnóstico, Nova tarefa, Projetos, Calendário, Anúncios, Redes e Financeiro conforme a permissão.
3. Resumo "Hoje na Muvens": projetos ativos, pedidos de clientes aguardando triagem e prazos vencidos.
4. Feed de tarefas: até três tarefas reais, priorizando demandas atribuídas à pessoa. IDs no padrão #00001 [CLIENTE] Nome.
5. Feed de leads recentes: até dois contatos (somente perfis do CRM).
6. Post com melhor desempenho: até um post do mês com mais interações, sem inventar miniaturas ou imagens do conteúdo.
7. Calendário de marketing: até três ações futuras registradas; quando não existem, há estado vazio.
8. Coluna rápida desktop: resumo, indicadores sociais mensurados, progresso da meta mensal (somente financeiro) e ligação com módulo de campanhas. No mobile, a coluna é exibida após o feed.

## Integridade das informações
- Nenhuma métrica de campanha da Meta Ads é declarada como conectada se a integração de anúncios não estiver ativa.
- Social: campos \`source\` e \`metric_flags\` diferenciam métrica registrada e indisponível. Alcance por plataforma não equivale à audiência única.
- As contagens aparecem como "—" quando falha a consulta. Sem tarefas/leads/ações, há estados vazios, não conteúdo fictício.
- Todas as consultas usam o cliente autenticado do Supabase e obedecem às políticas RLS. Ações rápidas só mostram módulos permitidos.
- Não há alterações de schema nem segredos no cliente nesta PR.

## Homologação
- [ ] Testar com admin: cabeçalho, atalhos, resumo, tarefa #00001 e cards reais do feed.
- [ ] Testar designer/tráfego/comercial/financeiro: somente módulos autorizados, sem métricas financeiras indevidas.
- [ ] No celular: confirmar barra inferior, o menu Mais, rolagem dos atalhos, busca, alertas e nenhum cartão escondido atrás da navegação.
- [ ] No desktop: feed principal e coluna de resumo, sem conteúdo estourando a largura.
- [ ] Conferir /inicio como padrão e /dashboard como visão analítica acessível.
- [ ] Confirmar estados vazios quando social e Meta Ads não possuem dados integrados.
- [ ] Confirmar CI (TypeScript, testes da aplicação, testes do banco, Next.js build).
- [ ] Validar login e navegação no preview Vercel antes de mergear em main.
