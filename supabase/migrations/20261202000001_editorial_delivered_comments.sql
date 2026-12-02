-- MUVENS: etapa final de conteúdos e comentários de produção.
-- Migração aditiva: preserva publicações, agendamentos e integração Meta Ads.
-- O teste local aplica migrações em uma base mínima sem tabelas opcionais de Marketing.
-- Em produção, onde as tabelas já existem, todas as alterações são executadas.
do $editorial_migration$
begin
  if to_regclass('public.marketing_activities') is not null
     and to_regclass('public.profiles') is not null then
    alter table public.marketing_activities
      drop constraint if exists marketing_activities_status_check;
    alter table public.marketing_activities
      add constraint marketing_activities_status_check
      check (status = any (array[
        'ideia','planejado','em_producao','em_revisao','aprovado',
        'ativo','pausado','concluido','entregue'
      ]::text[]));
    
    create table if not exists public.editorial_comments (
      id uuid primary key default gen_random_uuid(),
      activity_id uuid not null references public.marketing_activities(id) on delete cascade,
      author_id uuid not null references public.profiles(id),
      body text not null check (length(btrim(body)) between 1 and 4000),
      created_at timestamptz not null default now()
    );
    create index if not exists editorial_comments_activity_recent
      on public.editorial_comments(activity_id,created_at,id);
    alter table public.editorial_comments enable row level security;
    revoke all on public.editorial_comments from public, anon, authenticated;
    grant select,insert on public.editorial_comments to authenticated;
    grant all on public.editorial_comments to service_role;
    
    create policy "editorial_comments_select_admin" on public.editorial_comments
    for select to authenticated
    using (
      exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid()) and p.role = 'admin'
      )
      and exists (
        select 1 from public.marketing_activities a
        where a.id = activity_id
          and a.kind = 'conteudo'
          and a.plan_id = 'faa64499-52e2-44fd-9688-83a06a34b23a'::uuid
      )
    );
    
    create policy "editorial_comments_insert_admin" on public.editorial_comments
    for insert to authenticated
    with check (
      author_id = (select auth.uid())
      and exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid()) and p.role = 'admin'
      )
      and exists (
        select 1 from public.marketing_activities a
        where a.id = activity_id
          and a.kind = 'conteudo'
          and a.plan_id = 'faa64499-52e2-44fd-9688-83a06a34b23a'::uuid
      )
    );
    
  end if;
end;
$editorial_migration$;
