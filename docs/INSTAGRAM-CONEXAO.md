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
