# Homologação — Ficha do prospecto sobre o dashboard

PR: https://github.com/jesstaverna/muvens-os/pull/58

## Objetivo
Abrir a ficha de uma empresa no Radar, no Kanban e nas listas sem perder a tela de origem, usando fundo escurecido e desfocado, navegação de registros e os diagnósticos e ações que já existem.

## Checklist antes de publicar
- [ ] CI de TypeScript, testes e build concluída no commit final.
- [ ] Preview da Vercel corresponde exatamente ao SHA da PR e está READY.
- [ ] Acesso autenticado com conta que tem permissão ao módulo Prospecção.
- [ ] Nenhum envio automático, aprovação de mensagem ou contato executado durante o teste.

## 1. Radar
1. Abrir `/prospeccao?tab=radar`, navegar até um dos cards de oportunidade.
2. Clicar **em qualquer área do card**, não apenas no CTA.
3. Confirmar que a URL passa a `/prospeccao/<id>?from=radar` e que a ficha abre sobre o **dashboard original desfocado**.
4. Confirmar que o painel original permanece na posição de scroll anterior.
5. Usar X e Escape: o detalhe fecha e o Radar mantém a posição.
6. Abrir outra empresa e testar os controles **Anterior** e **Próximo** sem retornar ao dashboard entre um e outro.

## 2. Kanban e listagens
1. Abrir `/prospeccao?tab=kanban` e clicar no cartão de uma empresa.
2. Confirmar que o modal abre e a coluna original fica ao fundo.
3. Se o prospecto estiver vinculado ao CRM, confirmar que **Abrir CRM** continua sendo um link independente.
4. Abrir a lista de prospectos com filtros e verificar que, ao fechar, a lista e os filtros permanecem iguais.
5. Verificar também o link de prospecto na fila de mensagens (sem enviar nenhum contato).

## 3. Ficha existente dentro do modal
1. Conferir score técnico, qualificação, evidências, diagnóstico, abordagens sugeridas, histórico de mensagens e contatos.
2. Usar os atalhos **Resumo, Qualificação, Diagnóstico, Abordagem, Histórico e Contato e ações** e verificar a rolagem até cada seção.
3. Confirmar que os campos e mensagens carregados correspondem à empresa selecionada.
4. Conferir a leitura da coluna principal e da barra lateral, no desktop e no celular.
5. Confirmar que o conteúdo da ficha é rolável sem rolar o dashboard atrás.
6. Pressionar Tab e Shift+Tab: foco deve permanecer dentro do modal. Ao fechar, voltar para o elemento anteriormente selecionado.
7. Clicar em **Abrir página**: a ficha deve abrir como página completa sem overlay.

## 4. Navegação direta e segurança
1. Copiar a URL de uma ficha e abri-la em uma nova aba: deve carregar **sem modal**, como a página de detalhe tradicional.
2. Tentar uma URL com ID inválido ou inacessível: não deve revelar informações de outras empresas.
3. Verificar que a abertura, navegação, fechamento e atalhos não criam mensagens, não alteram status e não aprovam envios.
4. Homologar ações de edição existentes apenas com dados de teste e com autorização explícita; não utilizar leads reais para testar conversão ou envio.

## Pendências a considerar em outra etapa
- Comentários internos dedicados a prospectos e atribuição de responsável comercial só devem ser adicionados após definição de fluxo e permissões. Esta PR não cria novas tabelas nem executa envios.
- O controle de navegação entre registros fica limitado aos primeiros 500 prospectos da consulta visível à sessão; não indica que todos os registros do banco foram carregados.
