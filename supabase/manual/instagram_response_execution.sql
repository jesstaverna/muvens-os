-- Apply after instagram_response_review. No outbound worker or triggers.
begin;
alter table public.instagram_response_queue drop constraint instagram_response_queue_state_check,
 add constraint instagram_response_queue_state_check check(state in ('draft','approved','cancelled','sending','sent','failed','uncertain','blocked')),
 add column sent_at timestamptz,
 add column provider_id text,
 add column claimed_at timestamptz,
 add column last_error text check(length(last_error)<=500),
 add constraint instagram_response_sent_check check(state<>'sent' or (provider_id is not null and sent_at is not null));
create or replace function public.claim_instagram_response(p_brand text,p_id uuid)
returns setof public.instagram_response_queue language sql security invoker set search_path=public as $$
 update public.instagram_response_queue q set state='sending',claimed_at=now()
 where q.id=p_id and q.brand=p_brand and q.state='approved' and q.reviewed_by is not null and q.reviewed_at is not null
 and q.action_type in ('comment_reply','private_reply','direct_reply')
 and exists(select 1 from public.instagram_inbound_events e where e.brand=q.brand and e.id=q.event_id and e.state<>'ignored' and e.actor_id is not null and e.occurred_at<=now() and ((q.action_type='direct_reply' and e.kind='message' and e.occurred_at>now()-interval '24 hours') or (q.action_type in ('comment_reply','private_reply') and e.kind='comment' and e.occurred_at>now()-interval '7 days')))
 returning q.*;
$$;
revoke all on function public.claim_instagram_response(text,uuid) from public,anon,authenticated;
grant execute on function public.claim_instagram_response(text,uuid) to service_role;
commit;
