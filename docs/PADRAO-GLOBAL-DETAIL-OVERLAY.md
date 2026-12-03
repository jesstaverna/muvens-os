# Muvens OS — padrão global de ficha contextual (cards e Kanban)

## Objetivo
Abrir o item selecionado **sem desmontar o dashboard** onde ele foi encontrado. Aplicável a Tarefas, CRM, Prospecção, Conteúdos, Aprovações e demais listagens/boards. A ficha deve preservar a navegação direta por URL e as regras de acesso de cada módulo.

## Referência visual
O painel ocupa quase toda a área disponível, sem ficar estreito: **94vw, máximo de 1440px, altura 94dvh** no desktop; largura e altura 100% no celular. Fundo da aplicação escurecido com **blur de 5px**, painel na superfície do tema Muvens, radius 16px, borda sutil e sombra profunda.

### Estrutura
- Cabeçalho fixo: origem/breadcrumb, título, contexto da marca/cliente, anterior/próximo, abrir página e fechar X.
- Corpo com rolagem interna. As abas são responsabilidade do módulo e usam o mesmo padrão de tablist (Descrição, Checklist/Etapas, Comentários etc.).
- Desktop: área principal flexível e sidebar contextual de 300–320px com responsável, datas, status, progresso, métricas e ações, quando houver tais dados.
- Mobile: modal em tela cheia; corpo e sidebar empilham. Não deve haver rolagem do dashboard por trás.
- Overlay só intercepta navegação **iniciada dentro do sistema**. Abrir a URL em nova aba ou recarregar deve mostrar a página normal, sem depender do dashboard original.

### Interações e acessibilidade
- X e Esc fecham, devolvendo foco ao card anterior quando ele ainda existe.
- O foco fica contido no dialog; Tab/Shift+Tab são cíclicos.
- Botões anterior/próximo substituem o detalhe sem empilhar overlays; back retorna ao dashboard.
- Links em cards usam `scroll={false}` para preservar a posição do board.
- Cards arrastáveis conservam drag-and-drop e controles de status independentes do clique que abre a ficha.
- Formulários internos essenciais devem devolver resultado e atualizar a ficha sem redirect para a página completa.
- Links destrutivos ou externos devem continuar com suas confirmações/permissões atuais. **Nunca executar envio ou conversão ao simplesmente abrir um modal.**

## Implementação atual
- Componente reutilizável `src/components/DetailOverlay.tsx`, não acoplado a nenhuma tabela.
- Primeiro módulo: Tarefas, com `/projetos/@modal/(.)tarefas/[id]`.
- `TaskDetailContent` é a mesma fonte de dados da página direta e do modal. Mantém `TaskDetailLayout` com abas e coluna lateral.
- Formulários com feedback inline no modal: editar tarefa, etapa, checklist, comentários, apontamento de horas, links, contatos do cliente, visibilidade e remoção de arquivos, exclusão de apontamentos.
- Upload de arquivos usa a integração de Storage já existente; abrir ou fechar o modal não envia nada.

## Próximos módulos (não incluídos na PR de Tarefas)
1. **CRM e Leads:** aproveitar o trabalho da PR #59, resolvendo o rebase antes de integrar o componente padrão e preservando origem/UTMs.
2. **Prospecção:** a PR #68 de modal está empilhada sobre #67; não sobrescrever score técnico >60, nichos prioritários, Inteligência de Mercado e Piloto Automático.
3. **Conteúdos:** já possui `EditorialDetailModal`; migrar apenas o shell (teclado, backdrop, dimensões), preservando suas abas, comentários e aprovação.
4. **Aprovações e Portal do Cliente:** avaliar permissões do cliente antes de adotar os novos controles.

## Homologação — não publicar sem teste
- [ ] CI completa no commit final: TypeScript, Vitest, Next build e banco Supabase.
- [ ] Vercel READY e navegação com login no mesmo SHA.
- [ ] Abre a ficha pelo card do Kanban e pela lista; mantém filtros, scroll horizontal e posicionamento após fechar.
- [ ] Abas, histórico, arquivos, datas e sidebar legíveis e sem overflow no celular.
- [ ] Alterar título/etapa, enviar comentário interno, adicionar checklist e registrar horas em **tarefa de teste**; não sair do modal.
- [ ] Testar ações de links, anexos, visibilidade, remoções, contatos e horas com uma tarefa de homologação, incluindo erros e atualização de dados.
- [ ] Confirmar que a versão direta mantém salvamento e navegação anteriores.
- [ ] RLS e confirmações de ações externas preservados.
