-- Apply only after CI and deployment review.
-- Internal queue; intentionally no executable state or worker integration.
create table if not exists public.editorial_publish_queue (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null unique references public.marketing_activities(id) on delete restrict,
  brand text not null check (brand = 'muvens'),
  platform text not null default 'instagram' check (platform = 'instagram'),
  publication_mode text not null check (publication_mode in ('manual','automatic')),
  scheduled_at timestamptz,
  check ((publication_mode = 'manual' and scheduled_at is null) or (publication_mode = 'automatic' and scheduled_at is not null)),
  caption text not null check (char_length(caption) <= 2200),
  media_path text not null,
  state text not null default 'prepared' check (state in ('prepared','cancelled')),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (media_path like ('muvens/' || activity_id::text || '/%'))
);
alter table public.editorial_publish_queue enable row level security;
revoke all on public.editorial_publish_queue from anon, authenticated, public;
grant select,insert,update on public.editorial_publish_queue to service_role;
