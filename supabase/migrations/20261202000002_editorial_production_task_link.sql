-- Ligação segura e opcional: um conteúdo editorial pode ter uma tarefa de produção.
-- Nenhum vínculo legado é criado automaticamente.
-- Na CI o banco mínimo pode não possuir as tabelas do módulo Marketing.
do $editorial_link$
begin
  if to_regclass('public.marketing_activities') is not null
     and to_regclass('public.tasks') is not null
     and to_regclass('public.projects') is not null
     and to_regclass('public.profiles') is not null then
    alter table public.marketing_activities
      add column if not exists task_id uuid references public.tasks(id) on delete set null;

    create unique index if not exists marketing_activities_task_one_to_one
      on public.marketing_activities(task_id) where task_id is not null;

    -- Usar SECURITY INVOKER: requer permissões/RLS do usuário, sem bypass de RLS.
    execute $fn$
      create or replace function public.create_editorial_production_task(
        p_activity_id uuid,
        p_project_id uuid,
        p_due_on date default null,
        p_assignee_id uuid default null
      )
      returns uuid
      language plpgsql
      security invoker
      set search_path = public, pg_temp
      as $body$
      declare
        v_title text;
        v_task_id uuid;
      begin
        if auth.uid() is null or not exists (
          select 1 from public.profiles p
          where p.id=auth.uid() and p.active=true and p.role='admin'
        ) then
          raise exception 'Ação restrita à administração' using errcode='42501';
        end if;

        select a.title into v_title
        from public.marketing_activities a
        where a.id=p_activity_id
          and a.plan_id='faa64499-52e2-44fd-9688-83a06a34b23a'::uuid
          and a.kind='conteudo'
          and a.task_id is null
        for update;
        if not found then
          raise exception 'Conteúdo não encontrado ou já vinculado' using errcode='23505';
        end if;

        if not exists (
          select 1 from public.projects p
          where p.id=p_project_id
            and p.client_id='7f12f038-a259-4287-b549-5e5e8c7f6ee9'::uuid
            and p.status not in ('cancelado','concluido')
        ) then
          raise exception 'Escolha um projeto ativo da MUVENS' using errcode='23514';
        end if;

        if p_assignee_id is not null and not exists (
          select 1 from public.profiles p
          where p.id=p_assignee_id and p.active=true and p.role in ('admin','comercial','designer','trafego')
        ) then
          raise exception 'Responsável inválido' using errcode='23514';
        end if;

        insert into public.tasks(
          project_id,title,briefing,priority,area,category,due_on,
          assignee_id,internal,created_by
        ) values (
          p_project_id,v_title,
          'Esta tarefa está vinculada a um conteúdo editorial. Consulte o briefing e as referências atualizadas na Central de Marketing.',
          'media','social_media','social_media',p_due_on,
          p_assignee_id,true,auth.uid()
        ) returning id into v_task_id;

        update public.marketing_activities
          set task_id=v_task_id
          where id=p_activity_id;
        if not found then
          raise exception 'Não foi possível vincular o conteúdo' using errcode='P0001';
        end if;
        return v_task_id;
      end;
      $body$;
    $fn$;

    revoke all on function public.create_editorial_production_task(uuid,uuid,date,uuid)
      from public,anon;
    grant execute on function public.create_editorial_production_task(uuid,uuid,date,uuid)
      to authenticated;
  end if;
end;
$editorial_link$;
