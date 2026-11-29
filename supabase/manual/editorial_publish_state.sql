-- Stage 2: persistent send state. Applying this schema does NOT enable sending.
begin;
alter table public.editorial_publish_queue
  drop constraint editorial_publish_queue_state_check,
  add constraint editorial_publish_queue_state_check check (state in ('prepared','cancelled','creating','container_ready','publishing','published','failed','uncertain')),
  add column container_id text check (container_id ~ '^[0-9]{1,32}$'),
  add column published_media_id text unique check (published_media_id ~ '^[0-9]{1,32}$'),
  add column claimed_at timestamptz,
  add column published_at timestamptz,
  add column last_error text check (char_length(last_error) <= 500),
  add constraint editorial_publish_container_required check (state not in ('container_ready','publishing','published') or container_id is not null),
  add constraint editorial_publish_confirmation_required check (state <> 'published' or (published_media_id is not null and published_at is not null));
-- Compare-and-set claims: only one concurrent caller can own a given stage.
-- No automatic reclaim of stalled publishing: require explicit reconciliation.
create or replace function public.claim_editorial_publication(p_id uuid,p_stage text,p_mode text)
returns setof public.editorial_publish_queue
language sql security invoker set search_path = public as $$
  update public.editorial_publish_queue q
  set state = case p_stage when 'prepared' then 'creating' when 'container_ready' then 'publishing' end,
      claimed_at=now(),updated_at=now()
  where q.id=p_id and q.brand='muvens' and q.platform='instagram'
    and q.state=p_stage and p_stage in ('prepared','container_ready')
    and q.publication_mode=p_mode and p_mode in ('manual','automatic')
    and (p_mode='manual' or q.scheduled_at<=now())
    and exists (
      select 1 from public.marketing_activities a
      join public.marketing_plans p on p.id=a.plan_id
      where a.id=q.activity_id and a.kind='conteudo' and a.status='aprovado' and a.channel='instagram'
      and a.format ilike 'estático' and p.scope='interno' and p.client_id is null
    )
  returning q.*;
$$;
revoke all on function public.claim_editorial_publication(uuid,text,text) from public,anon,authenticated;
grant execute on function public.claim_editorial_publication(uuid,text,text) to service_role;
commit;
