begin;
do $test$
begin
 if has_table_privilege('authenticated','public.instagram_migration_drafts','SELECT') or has_table_privilege('anon','public.instagram_migration_drafts','INSERT') or has_table_privilege('authenticated','public.instagram_inbound_events','SELECT') or has_table_privilege('anon','public.instagram_response_queue','INSERT') or has_table_privilege('authenticated','public.instagram_automation_flows','UPDATE') then
  raise exception 'Private marketing tables exposed';
 end if;
 if has_function_privilege('authenticated','public.claim_instagram_response(text,uuid)','EXECUTE') or has_function_privilege('anon','public.claim_editorial_publication(uuid,text,text)','EXECUTE') then
  raise exception 'Execution RPC exposed';
 end if;
 if not has_function_privilege('service_role','public.claim_instagram_response(text,uuid)','EXECUTE') then
  raise exception 'Service execution RPC unavailable';
 end if;
 if not exists(select 1 from pg_trigger where tgname='editorial_media_paths_compat' and not tgisinternal) then
  raise exception 'Legacy queue compatibility trigger missing';
 end if;
end
$test$;
rollback;
