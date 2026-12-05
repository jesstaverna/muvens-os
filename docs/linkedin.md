# Prospecção LinkedIn

Rota `/linkedin`: Dashboard, Funil, Leads, Cadências, Fila de aprovação, Limites (somente admin). Acesso conforme `profiles.role` e RLS já existentes em admin/comercial.

## Banco (sem migrations)

As tabelas e as políticas são preexistentes. `supabase/manual/linkedin_functions.sql` registra somente RPCs SECURITY INVOKER (sem mudanças de tabela, índice, trigger ou RLS). Para verificar a instalação, execute `supabase/manual/linkedin_verify.sql` numa transação: todas as linhas temporárias e configurações são revertidas.

O CSV usa a restrição UNIQUE de `linkedin_url_norm`, coluna gerada pelo banco; a aplicação normaliza URLs de perfil e não escreve na coluna gerada.

## Geração

O cron Vercel chama `GET /api/linkedin/queue` a cada 15 minutos, autenticado pelo CRON_SECRET existente. A tela Fila também oferece geração manual. Ambos usam `li_generate_actions()`, com lock transacional, limites diários com base na criação das ações e janela em America/Sao_Paulo. Uma inscrição não acumula dois passos simultaneamente em aberto. Uma ação final pendente ainda pode ser consumida após inscrição concluída. Ações para leads respondidos, em oportunidade ou descartados são canceladas antes de novas reservas.

## Contrato para o consumidor futuro (nenhum envio implementado)

Use o cliente Supabase autenticado do usuário com role admin/comercial; nunca exponha service role na extensão.

- `POST /rest/v1/rpc/li_claim_next`, corpo `{}`: retorna null quando não há ação elegível, fora da janela, limite atingido, execução desativada ou uma ação já reservada. Caso contrário, retorna uma ação com id, kind, body, linkedin_url, full_name e status executando, reservada atomicamente. Com aprovação humana obrigatória a ação precisa estar aprovada; quando desabilitada, a rotina registra aprovação automática sem atribuir aprovador humano.
- `POST /rest/v1/rpc/li_record_result`, corpo `{"p_action":"UUID","p_success":true,"p_error":null}`: registra resultado e evento; chamadas repetidas para uma ação já finalizada não repetem eventos. Para falha, p_success=false e p_error deve conter a descrição. A data de execução marca a reserva, evitando consumo duplicado da cota.
- `li_change_stage(p_lead,p_stage)` é o caminho de atualização do funil, com evento e cancelamento transacionais.
- O intervalo mínimo é aplicado entre reservas. O máximo é uma configuração de operação para o consumidor futuro (não há envio automático nesta entrega). Ações reservadas e sem retorno bloqueiam novas reservas deliberadamente; precisam de resolução explícita, não retentativa silenciosa.

O enum de eventos existente não contempla mudança para Novo/Descartado nem visita. Nesses casos o registro usa tipo oportunidade com payload.audit_only=true e o contexto do movimento/visita. O dashboard exclui esses registros das métricas comerciais, sem mudar a restrição do banco.

O estado inicial de execução permanece desligado. Não há integração que faça login, visite páginas ou envie convites/mensagens no LinkedIn.

## Operação assistida

A fila agora permite reservar uma ação, abrir seu perfil manualmente, copiar o texto e registrar o resultado confirmado pelo operador. A reserva respeita o interruptor, os limites, a pausa de conexão e a aprovação configurada. Mensagens e follow-ups só são gerados e reservados após o aceite confirmado (etapa conectado). Convites já registrados não são repetidos. Nenhuma extensão, clique ou envio automático é implementado.
