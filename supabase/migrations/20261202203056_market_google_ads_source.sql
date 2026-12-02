alter table public.market_research_batches add column source text not null default 'manual' check(source in ('manual','google_ads_api'));
-- User-submitted data cannot impersonate the API.
drop policy market_research_insert on public.market_research_batches;
create policy market_research_insert on public.market_research_batches for insert to authenticated with check (app.has_role('admin','comercial','trafego') and created_by=(select auth.uid()) and source='manual');
grant select,insert on public.market_research_batches to service_role;
create table public.market_sync_runs (
 run_day date primary key,
 niche text not null,region text not null,
 status text not null default 'running' check(status in ('running','completed','failed','empty')),
 rows_count integer not null default 0,
 error text,created_at timestamptz not null default now(),finished_at timestamptz
);
alter table public.market_sync_runs enable row level security;
revoke all on public.market_sync_runs from anon,authenticated;
grant select on public.market_sync_runs to authenticated;
grant all on public.market_sync_runs to service_role;
create policy market_sync_read on public.market_sync_runs for select to authenticated using (app.has_role('admin','comercial','trafego'));
