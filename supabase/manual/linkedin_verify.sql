-- Optional integration test against the installed RPCs. All test rows and
-- temporary settings roll back. Run as database administrator.
begin;
select set_config('request.jwt.claim.sub',(select id::text from public.profiles where role='admin' and active limit 1),true);
set local role authenticated;
do $$
declare l uuid; c uuid; en uuid; a uuid; n integer; result jsonb; suffix text:=gen_random_uuid()::text;
begin
 if not app.has_role('admin') then raise exception 'Admin de teste indisponível'; end if;
 -- No external request is ever made; settings restored by rollback.
 update public.li_settings set daily_invites_limit=1,daily_messages_limit=1,window_start_hour=0,window_end_hour=24,weekdays_only=false,min_delay_seconds=0,max_delay_seconds=0,require_approval=true,sending_enabled=false where id=1;
 insert into public.li_leads(full_name,company,linkedin_url) values('Teste Verificação','Empresa Teste','https://www.linkedin.com/in/teste-'||suffix) returning id into l;
 insert into public.li_cadences(name) values('TESTE RPC '||suffix) returning id into c;
 perform public.li_step_change(c,null,'add','connect',0,'Olá {{primeiro_nome}}, da {{empresa}}');
 perform public.li_step_change(c,null,'add','message',0,'Olá novamente');
 en:=public.li_enroll(l,c);
 n:=public.li_generate_actions();
 select id into strict a from public.li_actions where enrollment_id=en and kind='connect';
 if not exists(select 1 from public.li_actions where id=a and status='pendente' and body='Olá Teste, da Empresa Teste') then raise exception 'Template/status incorreto'; end if;
 if not exists(select 1 from public.li_enrollments where id=en and current_step=2 and status='ativo') then raise exception 'Passo não avançou'; end if;
 perform public.li_generate_actions();
 if (select count(*) from public.li_actions where enrollment_id=en)<>1 then raise exception 'Ação duplicada'; end if;
 if public.li_claim_next() is not null then raise exception 'Execução desabilitada não respeitada'; end if;
 update public.li_settings set sending_enabled=true where id=1;
 if public.li_claim_next() is not null then raise exception 'Ação não aprovada reservada'; end if;
 update public.li_actions set status='aprovada',approved_by=auth.uid(),approved_at=now() where id=a;
 result:=public.li_claim_next();
 if result->>'id' is distinct from a::text or result->>'status' is distinct from 'executando' then raise exception 'Reserva incorreta'; end if;
 if public.li_claim_next() is not null then raise exception 'Reserva duplicada'; end if;
 perform public.li_record_result(a,true,null);
 if not exists(select 1 from public.li_events where li_lead_id=l and type='convite_enviado') then raise exception 'Evento ausente'; end if;
 perform public.li_generate_actions();
 if exists(select 1 from public.li_actions where enrollment_id=en and kind='message') then raise exception 'Mensagem gerada antes do aceite'; end if;
 perform public.li_change_stage(l,'conectado');
 perform public.li_generate_actions();
 if not exists(select 1 from public.li_actions where enrollment_id=en and kind='message' and status='pendente') then raise exception 'Segundo passo não gerado'; end if;
 -- Even an existing approved message must not be claimable when the connection is not confirmed.
 update public.li_actions set status='aprovada',approved_by=auth.uid(),approved_at=now() where enrollment_id=en and kind='message';
 perform public.li_change_stage(l,'conexao_enviada');
 if public.li_claim_next() is not null then raise exception 'Mensagem reservada antes do aceite'; end if;
 perform public.li_change_stage(l,'respondeu');
 if not exists(select 1 from public.li_enrollments where id=en and status='respondeu') or exists(select 1 from public.li_actions where li_lead_id=l and status in ('pendente','aprovada')) then raise exception 'Resposta não interrompeu fila'; end if;
 raise notice 'LinkedIn RPC checks passed';
end $$;
rollback;
