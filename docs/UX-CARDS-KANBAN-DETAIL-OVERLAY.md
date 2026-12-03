# Padrão Muvens OS — ficha contextual a partir de cards e Kanban

## Quando aplicar
Toda visualização em cards, Kanban, lista, feed ou calendário que represente
**um registro com página de detalhe própria** pode abrir a ficha no mesmo contexto.
**Não** aplicar automaticamente a cards de KPI, botões de ação ou filtros.

## Comportamento e dimensões
- **Desktop, ficha padrão:** largura máxima de 940 px.
- **Desktop, ficha complexa:** largura máxima de 1.080 px (tarefas, com propriedades e abas).
- **Altura:** até 92% da viewport, com cabeçalho fixo e somente o conteúdo interno rolável.
- **Mobile:** ocupa a tela disponível, com padding de safe area.
- **Fundo:** painel original permanece montado, escurecido com `bg-black/75` e desfocado com `backdrop-blur-[6px]`.
- Não transformar o modal em uma página inteira em desktop; não ocultar a identidade do dashboard.

## Navegação
1. Um clique no conteúdo do card abre a ficha; ações independentes (arrastar,
   mover etapa, selecionar status, menu, link externo) não abrem a ficha.
2. A ficha abre por **rota interceptada** do Next.js App Router e um slot
   paralelo `@modal` no layout do módulo.
3. Usar `scroll={false}` nos links de abertura para preservar rolagem e filtros.
4. Fechar com X/Escape retorna ao contexto usando `router.back()`. O foco
   deve retornar ao card anteriormente ativo quando ele permanecer no DOM.
5. Próximo/anterior trocam o registro via `replace` e `scroll={false}`,
   sem empilhar janelas no histórico.
6. Acessar o endereço diretamente, atualizar a página ou compartilhar a URL
   deve continuar abrindo a **página de detalhe tradicional**.
7. O botão **Abrir página** navega para a versão completa.

## Conteúdo
- Não duplicar título grande e menu de volta da página original dentro do modal;
  usar `embedded` e aproveitar os mesmos dados, permissões e componentes.
- Manter abas internas do registro, sem criar navegação paralela redundante.
- Ações de edição de formulário devem atualizar o conteúdo no contexto e mostrar
  resultado acessível, sem forçar redirecionamento para a página completa.
- Confirmar ações destrutivas ou que afetem terceiros, como excluir, publicar,
  aprovar envios, enviar mensagens ou alterar status críticos.
- Não carregar outras entidades sem autorização. Consultar somente vizinhos
  acessíveis ao usuário via RLS; limitar consultas por desempenho.

## Aplicação por módulo
| Módulo | Origem | Detalhe | Estágio |
| --- | --- | --- | --- |
| Projetos e Tarefas | Kanban/lista/cards | Descrição, Etapas, Comentários, propriedades | PR #69, primeira implementação sobre main |
| CRM e Leads | Funil/lista/calendário | Dados, Origem, Qualificação, Propostas, Lembretes, Histórico | PR #59; revisar e migrar para componente compartilhado após #69 |
| Prospecção | Radar/Kanban/lista | Resumo, Diagnóstico, Qualificação, Histórico | PR #68 sobre #67; substituir shell local após convergência |
| Conteúdos editoriais | Calendário/feed/boards | Briefing, copy, programação, comentários | PR #55; harmonizar após convergência |
| Outros futuros | Kanban/tiles com registro detalhado | Próprio detalhe real | Adotar componente compartilhado desde o início |

A base visual é `src/components/ContextualRecordOverlay.tsx`. Para cada
novo módulo, implementar somente o slot interceptado, a consulta autorizada ao
registro e a versão embutida da ficha. Evitar copiar o componente.

## Checklist antes de publicar
- [ ] CI do último commit: TypeScript, testes, build Next.js e banco.
- [ ] Preview READY do mesmo commit; autenticação com perfil habilitado.
- [ ] Abrir pelo Kanban, lista e filtros ativos; confirmar fundo desfocado.
- [ ] Fechar por X/Escape, abrir novamente e preservar rolagem, filtros e foco.
- [ ] Confirmar Tab/Shift+Tab e leitura via leitor de tela.
- [ ] Abrir URL direta e testar atualização do navegador.
- [ ] Verificar anterior/próximo e as permissões em cada registro.
- [ ] Conferir drag-and-drop, movimentação e demais ações independentes.
- [ ] Testar gravação com registro de homologação: sem perder o modal.
- [ ] Conferir celular, tablet e desktop (cabeçalho, abas, rolagem e largura).
- [ ] Sem publicar, disparar contatos ou alterar dados reais durante o teste.
