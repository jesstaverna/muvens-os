-- REVIEW ONLY. Do not run or copy into the migrations directory until the
-- production schema and deployment sequence have been reviewed.
-- Existing form_origin values and existing leads must remain unchanged.
begin;
alter table public.leads
  add column if not exists form_name text,
  add column if not exists utm_id text,
  add column if not exists campaign_id text,
  add column if not exists adgroup_id text,
  add column if not exists adset_id text,
  add column if not exists ad_id text,
  add column if not exists matchtype text,
  add column if not exists device text,
  add column if not exists network text,
  add column if not exists placement text,
  add column if not exists gclid text,
  add column if not exists gbraid text,
  add column if not exists wbraid text,
  add column if not exists referrer_url text,
  add column if not exists consent_advertising boolean,
  add column if not exists conversion_at timestamptz,
  add column if not exists cidade_uf text,
  add column if not exists situacao_perfil text,
  add column if not exists objetivo text,
  add column if not exists gmn_profile_url text;
alter table public.leads drop constraint leads_form_origin_check;
alter table public.leads add constraint leads_form_origin_check
  check (form_origin in ('sites','diagnostico','other','gmn'));
-- No update/backfill of existing leads; existing policies and grants stay intact.
commit;
