-- Google Ads (somente leitura): conexão OAuth, contas, estrutura de campanhas, métricas diárias e histórico de sincronização.
-- Aditiva: não altera tabelas, linhas, políticas ou grants existentes.
-- Escrita somente pelo service role (servidor). Usuários autenticados apenas leem, conforme perfil.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';

-- Conexão OAuth. O refresh token fica cifrado (AES-256-GCM, chave só no servidor) e NUNCA é legível pelo navegador.
create table if not exists public.google_ads_connections (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'conectada' check (status in ('conectada','erro','desconectada')),
  google_email text,
  scopes text[] not null default '{}',
  refresh_token_enc text,
  login_customer_id text,
  last_error text,
  connected_by uuid references public.profiles(id) on delete set null,
  connected_at timestamptz not null default now(),
  disconnected_at timestamptz,
  updated_at timestamptz not null default now()
);
-- Apenas uma conexão ativa por vez.
create unique index if not exists google_ads_connections_one_active_uidx
  on public.google_ads_connections ((true)) where status <> 'desconectada';
alter table public.google_ads_connections enable row level security;
revoke all on public.google_ads_connections from anon, authenticated;

-- Contas de anúncios acessíveis. brand_id liga a conta à marca (clients) para isolamento por marca.
create table if not exists public.google_ads_accounts (
  id uuid primary key default gen_random_uuid(),
  customer_id text not null unique check (customer_id ~ '^[0-9]{10}$'),
  name text,
  currency_code text,
  time_zone text,
  is_manager boolean not null default false,
  manager_customer_id text,
  status text,
  brand_id uuid references public.clients(id) on delete set null,
  sync_enabled boolean not null default true,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists google_ads_accounts_brand_idx on public.google_ads_accounts (brand_id);

create table if not exists public.google_ads_campaigns (
  account_id uuid not null references public.google_ads_accounts(id) on delete cascade,
  campaign_id text not null check (campaign_id ~ '^[0-9]+$'),
  name text not null,
  status text,
  serving_status text,
  channel_type text,
  bidding_strategy text,
  daily_budget_micros bigint,
  budget_limited boolean,
  start_date date,
  end_date date,
  updated_at timestamptz not null default now(),
  primary key (account_id, campaign_id)
);

create table if not exists public.google_ads_ad_groups (
  account_id uuid not null references public.google_ads_accounts(id) on delete cascade,
  ad_group_id text not null check (ad_group_id ~ '^[0-9]+$'),
  campaign_id text not null,
  name text not null,
  status text,
  updated_at timestamptz not null default now(),
  primary key (account_id, ad_group_id)
);
create index if not exists google_ads_ad_groups_campaign_idx on public.google_ads_ad_groups (account_id, campaign_id);

create table if not exists public.google_ads_ads (
  account_id uuid not null references public.google_ads_accounts(id) on delete cascade,
  ad_id text not null check (ad_id ~ '^[0-9]+$'),
  ad_group_id text not null,
  campaign_id text not null,
  ad_type text,
  status text,
  headlines text[] not null default '{}',
  descriptions text[] not null default '{}',
  final_urls text[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (account_id, ad_group_id, ad_id)
);
create index if not exists google_ads_ads_campaign_idx on public.google_ads_ads (account_id, campaign_id);

create table if not exists public.google_ads_keywords (
  account_id uuid not null references public.google_ads_accounts(id) on delete cascade,
  ad_group_id text not null,
  criterion_id text not null check (criterion_id ~ '^[0-9]+$'),
  campaign_id text not null,
  text text not null,
  match_type text,
  status text,
  negative boolean not null default false,
  quality_score integer check (quality_score is null or quality_score between 1 and 10),
  updated_at timestamptz not null default now(),
  primary key (account_id, ad_group_id, criterion_id)
);
create index if not exists google_ads_keywords_campaign_idx on public.google_ads_keywords (account_id, campaign_id);

-- Métricas diárias em cinco níveis. entity_id: id da campanha/grupo/anúncio/palavra-chave ('' para conta).
-- cost_micros e valores em micros (1 BRL = 1.000.000). Valores nulos = indisponíveis; zero é zero real.
create table if not exists public.google_ads_metrics_daily (
  account_id uuid not null references public.google_ads_accounts(id) on delete cascade,
  level text not null check (level in ('account','campaign','ad_group','ad','keyword')),
  entity_id text not null default '',
  parent_id text not null default '',
  metric_date date not null,
  impressions bigint,
  clicks bigint,
  cost_micros bigint,
  conversions numeric(18,4),
  conversions_value numeric(18,4),
  all_conversions numeric(18,4),
  search_budget_lost_impression_share numeric(7,6),
  synced_at timestamptz not null default now(),
  primary key (account_id, level, entity_id, parent_id, metric_date)
);
create index if not exists google_ads_metrics_date_idx on public.google_ads_metrics_daily (account_id, level, metric_date);

-- Conversões por ação de conversão (ex.: "Lead | LP Criação de Sites").
create table if not exists public.google_ads_conversions_daily (
  account_id uuid not null references public.google_ads_accounts(id) on delete cascade,
  campaign_id text not null,
  conversion_action text not null,
  metric_date date not null,
  conversions numeric(18,4),
  conversions_value numeric(18,4),
  synced_at timestamptz not null default now(),
  primary key (account_id, campaign_id, conversion_action, metric_date)
);

-- Termos de pesquisa (search_term_view), agregados por dia.
create table if not exists public.google_ads_search_terms_daily (
  account_id uuid not null references public.google_ads_accounts(id) on delete cascade,
  campaign_id text not null,
  ad_group_id text not null,
  search_term text not null,
  metric_date date not null,
  impressions bigint,
  clicks bigint,
  cost_micros bigint,
  conversions numeric(18,4),
  synced_at timestamptz not null default now(),
  primary key (account_id, campaign_id, ad_group_id, search_term, metric_date)
);
create index if not exists google_ads_search_terms_campaign_idx on public.google_ads_search_terms_daily (account_id, campaign_id, metric_date);

create table if not exists public.google_ads_sync_runs (
  id uuid primary key default gen_random_uuid(),
  account_id uuid references public.google_ads_accounts(id) on delete cascade,
  trigger text not null check (trigger in ('cron','manual','conexao')),
  status text not null default 'em_andamento' check (status in ('em_andamento','sucesso','parcial','erro')),
  date_from date,
  date_to date,
  requests integer not null default 0,
  rows_upserted integer not null default 0,
  error text,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  started_by uuid references public.profiles(id) on delete set null
);
create index if not exists google_ads_sync_runs_started_idx on public.google_ads_sync_runs (started_at desc);

-- RLS: leitura por perfil de equipe; nenhuma política de escrita (service role ignora RLS).
do $$
declare t text;
begin
  foreach t in array array['google_ads_accounts','google_ads_campaigns','google_ads_ad_groups','google_ads_ads','google_ads_keywords','google_ads_metrics_daily','google_ads_conversions_daily','google_ads_search_terms_daily','google_ads_sync_runs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke insert, update, delete on public.%I from authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

create policy google_ads_accounts_select on public.google_ads_accounts for select to authenticated
  using (app.has_role('admin','trafego','comercial'));
create policy google_ads_sync_runs_select on public.google_ads_sync_runs for select to authenticated
  using (app.has_role('admin','trafego'));

-- Tabelas filhas herdam o acesso da conta (isolamento por conta/marca).
do $$
declare t text;
begin
  foreach t in array array['google_ads_campaigns','google_ads_ad_groups','google_ads_ads','google_ads_keywords','google_ads_metrics_daily','google_ads_conversions_daily','google_ads_search_terms_daily'] loop
    execute format($f$create policy %I on public.%I for select to authenticated using (app.has_role('admin','trafego','comercial') and exists (select 1 from public.google_ads_accounts a where a.id = %I.account_id))$f$, t || '_select', t, t);
  end loop;
end $$;

commit;
