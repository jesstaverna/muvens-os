\set ON_ERROR_STOP on
-- RLS do Google Ads: leitura por perfil de equipe, nenhuma escrita pelo cliente, token inacessível.
create or replace function pg_temp.expect_failure(sql text, code text) returns void language plpgsql as $$
begin
  execute sql; raise exception 'ERA ESPERADA UMA FALHA: %', sql;
exception when others then
  if sqlerrm like 'ERA ESPERADA UMA FALHA%' then raise; end if;
  if sqlstate <> code then raise exception 'Erro inesperado % (esperado %): %', sqlstate, code, sqlerrm; end if;
end $$;

reset role;
insert into public.google_ads_connections(status, refresh_token_enc) values ('conectada', 'v1.x.y.z');
insert into public.google_ads_accounts(id, customer_id, name, currency_code) values ('aaaaaaaa-0000-4000-8000-000000000001', '1234567890', 'Conta teste', 'BRL');
insert into public.google_ads_campaigns(account_id, campaign_id, name, status) values ('aaaaaaaa-0000-4000-8000-000000000001', '111', 'Campanha', 'ENABLED');
insert into public.google_ads_metrics_daily(account_id, level, entity_id, metric_date, clicks) values ('aaaaaaaa-0000-4000-8000-000000000001', 'campaign', '111', current_date, 5);

-- Comercial lê métricas; não escreve; não vê o token.
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a2';
do $$ begin
  assert (select count(*) from public.google_ads_campaigns) = 1, 'comercial lê campanhas';
  assert (select count(*) from public.google_ads_metrics_daily) = 1, 'comercial lê métricas';
end $$;
select pg_temp.expect_failure($$select * from public.google_ads_connections$$, '42501');
select pg_temp.expect_failure($$insert into public.google_ads_campaigns(account_id, campaign_id, name) values ('aaaaaaaa-0000-4000-8000-000000000001','222','x')$$, '42501');
select pg_temp.expect_failure($$update public.google_ads_accounts set name = 'x'$$, '42501');
select pg_temp.expect_failure($$delete from public.google_ads_metrics_daily$$, '42501');

-- Admin também não escreve pelo cliente (apenas o servidor com service role) e não lê o token.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select pg_temp.expect_failure($$insert into public.google_ads_metrics_daily(account_id, level, entity_id, metric_date) values ('aaaaaaaa-0000-4000-8000-000000000001','campaign','111',current_date - 1)$$, '42501');
select pg_temp.expect_failure($$select refresh_token_enc from public.google_ads_connections$$, '42501');

-- Designer e financeiro não enxergam dados de anúncios.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a4';
do $$ begin assert (select count(*) from public.google_ads_campaigns) = 0, 'designer não vê campanhas'; assert (select count(*) from public.google_ads_accounts) = 0, 'designer não vê contas'; end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a3';
do $$ begin assert (select count(*) from public.google_ads_metrics_daily) = 0, 'financeiro não vê métricas'; end $$;

-- Anônimo não acessa nada.
reset role; set role anon;
select pg_temp.expect_failure($$select * from public.google_ads_campaigns$$, '42501');
reset role;
-- Unicidade: uma única conexão ativa.
select pg_temp.expect_failure($$insert into public.google_ads_connections(status) values ('conectada')$$, '23505');
-- Upsert idempotente das métricas (sem duplicidade).
insert into public.google_ads_metrics_daily(account_id, level, entity_id, metric_date, clicks) values ('aaaaaaaa-0000-4000-8000-000000000001','campaign','111',current_date,9)
  on conflict (account_id, level, entity_id, parent_id, metric_date) do update set clicks = excluded.clicks;
do $$ begin assert (select count(*) from public.google_ads_metrics_daily) = 1 and (select clicks from public.google_ads_metrics_daily) = 9, 'upsert sem duplicidade'; end $$;
