-- DRAFT: gerar migração com Supabase CLI, testar em ambiente isolado e aplicar antes do deploy.
-- Não executado em produção. Sem alteração dos status, categorias, áreas ou dados legados.
begin;
alter table public.tasks add column if not exists production_stage text
 check (production_stage is null or production_stage in ('analise','pc','design','web','trafego','outra_producao'));
-- Mantém auditoria de etapas internas independente do status de aprovação.
create or replace function app.task_production_stage_event() returns trigger
 language plpgsql security definer set search_path = '' as $$
begin
 if new.production_stage is distinct from old.production_stage and new.production_stage is not null then
  insert into public.task_events(task_id,kind,detail,actor_id)
  values (new.id,'producao',new.production_stage,auth.uid());
 end if;
 return null;
end;
$$;
revoke execute on function app.task_production_stage_event() from public,anon,authenticated;
drop trigger if exists trg_task_production_stage_event on public.tasks;
create trigger trg_task_production_stage_event after update of production_stage on public.tasks
 for each row execute function app.task_production_stage_event();
-- Permite somente atividades declaradas da interface, vinculadas ao usuário autenticado.
-- Eventos de status, atribuição, prazo e criação continuam exclusivos dos triggers existentes.
grant insert (task_id,kind,actor_id) on public.task_events to authenticated;
grant usage on sequence public.task_events_id_seq to authenticated;
drop policy if exists tevents_ui_activity on public.task_events;
create policy tevents_ui_activity on public.task_events for insert to authenticated
 with check (actor_id=auth.uid() and detail is null and
  ((kind='aberta' and app.is_staff()) or
   (kind in ('cronometro_iniciado','cronometro_pausado') and app.has_role('admin','comercial','designer','trafego')))
  and exists (select 1 from public.tasks t where t.id=task_id));
commit;
