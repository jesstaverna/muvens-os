\set ON_ERROR_STOP on
-- Tarefas de projetos.test.sql existem; nenhuma produção é afetada.
create or replace function pg_temp.expect_failure(sql text, code text)
returns void language plpgsql as $$
begin
  execute sql;
  raise exception 'ERA ESPERADA UMA FALHA: %',sql;
exception when others then
  if sqlerrm like 'ERA ESPERADA UMA FALHA%' then raise; end if;
  if sqlstate <> code then
    raise exception 'Erro inesperado % (esperado %): %',sqlstate,code,sqlerrm;
  end if;
end $$;

-- Designer ativo: cria e atribui tags às tarefas.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a4';
insert into public.workspace_tags(id,module,name,color) values
  ('baaaaaaa-1111-4111-8111-111111111111','tarefas','Revisão','#B6A2F6');
insert into public.task_tag_assignments(task_id,tag_id) values
  ('55555555-5555-5555-5555-555555555551','baaaaaaa-1111-4111-8111-111111111111');
do $$begin
  assert (select count(*) from public.task_tag_assignments
    where task_id='55555555-5555-5555-5555-555555555551')=1,
    'tag atribuída à tarefa';
end $$;
select pg_temp.expect_failure(
  $$insert into public.workspace_tags(module,name,color) values ('tarefas','revisão','#4AA3FF')$$,
  '23505'
);
select pg_temp.expect_failure(
  $$insert into public.workspace_tags(module,name,color) values ('tarefas','Teste','red')$$,
  '23514'
);
select pg_temp.expect_failure(
  $$insert into public.workspace_tags(module,name,color,created_by) values
    ('tarefas','Autoria indevida','#4AA3FF','00000000-0000-0000-0000-0000000000a1')$$,
  '42501'
);
select pg_temp.expect_failure(
  $$update public.workspace_tags set module='crm'
    where id='baaaaaaa-1111-4111-8111-111111111111'$$,
  '42501'
);
reset role;

-- Financeiro não pode criar nem atribuir etiquetas do módulo Tarefas.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a3';
do $$begin
  assert (select count(*) from public.workspace_tags where module='tarefas')=0,
    'financeiro não lê etiquetas da equipe';
end $$;
select pg_temp.expect_failure(
  $$insert into public.workspace_tags(module,name,color) values ('tarefas','Restrita','#B6A2F6')$$,
  '42501'
);
reset role;

-- Etiqueta de CRM não pode ser atribuída por engano a uma tarefa.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
insert into public.workspace_tags(id,module,name,color)
values ('baaaaaaa-2222-4222-8222-222222222222','crm','Novo contato','#FFBE5C');
select pg_temp.expect_failure(
  $$insert into public.task_tag_assignments(task_id,tag_id) values
    ('55555555-5555-5555-5555-555555555551','baaaaaaa-2222-4222-8222-222222222222')$$,
  '42501'
);
reset role;

-- Nenhuma tabela de tags é aberta ao papel anônimo.
set role anon;
select pg_temp.expect_failure(
  $$select * from public.workspace_tags limit 1$$,'42501'
);
reset role;
