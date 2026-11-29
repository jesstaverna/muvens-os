-- Draft definitions only. No triggers or send workers.
begin;
create table public.instagram_automation_flows (
 id uuid primary key default gen_random_uuid(),
 brand text not null check (brand in ('muvens','guria')),
 slug text not null check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug)<=80),
 name text not null check(length(name) between 1 and 120),
 definition jsonb not null check(jsonb_typeof(definition)='object'),
 status text not null default 'draft' check(status in ('draft','archived')),
 created_by uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(brand,slug)
);
alter table public.instagram_automation_flows enable row level security;
revoke all on public.instagram_automation_flows from public,anon,authenticated;
grant select,insert,update on public.instagram_automation_flows to service_role;
commit;
