-- Apply before enabling signed webhook ingestion. No automation sends are enabled.
begin;
create table public.instagram_inbound_events (
 id uuid primary key default gen_random_uuid(),
 brand text not null check (brand in ('muvens','guria')),
 event_key text not null unique check(event_key ~ '^[a-f0-9]{64}$'),
 kind text not null check(kind in ('comment','message')),
 external_id text not null,
 actor_id text,
 media_id text,
 text text not null check(char_length(text)<=4000),
 occurred_at timestamptz,
 received_at timestamptz not null default now(),
 state text not null default 'received' check(state in ('received','reviewed','ignored'))
);
create index instagram_inbound_brand_received_idx on public.instagram_inbound_events(brand,received_at desc);
alter table public.instagram_inbound_events enable row level security;
revoke all on public.instagram_inbound_events from public,anon,authenticated;
grant select,insert,update,delete on public.instagram_inbound_events to service_role;
commit;
