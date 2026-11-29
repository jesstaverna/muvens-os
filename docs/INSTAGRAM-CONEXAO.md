# Central de Marketing — etapa 1 (Instagram)

Referência: issue #18.

- Contas de teste: @muvens_ag e @guria.dodesign. Tokens individuais configurados exclusivamente no servidor.
- Rota interna `/marketing`, disponível apenas ao administrador autenticado, consulta identidade e contagens do perfil pela API. Sem dados simulados. Valida ID e username para impedir troca de marcas.
- Usa API Graph versionada (v27.0 por padrão), consulta somente hosts oficiais da Meta, sem redirecionamentos, sem incluir token na URL ou resposta renderizada. A escolha de host precisa ser validada com os tokens reais do login unificado.
- Nenhum envio, publicação, alteração de anúncios, ingestão de mensagens ou mudança de banco nesta etapa.
- Os tokens de produção não são compartilhados com previews. Para teste real em homologação, configurar tokens de teste sensíveis e restritos ao ambiente/branch autorizado; não copiar para GitHub ou chat. Não marcar a integração como operacional sem consulta real.
- Esta etapa utiliza os tokens já emitidos no painel Meta. OAuth/login unificado (callback, state, troca de código, revogação) continua pendente.
- Webhooks continuam desativados até existir endpoint HTTPS com GET de verificação, POST com HMAC SHA-256 do corpo bruto, persistência idempotente e retenção de eventos. Nunca ativar assinaturas antes da validação de recebimento e deduplicação.
- Permissão de insights orgânicos, capacidade de publicar, mensagens e anúncios precisam de testes próprios e eventual revisão da Meta. Manter ManyChat ativo.

## Aceite
1. CI (typecheck, testes, build).
2. Verificar acesso negado a não administradores e ausência de segredos no HTML/JSON/logs.
3. Verificar identidade, contagens disponíveis e resposta a token ausente/inválido.
4. Confirmar ambas as consultas reais em ambiente autorizado; só depois avançar para calendário/publicação e webhooks. Não fazer deploy de produção sem revisão.

Referências: https://developers.facebook.com/docs/graph-api/reference/shadow-ig-user e https://developers.facebook.com/docs/graph-api/webhooks/getting-started/webhooks-for-instagram/

## Etapa 1B — validação do callback (ainda sem assinaturas)

- Callback planejado em produção: `https://muvens-os.vercel.app/api/instagram/webhook` (confirmar domínio público e deploy antes de registrar).
- Na Vercel, variáveis sensíveis exclusivas do servidor: `META_APP_SECRET` (segredo do app da Meta, não o token de acesso do Instagram) e `META_WEBHOOK_VERIFY_TOKEN` (segredo aleatório exclusivo com pelo menos 32 bytes).
- GET retorna o desafio apenas se modo e token forem válidos. POST verifica HMAC SHA-256 no corpo bruto, limita tamanho e retorna 503 mesmo para uma entrega válida enquanto a fila durável não existir. Não registra conteúdo de DM, credenciais ou eventos.
- A exceção de autenticação do middleware é restrita ao caminho exato do callback; nenhuma outra rota foi liberada.
- **Não habilitar assinaturas de webhooks ainda**. A persistência de eventos, deduplicação por evento/entrega, retenção, isolamento por marca e testes de recebimento são obrigatórios antes da ativação. Um GET aprovado não comprova que comentários ou mensagens são processados.
- O Supabase de produção já tem `hub_brands`, `marketing_plans`, `marketing_activities`, `social_connections`, `social_connection_secrets`, `social_oauth_pending`, `social_period_metrics` e `social_post_metrics`. Reconciliar essas estruturas com o código e RLS antes de criar tabelas novas; não duplicar ou substituir dados legados. Nenhuma migração foi aplicada nesta etapa.
