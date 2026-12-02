-- The short code is a bearer capability derived from the first random UUID of the existing report token.
-- This endpoint intentionally supports anonymous access, exactly like the existing report endpoint.
-- It never returns the full token or grants access to the prospects table.
create or replace function public.public_short_prospect_report(p_prefix text, p_preview boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tokens text[];
  v_report jsonb;
begin
  if p_prefix is null or p_prefix !~ '^[a-f0-9]{32}$' then return null; end if;
  select pg_catalog.array_agg(t.report_token) into v_tokens
  from (select p.report_token from public.prospects p
        where pg_catalog.left(p.report_token, 32) = p_prefix limit 2) t;
  if coalesce(pg_catalog.array_length(v_tokens,1),0) <> 1 then return null; end if;
  v_report := public.public_prospect_report(v_tokens[1]);
  if v_report is null then return null; end if;
  if not coalesce(p_preview,false) then
    perform public.record_report_view(v_tokens[1]);
  end if;
  return v_report;
end;
$$;
revoke all on function public.public_short_prospect_report(text,boolean) from public;
grant execute on function public.public_short_prospect_report(text,boolean) to anon, authenticated;
