\set ON_ERROR_STOP on
begin;
insert into public.marketing_plans(id,scope,client_id) values('faa64499-52e2-44fd-9688-83a06a34b23a','interno',null);
insert into public.clients(id,name) values ('7f12f038-a259-4287-b549-5e5e8c7f6ee9','MUVENS');
insert into public.projects(id,client_id,name,status) values ('f0010000-0000-4000-a000-000000000001','7f12f038-a259-4287-b549-5e5e8c7f6ee9','Marketing interno','em_andamento');
grant select on public.marketing_plans to authenticated;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
do $test$ declare a uuid; b uuid; begin
  a:=public.create_monthly_editorial_task('2026-12-01','f0010000-0000-4000-a000-000000000001',null);
  b:=public.create_monthly_editorial_task('2026-12-01','f0010000-0000-4000-a000-000000000001',null);
  assert a is not null and a=b, 'A criação repetida deve abrir a mesma tarefa';
  assert (select count(*) from public.tasks where editorial_plan_id='faa64499-52e2-44fd-9688-83a06a34b23a' and editorial_month='2026-12-01')=1;
  assert (select internal from public.tasks where id=a), 'A tarefa fica interna por padrão';
end $test$;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a4';
do $test$ begin
  perform public.create_monthly_editorial_task('2027-01-01','f0010000-0000-4000-a000-000000000001',null);
  raise exception 'A criação deve ser restrita ao administrador';
exception when insufficient_privilege then null;
end $test$;
rollback;
