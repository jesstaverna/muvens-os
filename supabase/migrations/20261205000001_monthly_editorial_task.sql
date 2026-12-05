-- One internal production task per editorial plan and calendar month.
-- Existing individual editorial links and briefing records remain untouched.
do $monthly$
begin
  if to_regclass('public.marketing_plans') is null then return; end if;
  alter table public.tasks add column if not exists editorial_plan_id uuid references public.marketing_plans(id);
  alter table public.tasks add column if not exists editorial_month date;
  create unique index if not exists tasks_editorial_month_unique
    on public.tasks(editorial_plan_id,editorial_month)
    where editorial_plan_id is not null and editorial_month is not null;

  execute $fn$
  create or replace function public.create_monthly_editorial_task(
    p_month date,p_project_id uuid,p_assignee_id uuid default null
  ) returns uuid language plpgsql security invoker set search_path=public,pg_temp as $body$
  declare
    v_plan uuid := 'faa64499-52e2-44fd-9688-83a06a34b23a';
    v_id uuid;
  begin
    if auth.uid() is null or not exists(select 1 from public.profiles where id=auth.uid() and active and role='admin') then
      raise exception 'Acesso restrito à administração' using errcode='42501';
    end if;
    if p_month is null or extract(day from p_month)<>1 or extract(year from p_month) not between 1900 and 2100 then
      raise exception 'Mês inválido' using errcode='23514';
    end if;
    if not exists(select 1 from public.marketing_plans where id=v_plan and scope='interno' and client_id is null)
      or not exists(select 1 from public.projects where id=p_project_id and client_id='7f12f038-a259-4287-b549-5e5e8c7f6ee9' and status not in ('cancelado','concluido')) then
      raise exception 'Selecione um projeto ativo da Muvens' using errcode='23514';
    end if;
    if p_assignee_id is not null and not exists(select 1 from public.profiles where id=p_assignee_id and active and role in ('admin','comercial','designer','trafego')) then
      raise exception 'Responsável inválido' using errcode='23514';
    end if;
    insert into public.tasks(project_id,title,briefing,priority,area,assignee_id,internal,created_by,editorial_plan_id,editorial_month)
    values(p_project_id,'Marketing e conteúdos — '||to_char(p_month,'MM/YYYY'),
      'Estratégia do mês: objetivos, público, canais e quantidades previstas (posts, reels, e-mails, blogposts). Anexe o PC em DOC e os materiais de apoio em Arquivos; registre os links de AF como Entrega. Os conteúdos editoriais existentes aparecem abaixo.',
      'media','social_media',p_assignee_id,true,auth.uid(),v_plan,p_month)
    on conflict (editorial_plan_id,editorial_month) where editorial_plan_id is not null and editorial_month is not null
      do nothing returning id into v_id;
    if v_id is null then
      select id into v_id from public.tasks where editorial_plan_id=v_plan and editorial_month=p_month;
    end if;
    return v_id;
  end;
  $body$;
  $fn$;
  revoke all on function public.create_monthly_editorial_task(date,uuid,uuid) from public,anon;
  grant execute on function public.create_monthly_editorial_task(date,uuid,uuid) to authenticated;
end;
$monthly$;
