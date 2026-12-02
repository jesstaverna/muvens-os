create table public.prospect_pilot_settings (
 id integer primary key check (id=1),
 enabled boolean not null default false,
 daily_limit integer not null default 20 check (daily_limit between 1 and 20),
 min_score integer not null default 61 check (min_score between 61 and 100),
 cost_acknowledged boolean not null default false,
 updated_by uuid references auth.users(id),
 updated_at timestamptz not null default now(),
 check (not enabled or cost_acknowledged)
);
insert into public.prospect_pilot_settings(id) values (1);
create table public.prospect_pilot_runs (
 id uuid primary key default gen_random_uuid(),
 run_day date not null unique,
 niche text not null,
 city text not null,
 requested integer not null check (requested between 1 and 20),
 min_score integer not null check (min_score between 61 and 100),
 status text not null default 'running' check (status in ('running','completed','partial','failed')),
 found integer not null default 0,
 created integer not null default 0,
 duplicates integer not null default 0,
 analyzed integer not null default 0,
 qualified integer not null default 0,
 error text,
 started_at timestamptz not null default now(),
 finished_at timestamptz
);
alter table public.prospects add column pilot_run_id uuid references public.prospect_pilot_runs(id) on delete set null;
create index prospects_pilot_run_idx on public.prospects(pilot_run_id) where pilot_run_id is not null;
alter table public.prospect_pilot_settings enable row level security;
alter table public.prospect_pilot_runs enable row level security;
revoke all on public.prospect_pilot_settings,public.prospect_pilot_runs from anon,authenticated;
grant select on public.prospect_pilot_settings,public.prospect_pilot_runs to authenticated;
grant update(enabled,daily_limit,min_score,cost_acknowledged,updated_by,updated_at) on public.prospect_pilot_settings to authenticated;
grant all on public.prospect_pilot_settings,public.prospect_pilot_runs to service_role;
create policy pilot_settings_read on public.prospect_pilot_settings for select to authenticated using (app.has_role('admin','comercial'));
create policy pilot_settings_update on public.prospect_pilot_settings for update to authenticated using (app.has_role('admin')) with check (app.has_role('admin') and updated_by=(select auth.uid()));
create policy pilot_runs_read on public.prospect_pilot_runs for select to authenticated using (app.has_role('admin','comercial'));
-- For pilot prospects, automatically generated messages cannot acquire approval without an explicit approving user.
create function public.prospect_pilot_require_manual_approval() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.status='aprovada' and new.approved_by is null and exists(select 1 from public.prospects p where p.id=new.prospect_id and p.pilot_run_id is not null) then
  new.status:='rascunho'; new.approved_at:=null;
 end if;
 return new;
end; $$;
revoke execute on function public.prospect_pilot_require_manual_approval() from public,anon,authenticated;
create trigger prospect_pilot_manual_approval before insert or update of status,approved_by on public.outreach_messages for each row execute function public.prospect_pilot_require_manual_approval();
