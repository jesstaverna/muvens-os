-- Simulation history only. Apply after inbound and automation draft migrations.
begin;
alter table public.instagram_automation_flows add constraint instagram_flow_brand_id_unique unique(brand,id);
alter table public.instagram_inbound_events add constraint instagram_event_brand_id_unique unique(brand,id);
create table public.instagram_automation_runs (
 id uuid primary key default gen_random_uuid(),
 brand text not null check(brand in ('muvens','guria')),
 flow_id uuid not null,
 event_id uuid,
 mode text not null default 'simulation' check(mode='simulation'),
 status text not null check(status in ('matched','no_match','conflict')),
 flow_name text not null check(length(flow_name)<=120),
 flow_snapshot jsonb not null check(jsonb_typeof(flow_snapshot)='object'),
 result jsonb not null check(jsonb_typeof(result)='object'),
 created_by uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now(),
 foreign key(brand,flow_id) references public.instagram_automation_flows(brand,id) on delete restrict,
 foreign key(brand,event_id) references public.instagram_inbound_events(brand,id) on delete cascade
);
create index instagram_runs_brand_created_idx on public.instagram_automation_runs(brand,created_at desc);
alter table public.instagram_automation_runs enable row level security;
revoke all on public.instagram_automation_runs from public,anon,authenticated;
grant select,insert,delete on public.instagram_automation_runs to service_role;
commit;
