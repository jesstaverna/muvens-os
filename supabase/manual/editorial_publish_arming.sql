-- Automatic scheduling is separately armed per record. No existing record is armed.
begin;
alter table public.editorial_publish_queue
  add column armed_at timestamptz,
  add column armed_by uuid references auth.users(id) on delete restrict,
  add constraint editorial_publish_arming_check check (
    (armed_at is null and armed_by is null) or
    (publication_mode='automatic' and armed_at is not null and armed_by is not null)
  );
create index editorial_publish_due_idx on public.editorial_publish_queue (scheduled_at)
  where publication_mode='automatic' and armed_at is not null and state in ('prepared','container_ready');
create or replace function public.claim_editorial_publication(p_id uuid,p_stage text,p_mode text)
returns setof public.editorial_publish_queue
language sql security invoker set search_path=public as $$
  update public.editorial_publish_queue q
  set state=case p_stage when 'prepared' then 'creating' when 'container_ready' then 'publishing' end,
      claimed_at=now(),updated_at=now()
  where q.id=p_id and q.brand='muvens' and q.platform='instagram'
    and q.state=p_stage and p_stage in ('prepared','container_ready')
    and q.publication_mode=p_mode and p_mode in ('manual','automatic')
    and (p_mode='manual' or (
      q.armed_at is not null and q.armed_by is not null
      and q.scheduled_at<=now() and q.scheduled_at>=now()-interval '15 minutes'
      and exists (select 1 from public.editorial_publish_queue m where m.brand=q.brand and m.publication_mode='manual' and m.state='published' and m.published_media_id is not null)
    ))
    and exists (
      select 1 from public.marketing_activities a join public.marketing_plans p on p.id=a.plan_id
      where a.id=q.activity_id and a.plan_id='faa64499-52e2-44fd-9688-83a06a34b23a'::uuid
      and a.kind='conteudo' and a.status='aprovado' and a.channel='instagram'
      and a.format ilike 'estático' and p.scope='interno' and p.client_id is null
    )
  returning q.*;
$$;
revoke all on function public.claim_editorial_publication(uuid,text,text) from public,anon,authenticated;
grant execute on function public.claim_editorial_publication(uuid,text,text) to service_role;
commit;
