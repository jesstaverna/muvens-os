-- Apply after instagram_inbound and instagram_automation_history.
-- Review only; no trigger or outbound worker.
begin;
create table public.instagram_response_queue (
 id uuid primary key default gen_random_uuid(),
 brand text not null check(brand in ('muvens','guria')),
 event_id uuid not null,
 flow_id uuid not null,
 step_index integer not null check(step_index between 0 and 23),
 action_type text not null check(action_type in ('comment_reply','private_reply','direct_reply','crm_tag')),
 content text not null check(length(content) between 1 and 1000),
 state text not null default 'draft' check(state in ('draft','approved','cancelled')),
 created_by uuid not null references auth.users(id) on delete restrict,
 reviewed_by uuid references auth.users(id) on delete restrict,
 created_at timestamptz not null default now(),
 reviewed_at timestamptz,
 unique(brand,event_id,flow_id,step_index),
 foreign key(brand,event_id) references public.instagram_inbound_events(brand,id) on delete cascade,
 foreign key(brand,flow_id) references public.instagram_automation_flows(brand,id) on delete restrict,
 check(action_type<>'crm_tag' or length(content)<=60)
);
create unique index instagram_response_unique_kind on public.instagram_response_queue(brand,event_id,action_type) where action_type<>'crm_tag';
create index instagram_response_brand_created_idx on public.instagram_response_queue(brand,created_at desc);
alter table public.instagram_response_queue enable row level security;
revoke all on public.instagram_response_queue from public,anon,authenticated;
grant select,insert,update,delete on public.instagram_response_queue to service_role;
-- Explicit linkage only; no automatic lead creation or cross-brand merge.
create table public.instagram_contact_leads(
 brand text not null check(brand='muvens'),
 actor_id text not null check(length(actor_id) between 1 and 256),
 lead_id uuid not null references public.leads(id) on delete cascade,
 linked_by uuid not null references auth.users(id) on delete restrict,
 linked_at timestamptz not null default now(),
 primary key(brand,actor_id)
);
alter table public.instagram_contact_leads enable row level security;
revoke all on public.instagram_contact_leads from public,anon,authenticated;
grant select,insert,delete on public.instagram_contact_leads to service_role;
commit;
