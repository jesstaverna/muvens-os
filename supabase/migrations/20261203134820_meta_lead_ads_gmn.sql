-- Migration applied and recorded by Supabase as 20261203134820_meta_lead_ads_gmn.
-- Meta Lead Ads (formulário instantâneo) para Google Meu Negócio: campos próprios, dedupe pelo ID do lead da Meta e log bruto de eventos.
-- Aditiva: não altera linhas existentes nem políticas/grants atuais.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';

alter table public.leads
  add column if not exists meta_lead_id text,
  add column if not exists meta_form_id text,
  add column if not exists meta_campaign_name text,
  add column if not exists meta_adset_name text,
  add column if not exists meta_ad_name text,
  add column if not exists meta_platform text,
  add column if not exists capture_channel text;

-- Um lead da Meta (leadgen_id) vira no máximo um lead no CRM, mesmo com reenvio do webhook.
create unique index if not exists leads_meta_lead_id_uidx on public.leads (meta_lead_id) where meta_lead_id is not null;
create index if not exists leads_meta_ad_idx on public.leads (ad_id) where meta_lead_id is not null;

alter table public.leads drop constraint if exists leads_form_origin_check;
alter table public.leads add constraint leads_form_origin_check
  check (form_origin in ('sites','diagnostico','other','gmn','meta_gmn'));

-- Log de eventos recebidos da Meta (auditoria e reprocessamento). Sem políticas: acesso só pelo service role.
create table if not exists public.meta_lead_events (
  id uuid primary key default gen_random_uuid(),
  leadgen_id text not null,
  page_id text,
  form_id text,
  status text not null default 'recebido' check (status in ('recebido','processado','duplicado','erro')),
  lead_id uuid references public.leads(id) on delete set null,
  error text,
  attempts integer not null default 1,
  received_at timestamptz not null default now(),
  processed_at timestamptz
);
create unique index if not exists meta_lead_events_leadgen_uidx on public.meta_lead_events (leadgen_id);
alter table public.meta_lead_events enable row level security;
revoke all on public.meta_lead_events from anon, authenticated;

commit;
