-- MUVENS OS — etiquetas reutilizáveis por módulo.
-- Primeira utilização: Tarefas. Os escopos CRM/Prospecção/Conteúdos já ficam
-- reservados, sem alterar registros ou compartilhar etiquetas entre módulos.
create table if not exists public.workspace_tags (
  id uuid primary key default gen_random_uuid(),
  module text not null check (module in ('tarefas','crm','prospeccao','conteudos')),
  name text not null check (char_length(btrim(name)) between 2 and 32),
  color text not null default '#B6A2F6'
    check (color in ('#B6A2F6','#C8E62B','#4AA3FF','#FFBE5C','#FF6E91','#8ED8BB','#D7D7D7')),
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create unique index if not exists workspace_tags_module_normalized_name_idx
  on public.workspace_tags (module,lower(btrim(name)));
create index if not exists workspace_tags_module_idx on public.workspace_tags(module);
alter table public.workspace_tags enable row level security;
revoke all on public.workspace_tags from anon;
grant select,insert,delete on public.workspace_tags to authenticated;
-- Não permite alteração de módulo ou de autoria pela Data API.
grant update(name,color) on public.workspace_tags to authenticated;
grant all on public.workspace_tags to service_role;
drop policy if exists workspace_tags_read on public.workspace_tags;
drop policy if exists workspace_tags_write on public.workspace_tags;
drop policy if exists workspace_tags_create on public.workspace_tags;
drop policy if exists workspace_tags_update on public.workspace_tags;
drop policy if exists workspace_tags_delete on public.workspace_tags;
create policy workspace_tags_read on public.workspace_tags for select to authenticated
  using (
    (module in ('tarefas','conteudos') and app.has_role('admin','comercial','designer','trafego'))
    or (module in ('crm','prospeccao') and app.has_role('admin','comercial'))
  );
create policy workspace_tags_create on public.workspace_tags for insert to authenticated
  with check (
    created_by=auth.uid() and
    ((module in ('tarefas','conteudos') and app.has_role('admin','comercial','designer','trafego'))
    or (module in ('crm','prospeccao') and app.has_role('admin','comercial')))
  );
create policy workspace_tags_update on public.workspace_tags for update to authenticated
  using (
    (created_by=auth.uid() or app.has_role('admin')) and
    ((module in ('tarefas','conteudos') and app.has_role('admin','comercial','designer','trafego'))
    or (module in ('crm','prospeccao') and app.has_role('admin','comercial')))
  )
  with check (
    (created_by=auth.uid() or app.has_role('admin')) and
    ((module in ('tarefas','conteudos') and app.has_role('admin','comercial','designer','trafego'))
    or (module in ('crm','prospeccao') and app.has_role('admin','comercial')))
  );
-- Exclusão global de tags pode afetar muitas tarefas: restrita a admin.
create policy workspace_tags_delete on public.workspace_tags for delete to authenticated
  using (app.has_role('admin'));

create table if not exists public.task_tag_assignments (
  task_id uuid not null references public.tasks(id) on delete cascade,
  tag_id uuid not null references public.workspace_tags(id) on delete cascade,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  primary key (task_id,tag_id)
);
create index if not exists task_tag_assignments_tag_idx on public.task_tag_assignments(tag_id);
alter table public.task_tag_assignments enable row level security;
revoke all on public.task_tag_assignments from anon;
grant select,insert,delete on public.task_tag_assignments to authenticated;
grant all on public.task_tag_assignments to service_role;
drop policy if exists task_tag_assignments_read on public.task_tag_assignments;
drop policy if exists task_tag_assignments_insert on public.task_tag_assignments;
drop policy if exists task_tag_assignments_delete on public.task_tag_assignments;
create policy task_tag_assignments_read on public.task_tag_assignments for select to authenticated
  using (app.is_staff() and exists (
    select 1 from public.workspace_tags wt where wt.id=tag_id and wt.module='tarefas'
  ));
create policy task_tag_assignments_insert on public.task_tag_assignments for insert to authenticated
  with check (app.has_role('admin','comercial','designer','trafego') and exists (
    select 1 from public.workspace_tags wt where wt.id=tag_id and wt.module='tarefas'
  ));
create policy task_tag_assignments_delete on public.task_tag_assignments for delete to authenticated
  using (app.has_role('admin','comercial','designer','trafego') and exists (
    select 1 from public.workspace_tags wt where wt.id=tag_id and wt.module='tarefas'
  ));
