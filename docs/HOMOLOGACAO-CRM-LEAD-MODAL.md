# Homologação — CRM e Leads em janela contextual

Objetivo: abrir o lead no próprio funil, mantendo o CRM ao fundo escuro e desfocado, como no detalhe editorial. A rota direta `/crm/<id>` continua funcionando.

## Antes de publicar
- [ ] Validar CI do último commit: TypeScript, Vitest, build e banco.
- [ ] Preview Vercel do mesmo SHA disponível e autenticado.
- [ ] Usar registros de teste para alterar campos, lembretes ou histórico; **não editar leads comerciais reais apenas para homologar**.
- [ ] Não ativar integrações, envios de mensagens ou automações.

## Kanban
1. Abrir `/crm?view=kanban`, aplicar um filtro por responsável ou origem.
2. Clicar na área do card de um lead.
3. Confirmar que o modal ocupa o primeiro plano e mantém o Kanban visível e desfocado ao fundo, preservando a posição horizontal.
4. Abrir o menu **Mover** do card e confirmar que essa ação continua independente da abertura da ficha; não mover um lead real durante o teste.
5. Fechar com X e Escape e conferir se o filtro e a posição do Kanban foram preservados.
6. Navegar pelo lead anterior e próximo: não empilhar telas nem perder o contexto.

## Lista e Calendário
1. Acessar `/crm?view=lista`, filtrar por nome, responsável ou origem e clicar no nome do lead.
2. Conferir que o modal abre mantendo a lista filtrada ao fundo.
3. Abrir a visão `calendario`, selecionar um registro e verificar o mesmo comportamento.
4. Ao fechar, retornar exatamente à visualização anterior.

## Ficha completa do lead
1. Conferir **Dados do lead**, **Origem**, **Qualificação**, **Propostas**, **Lembretes** e **Histórico**.
2. Usar os atalhos do cabeçalho e confirmar que a rolagem interna alcança a seção escolhida.
3. Verificar formulário completo, status, responsável, WhatsApp/e-mail, origem/UTMs, propostas e histórico.
4. Validar links externos de proposta ou cliente sem alterar seu fluxo.
5. Em dados de teste, editar um campo, salvar e verificar a persistência. Confirmar como redirecionamentos de ações existentes se comportam dentro do modal.
6. Clicar em **Abrir página**: a ficha deve abrir no formato tradicional, sem modal.
7. Abrir `/crm/<id>` diretamente em nova guia: deve carregar a página existente normalmente.

## Acessibilidade e mobile
- [ ] Dialog com título, foco inicial, Tab/Shift+Tab contidos no modal e Escape para fechar.
- [ ] Ao fechar, foco retorna ao card, se ele ainda existir no DOM.
- [ ] Body e Kanban ao fundo não devem rolar enquanto a janela está aberta.
- [ ] Modal em tela cheia no celular, conteúdo rolável, botões não cortados.
- [ ] Sem vazamento horizontal, sobreposição do menu lateral ou ações invisíveis.
- [ ] Nenhum envio de mensagem, campanha ou automação é disparado pela abertura ou troca de lead.

## Segurança e limites
- Somente leitura de dados adicionais via RLS para abrir a janela e consultar leads adjacentes (até 500 registros do recorte).
- Registros inacessíveis devem retornar página não encontrada ou erro de acesso, sem revelar informações.
- Status e ações usam permissões e validações já existentes.
- Se o preview Vercel estiver bloqueado por limite de deployments, **não mesclar na main antes de testar a versão final**.
