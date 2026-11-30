-- Internal manual qualification; no sending or CRM side effects.
create table public.prospect_qualifications (
 prospect_id uuid primary key references public.prospects(id) on delete cascade,
 fit text not null default 'unknown' check (fit in ('unknown','good','partial','poor')),
 interest text not null default 'unknown' check (interest in ('unknown','interested','not_now','not_interested')),
 timing text not null default 'unknown' check (timing in ('unknown','now','later')),
 next_action text not null default 'review' check (next_action in ('review','contact','follow_up','meeting','none')),
 next_date date,
 notes text not null default '' check (char_length(notes)<=2000),
 updated_by uuid not null references auth.users(id),
 updated_at timestamptz not null default now()
);
alter table public.prospect_qualifications enable row level security;
revoke all on public.prospect_qualifications from anon,authenticated;
grant select,insert,update on public.prospect_qualifications to authenticated;
create policy qualification_read on public.prospect_qualifications for select to authenticated using (app.has_role('admin','comercial'));
create policy qualification_insert on public.prospect_qualifications for insert to authenticated with check (app.has_role('admin','comercial') and updated_by=auth.uid() and exists(select 1 from public.prospects p where p.id=prospect_id and p.source<>'inbound'));
create policy qualification_update on public.prospect_qualifications for update to authenticated using (app.has_role('admin','comercial')) with check (app.has_role('admin','comercial') and updated_by=auth.uid() and exists(select 1 from public.prospects p where p.id=prospect_id and p.source<>'inbound'));
