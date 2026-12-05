-- RPCs only. No table, trigger, policy, or migration changes.
-- One transaction-scoped lock serializes queue generation, claims and stage changes.
begin;
create or replace function public.li_change_stage(p_lead uuid, p_stage text)
returns void language plpgsql security invoker set search_path = '' as $$
declare old_stage text; event_type text;
begin
  if not app.has_role('admin','comercial') then raise exception 'Sem acesso'; end if;
  if p_stage not in ('novo','conexao_enviada','conectado','respondeu','oportunidade','descartado') then raise exception 'Etapa inválida'; end if;
  perform pg_catalog.pg_advisory_xact_lock(78134591);
  select stage into strict old_stage from public.li_leads where id=p_lead for update;
  if old_stage=p_stage then return; end if;
  update public.li_leads set stage=p_stage where id=p_lead;
  event_type := case p_stage when 'conexao_enviada' then 'convite_enviado' when 'conectado' then 'convite_aceito' when 'respondeu' then 'resposta' else 'oportunidade' end;
  insert into public.li_events(li_lead_id,type,payload) values(p_lead,event_type,pg_catalog.jsonb_build_object('origin','stage_change','from',old_stage,'to',p_stage,'audit_only',p_stage in ('novo','descartado'),'by',auth.uid()));
  if p_stage in ('respondeu','oportunidade','descartado') then
    update public.li_enrollments set status=case when p_stage='descartado' then 'cancelado' else 'respondeu' end,next_action_at=null,finished_at=now()
    where li_lead_id=p_lead and status in ('ativo','pausado','concluido');
    update public.li_actions set status='cancelada' where li_lead_id=p_lead and status in ('pendente','aprovada');
  end if;
end $$;

create or replace function public.li_enroll(p_lead uuid,p_cadence uuid)
returns uuid language plpgsql security invoker set search_path='' as $$
declare first_step public.li_cadence_steps%rowtype; new_id uuid;
begin
 if not app.has_role('admin','comercial') then raise exception 'Sem acesso'; end if;
 perform pg_catalog.pg_advisory_xact_lock(78134591);
 if not exists(select 1 from public.li_leads where id=p_lead and stage not in ('respondeu','oportunidade','descartado')) then raise exception 'Lead indisponível para inscrição'; end if;
 if not exists(select 1 from public.li_cadences where id=p_cadence and active) then raise exception 'Cadência inativa'; end if;
 select * into first_step from public.li_cadence_steps where cadence_id=p_cadence order by position limit 1;
 if not found then raise exception 'Cadência sem passos'; end if;
 insert into public.li_enrollments(li_lead_id,cadence_id,current_step,next_action_at)
 values(p_lead,p_cadence,first_step.position,now()+pg_catalog.make_interval(days=>first_step.delay_days)) returning id into new_id;
 return new_id;
end $$;

create or replace function public.li_generate_actions()
returns integer language plpgsql security invoker set search_path='' as $$
declare cfg public.li_settings%rowtype; e record; step public.li_cadence_steps%rowtype; nxt public.li_cadence_steps%rowtype;
 t timestamptz:=now(); loc timestamp; day_start timestamptz; day_end timestamptz; invites integer; messages integer; generated integer:=0;
begin
 if current_user <> 'service_role' and not app.has_role('admin','comercial') then raise exception 'Sem acesso'; end if;
 perform pg_catalog.pg_advisory_xact_lock(78134591);
 select * into strict cfg from public.li_settings where id=1;
 -- Reconcile externally updated lead stages before planning, regardless of window.
 update public.li_enrollments en set status=case when l.stage='descartado' then 'cancelado' else 'respondeu' end, next_action_at=null,finished_at=t
 from public.li_leads l where l.id=en.li_lead_id and l.stage in ('respondeu','oportunidade','descartado') and en.status in ('ativo','pausado','concluido');
 update public.li_actions a set status='cancelada' from public.li_leads l where l.id=a.li_lead_id and l.stage in ('respondeu','oportunidade','descartado') and a.status in ('pendente','aprovada');
 -- A connection can be recorded manually before its scheduled invite.
 update public.li_actions a set status='cancelada' from public.li_leads l where l.id=a.li_lead_id and l.stage in ('conexao_enviada','conectado') and a.kind='connect' and a.status in ('pendente','aprovada');
 loc:=t at time zone 'America/Sao_Paulo';
 if (cfg.weekdays_only and extract(isodow from loc)>5) or extract(hour from loc)<cfg.window_start_hour or extract(hour from loc)>=cfg.window_end_hour then return 0; end if;
 day_start:=date_trunc('day',loc) at time zone 'America/Sao_Paulo'; day_end:= (date_trunc('day',loc)+interval '1 day') at time zone 'America/Sao_Paulo';
 select count(*) filter(where kind='connect'),count(*) filter(where kind in ('message','followup')) into invites,messages
 from public.li_actions where created_at>=day_start and created_at<day_end;
 for e in select en.*,l.full_name,l.company,l.stage as lead_stage from public.li_enrollments en join public.li_leads l on l.id=en.li_lead_id join public.li_cadences c on c.id=en.cadence_id
 where en.status='ativo' and en.next_action_at<=t and c.active and l.stage not in ('respondeu','oportunidade','descartado')
 and not exists(select 1 from public.li_actions a where a.enrollment_id=en.id and a.status in ('pendente','aprovada','executando'))
 order by en.next_action_at,en.id limit 500 for update of en
 loop
   select * into step from public.li_cadence_steps where cadence_id=e.cadence_id and position>=e.current_step order by position limit 1;
   if not found then update public.li_enrollments set status='concluido',next_action_at=null,finished_at=t where id=e.id; continue; end if;
   -- Do not message a prospect until their connection has been confirmed.
   if step.kind in ('message','followup') and e.lead_stage<>'conectado' then continue; end if;
   if step.kind='connect' and e.lead_stage in ('conexao_enviada','conectado') then
     select * into nxt from public.li_cadence_steps where cadence_id=e.cadence_id and position>step.position order by position limit 1;
     if found then update public.li_enrollments set current_step=nxt.position,next_action_at=t+pg_catalog.make_interval(days=>nxt.delay_days) where id=e.id;
     else update public.li_enrollments set status='concluido',next_action_at=null,finished_at=t where id=e.id; end if;
     continue;
   end if;
   if (step.kind='connect' and invites>=cfg.daily_invites_limit) or (step.kind in ('message','followup') and messages>=cfg.daily_messages_limit) then continue; end if;
   insert into public.li_actions(enrollment_id,li_lead_id,kind,body,status,scheduled_for) values(e.id,e.li_lead_id,step.kind,
    replace(replace(coalesce(step.template,''),'{{primeiro_nome}}',split_part(trim(e.full_name),' ',1)),'{{empresa}}',coalesce(e.company,'')),'pendente',t);
   select * into nxt from public.li_cadence_steps where cadence_id=e.cadence_id and position>step.position order by position limit 1;
   if found then update public.li_enrollments set current_step=nxt.position,next_action_at=t+pg_catalog.make_interval(days=>nxt.delay_days) where id=e.id;
   else update public.li_enrollments set status='concluido',next_action_at=null,finished_at=t where id=e.id; end if;
   generated:=generated+1;
   if step.kind='connect' then invites:=invites+1; elsif step.kind in ('message','followup') then messages:=messages+1; end if;
 end loop;
 return generated;
end $$;

create or replace function public.li_claim_next()
returns jsonb language plpgsql security invoker set search_path='' as $$
declare cfg public.li_settings%rowtype; a public.li_actions%rowtype; t timestamptz:=now(); loc timestamp; day_start timestamptz; day_end timestamptz; invites integer; messages integer; result jsonb;
begin
 if not app.has_role('admin','comercial') then raise exception 'Sem acesso'; end if;
 perform pg_catalog.pg_advisory_xact_lock(78134591);
 select * into strict cfg from public.li_settings where id=1;
 if not cfg.sending_enabled then return null; end if;
 loc:=t at time zone 'America/Sao_Paulo';
 if (cfg.weekdays_only and extract(isodow from loc)>5) or extract(hour from loc)<cfg.window_start_hour or extract(hour from loc)>=cfg.window_end_hour then return null; end if;
 if exists(select 1 from public.li_actions where status='executando') then return null; end if;
 if exists(select 1 from public.li_actions where executed_at > t-pg_catalog.make_interval(secs=>greatest(0,cfg.min_delay_seconds))) then return null; end if;
 day_start:=date_trunc('day',loc) at time zone 'America/Sao_Paulo'; day_end:=(date_trunc('day',loc)+interval '1 day') at time zone 'America/Sao_Paulo';
 select count(*) filter(where kind='connect'),count(*) filter(where kind in ('message','followup')) into invites,messages from public.li_actions where executed_at>=day_start and executed_at<day_end;
 select x.* into a from public.li_actions x join public.li_leads l on l.id=x.li_lead_id left join public.li_enrollments en on en.id=x.enrollment_id left join public.li_cadences c on c.id=en.cadence_id
 where (x.status='aprovada' or (not cfg.require_approval and x.status='pendente')) and x.scheduled_for<=t
 and l.stage not in ('respondeu','oportunidade','descartado')
 and (x.kind<>'connect' or l.stage='novo')
 and (x.kind not in ('message','followup') or l.stage='conectado')
 and (x.enrollment_id is null or (en.status in ('ativo','concluido') and c.active))
 and (x.kind<>'connect' or invites<cfg.daily_invites_limit) and (x.kind not in ('message','followup') or messages<cfg.daily_messages_limit)
 order by x.scheduled_for,x.id limit 1 for update of x;
 if not found then return null; end if;
 -- Without mandatory approval, the system may approve at claim time (no human approver).
 if a.status='pendente' then update public.li_actions set status='aprovada',approved_at=t where id=a.id; end if;
 update public.li_actions set status='executando',executed_at=t where id=a.id returning * into a;
 select pg_catalog.to_jsonb(a)||pg_catalog.jsonb_build_object('linkedin_url',l.linkedin_url,'full_name',l.full_name) into result from public.li_leads l where l.id=a.li_lead_id;
 return result;
end $$;

create or replace function public.li_record_result(p_action uuid,p_success boolean,p_error text default null)
returns void language plpgsql security invoker set search_path='' as $$
declare a public.li_actions%rowtype; event_type text;
begin
 if not app.has_role('admin','comercial') then raise exception 'Sem acesso'; end if;
 perform pg_catalog.pg_advisory_xact_lock(78134591);
 select * into strict a from public.li_actions where id=p_action for update;
 if a.status in ('enviada','erro') then return; end if;
 if p_success is null then raise exception 'Resultado inválido'; end if;
 if a.status<>'executando' then raise exception 'Ação não reservada'; end if;
 update public.li_actions set status=case when p_success then 'enviada' else 'erro' end,error=case when p_success then null else left(coalesce(p_error,'Falha sem detalhes'),2000) end,executed_at=coalesce(executed_at,now()) where id=a.id;
 event_type:=case when not p_success then 'erro' when a.kind='connect' then 'convite_enviado' when a.kind in ('message','followup') then 'mensagem_enviada' else 'oportunidade' end;
 insert into public.li_events(li_lead_id,type,payload) values(a.li_lead_id,event_type,pg_catalog.jsonb_build_object('action_id',a.id,'kind',a.kind,'success',p_success,'audit_only',p_success and a.kind='visit','error',case when not p_success then left(p_error,2000) end));
 if p_success and a.kind='connect' then update public.li_leads set stage='conexao_enviada' where id=a.li_lead_id and stage='novo'; end if;
end $$;

create or replace function public.li_step_change(p_cadence uuid,p_step uuid,p_operation text,p_kind text,p_delay integer,p_template text)
returns void language plpgsql security invoker set search_path='' as $$
declare s public.li_cadence_steps%rowtype; other public.li_cadence_steps%rowtype; last_pos integer;
begin
 if not app.has_role('admin','comercial') then raise exception 'Sem acesso'; end if;
 perform pg_catalog.pg_advisory_xact_lock(78134591);
 if exists(select 1 from public.li_enrollments where cadence_id=p_cadence and status in ('ativo','pausado')) then raise exception 'Cadência com inscrições em andamento: finalize-as antes de editar os passos'; end if;
 if p_operation in ('add','edit') and (p_kind not in ('visit','connect','message','followup') or p_delay is null or p_delay<0 or p_delay>3650) then raise exception 'Passo inválido'; end if;
 if p_operation='add' then
  select coalesce(max(position),0)+1 into last_pos from public.li_cadence_steps where cadence_id=p_cadence;
  insert into public.li_cadence_steps(cadence_id,position,kind,delay_days,template) values(p_cadence,last_pos,p_kind,p_delay,p_template); return;
 end if;
 select * into strict s from public.li_cadence_steps where id=p_step and cadence_id=p_cadence;
 if p_operation='edit' then update public.li_cadence_steps set kind=p_kind,delay_days=p_delay,template=p_template where id=s.id;
 elsif p_operation='delete' then delete from public.li_cadence_steps where id=s.id;
 elsif p_operation in ('up','down') then
  select * into other from public.li_cadence_steps where cadence_id=p_cadence and ((p_operation='up' and position<s.position) or (p_operation='down' and position>s.position)) order by abs(position-s.position) limit 1;
  if not found then return; end if;
  select max(position)+1 into last_pos from public.li_cadence_steps where cadence_id=p_cadence;
  update public.li_cadence_steps set position=last_pos where id=s.id;
  update public.li_cadence_steps set position=s.position where id=other.id;
  update public.li_cadence_steps set position=other.position where id=s.id;
 else raise exception 'Operação inválida'; end if;
end $$;
revoke execute on function public.li_change_stage(uuid,text), public.li_enroll(uuid,uuid), public.li_generate_actions(),public.li_claim_next(),public.li_record_result(uuid,boolean,text),public.li_step_change(uuid,uuid,text,text,integer,text) from public,anon;
grant execute on function public.li_change_stage(uuid,text), public.li_enroll(uuid,uuid), public.li_generate_actions(),public.li_claim_next(),public.li_record_result(uuid,boolean,text),public.li_step_change(uuid,uuid,text,text,integer,text) to authenticated;
grant execute on function public.li_generate_actions() to service_role;
commit;
