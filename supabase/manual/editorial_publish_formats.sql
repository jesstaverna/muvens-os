-- Apply AFTER editorial_publish_arming.sql, before deploying the expanded queue.
begin;
alter table public.editorial_publish_queue add column media_kind text not null default 'image' check(media_kind in ('image','carousel','reel')), add column media_paths text[], add column child_container_ids text[] not null default '{}';
update public.editorial_publish_queue set media_paths=array[media_path] where media_paths is null;
alter table public.editorial_publish_queue alter column media_paths set not null,
 add constraint editorial_publish_media_paths_check check (media_path=media_paths[1] and array_position(media_paths,null) is null and ((media_kind='carousel' and cardinality(media_paths) between 2 and 10) or (media_kind in ('image','reel') and cardinality(media_paths)=1))),
 add constraint editorial_publish_children_check check (array_position(child_container_ids,null) is null and cardinality(child_container_ids)<=cardinality(media_paths) and (media_kind='carousel' or cardinality(child_container_ids)=0));
create or replace function public.editorial_media_paths_compat() returns trigger
language plpgsql set search_path=public as $fn$
begin
 if new.media_paths is null then new.media_paths:=array[new.media_path]; end if;
 return new;
end;
$fn$;
create trigger editorial_media_paths_compat before insert on public.editorial_publish_queue for each row execute function public.editorial_media_paths_compat();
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
      and lower(a.format)=case q.media_kind when 'image' then 'estático' when 'carousel' then 'carrossel' when 'reel' then 'reels' end and p.scope='interno' and p.client_id is null
    )
  returning q.*;
$$;
revoke all on function public.claim_editorial_publication(uuid,text,text) from public,anon,authenticated;
grant execute on function public.claim_editorial_publication(uuid,text,text) to service_role;
commit;
