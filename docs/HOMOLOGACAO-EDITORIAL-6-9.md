# Homologação da release editorial UX 6–9

Release: PR #55 (https://github.com/jesstaverna/muvens-os/pull/55)
Branch: release/ux-editorial-6-8
Ambiente: **preview Vercel do commit final**, nunca usar preview de commit anterior.

Objetivo: testar a UX autenticada sem envios à Meta, sem mudanças de campanhas ou execução ManyChat.

## Pré-requisitos

- [ ] CI do SHA final da PR: database, TypeScript, Vitest e Next.js build aprovados.
- [ ] Preview Vercel exibe o mesmo SHA e status READY.
- [ ] Login admin MUVENS no preview, desktop e celular.
- [ ] Supabase: coluna editorial_owner_id em marketing_activities, FK para profiles e migration editorial_owner_assignment no histórico.
- [ ] Flags de publicação Meta continuam desabilitadas quando não explicitamente autorizadas.

## 1. Navegação

1. Abrir Central de Marketing → Conteúdos → Kanban.
2. Abrir detalhe de um conteúdo em tela cheia.
3. Testar Descrição → Etapas → Comentários com mouse e teclas de seta, Home e End.
4. Testar Tab, Shift+Tab e Escape; o foco não deve ir ao Kanban atrás da janela.
5. Fechar com X; o foco deve voltar ao título original.
6. Verificar largura de celular, scroll da janela e ausência de vazamento horizontal.

Esperado: sem perda de estado e sem acionamento de publicação.

## 2. Responsável editorial

1. Abrir conteúdo sem responsável.
2. Selecionar integrante interno e ativo no campo Atribuir a uma pessoa.
3. Confirmar nome/inicial no card e nome nas visões mês e lista.
4. Filtrar o Kanban por pessoa e por Sem responsável; limpar filtro.
5. Trocar por outra pessoa e, depois, limpar a atribuição.
6. Perfil não administrativo não deve editar atribuição.
7. Com duas sessões, alteração concorrente deve ser rejeitada sem sobrescrever.

Esperado: pessoa editorial não modifica automaticamente o responsável da tarefa de produção.

## 3. Conversa editorial

1. Abrir Comentários e publicar uma nota interna de teste.
2. Conferir autor e alinhamento da mensagem.
3. Usar Atualizar comentários para ver mensagens de outro integrante.
4. Recusar mensagem vazia ou superior a 4.000 caracteres.
5. Com fixture de mais de 150 mensagens, mostrar as 150 recentes em ordem cronológica.

Esperado: nenhuma mensagem enviada a redes sociais; falhas não devem apagar texto digitado.

## 4. Agendamento — sem publicar

1. Abrir Ver agendamento em um card Instagram aprovado.
2. Confirmar que o item é destacado e que a legenda vem somente de LEGENDA (sem misturar MANYCHAT/CHECKLIST).
3. Verificar mídia, CTA e limite de 2.200 caracteres.
4. Apenas com fixture segura: preparar registro sem autorizar envio Meta.
5. Em preparado não armado e não reivindicado, mudar legenda/modalidade/horário futuro Brasília.
6. Confirmar que armado, claimed, mídia em processamento, publicado, falha ou incerto bloqueiam edição/cancelamento.
7. Confirmar ausência de reenvio automático, inclusive quando o estado externo é incerto.

Esperado: nenhum disparo Meta, nenhuma duplicação ou modificação de históricos.

## Aceite final

- [ ] Desktop e celular homologados com login.
- [ ] Atribuição, navegação, comentários e fila persistem sem erros.
- [ ] Diferença entre responsável editorial e de produção clara.
- [ ] Sem alteração em campanhas, automações ManyChat e publicações reais.
- [ ] Verificar logs de runtime Vercel e branch mergeable após testes.
- [ ] Integrar na main somente após homologação; validar domínio definitivo e plano de rollback.

## Limitações

- A conexão de leitura do navegador em modo Chat não efetua cliques autenticados no preview.
- A coluna de atribuição foi aplicada de maneira aditiva ao Supabase principal sem atribuir pessoas.
- CI não substitui testes reais de Auth, UI e fluxos externos.
- Preview de commit intermediário não valida a release final.
