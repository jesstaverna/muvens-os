# Muvens OS — refinamento da ficha de Tarefas conforme a referência visual

## Objetivo
Aproximar a estrutura da ficha de Tarefas da interface de referência, sem replicar a largura estreita. A ficha continua como painel contextual sobre o Kanban (PR #71): até 1440px, cabeçalho, botão X, anterior/próxima, abas e fundo desfocado.

## Organização do detalhe
- Faixa de resumo compacta abaixo do cabeçalho: status, data de entrega (atraso destacado), prioridade, quantidade de participantes, progresso e horas registradas.
- **Sete abas como na referência:** **Descrição, Comentários, Checklist, Horas, Arquivos, Histórico e Aprovação**. Cada seção reutiliza os dados e formulários da tarefa, sem duplicar gravações nem controles.
- A aba Comentários abre com o bloco de **Informações fixadas** (briefing e materiais do registro), seguido de atividades reais do sistema e conversa por autor.
- Comentários em formato de conversa, mensagens da pessoa à direita e das demais à esquerda, com data, horário e distinção entre interno/cliente.
- Barra lateral visível e responsiva (aproximadamente 300–320px no desktop):
  1. **Atribuições**: responsável principal e demais colaboradores, com nome e identificação. Alteração rápida sem sair da janela.
  2. **Etapa da tarefa**: status atual e ações válidas do fluxo de aprovação.
  3. **Planejamento e progresso**: entrega, prioridade, projeto e percentual do checklist; edição rápida do prazo e prioridade.
  4. **Tags**: etiquetas coloridas reutilizáveis no módulo Tarefas; adicionar existentes, criar nome + cor e remover de uma tarefa, sem apagar da biblioteca.
  5. **Cronômetro**: iniciar, pausar, continuar e registrar horas explicitamente; preserva tempo não registrado na aba do navegador.
  6. **Portal do cliente**: status de visibilidade e ação explícita com confirmação, autorizada somente para administração/comercial.
  7. **Resumo operacional** calculado do progresso e prazo, sem inventar informações ou apresentar IA inexistente.
  8. Contatos do cliente mantidos; histórico detalhado de horas acessível na aba Horas.
- Tags aparecem também nos cards do Kanban e na lista, sem interferir no arrastar e soltar.

## Atribuições
A tabela `tasks.assignee_id` continua indicando o principal e `task_assignees` mantém os colaboradores. Perfis inativos ou externos à equipe não são aceitos no formulário de edição rápida. A pessoa principal continua responsável por métricas e alertas.

## Tags e banco
A migração `20261203183000_task_tags.sql` cria **workspace_tags** (catálogo reutilizável por módulo: tarefas, crm, prospeccao, conteudos) e **task_tag_assignments** (relacionamento com tarefas). A primeira interface implementada é a de Tarefas. Não há telas de edição de tags em CRM, Prospecção ou Conteúdos nesta PR.

- Limite de nome 2–32 caracteres, unicidade sem diferenciar maiúsculas/minúsculas e paleta de 7 cores permitidas.
- Políticas RLS de leitura/escrita por papel e por módulo, sem acessos anônimos.
- Uma tag de outro módulo não pode ser aplicada a tarefa.
- Mapeamentos com FK e exclusão em cascata de tarefas.
- Sem importação ou edição automática dos dados atuais.

## Homologação necessária
- [ ] Migração aplicada no banco de homologação (e antes do deploy de produção).
- [ ] Testes SQL de autorização, duplicidade e escopo; TypeScript, Vitest e Next build aprovados no último SHA.
- [ ] Abrir card de Kanban: verificar painel amplo com faixa de resumo e sidebar; dashboard permanece desfocado.
- [ ] Adicionar duas pessoas, marcar uma como principal e conferir histórico, indicador e atualização sem fechar.
- [ ] Alterar prazo e prioridade pela sidebar, sem modificar briefing/título.
- [ ] Criar tag, adicionar existente, remover da tarefa e conferir o badge nos cards Kanban/lista.
- [ ] Usar cronômetro, pausar, registrar em uma **tarefa de teste** e verificar apontamento de horas.
- [ ] Testar tarefa sem responsáveis, sem checklist e sem tags.
- [ ] Testar a navegação nas sete abas, informações fixadas, atividades do sistema e aprovação, sem sair da janela.
- [ ] Confirmar o status no Portal do Cliente; testar a visibilidade apenas em tarefa de homologação com perfil admin/comercial.
- [ ] Testar com usuário apenas de leitura, com foco de teclado, celular e URL direta.
- [ ] Testar fluxo de etapas e comentários, sem publicar conteúdo ou enviar mensagem externa.
- [ ] Confirmação visual em ambiente autenticado antes de fazer merge. Nenhuma PR autoriza deploy de produção sem homologação.
