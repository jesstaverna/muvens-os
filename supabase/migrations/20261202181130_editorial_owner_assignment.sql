-- Responsável editorial opcional: separado do assignee_id da tarefa de produção.
-- Campo aditivo e sem efeito sobre automações, publicação ou histórico existente.
-- A CI usa um esquema mínimo, por isso criamos apenas quando as tabelas já existem.
do $editorial_owner$
begin
  if to_regclass('public.marketing_activities') is not null
     and to_regclass('public.profiles') is not null then
    alter table public.marketing_activities
      add column if not exists editorial_owner_id uuid
      references public.profiles(id) on delete set null;

    create index if not exists marketing_activities_editorial_owner_idx
      on public.marketing_activities(editorial_owner_id)
      where editorial_owner_id is not null;

    comment on column public.marketing_activities.editorial_owner_id is
      'Responsável pelo conteúdo editorial; independente do responsável pela tarefa de produção';
  end if;
end;
$editorial_owner$;
