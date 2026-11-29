-- Preservation-only imports; no execution path, no ManyChat changes.
begin;
create table public.instagram_migration_drafts (
 id uuid primary key default gen_random_uuid(),
 brand text not null check(brand in ('muvens','guria')),
 source text not null default 'manychat' check(source='manychat'),
 source_id text not null check(length(source_id) between 1 and 256),
 slug text not null check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug)<=80),
 name text not null check(length(name) between 1 and 120),
 category text,
 definition jsonb not null check(jsonb_typeof(definition)='object' and definition->>'source_status'='active' and definition->>'source_type'='automation'),
 status text not null default 'draft' check(status in ('draft','archived')),
 created_by uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now(),
 unique(brand,source,source_id),
 unique(brand,slug)
);
alter table public.instagram_migration_drafts enable row level security;
revoke all on public.instagram_migration_drafts from public,anon,authenticated;
grant select,insert,update on public.instagram_migration_drafts to service_role;
commit;
