create table public.market_research_batches (
 id uuid primary key default gen_random_uuid(),
 niche text not null check (char_length(niche) between 1 and 100),
 region text not null check (char_length(region) between 2 and 100),
 start_month date not null,
 end_month date not null,
 observed_on date not null,
 keywords jsonb not null,
 fingerprint text not null unique check (fingerprint ~ '^[a-f0-9]{64}$'),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 constraint market_research_period check (extract(day from start_month)=1 and extract(day from end_month)=1 and start_month<=end_month and end_month<=observed_on),
 constraint market_research_keywords check (case when jsonb_typeof(keywords)='array' then jsonb_array_length(keywords) between 1 and 500 and octet_length(keywords::text)<=250000 else false end)
);
create index market_research_batches_period_idx on public.market_research_batches (observed_on desc,created_at desc);
alter table public.market_research_batches enable row level security;
revoke all on public.market_research_batches from anon,authenticated;
grant select,insert on public.market_research_batches to authenticated;
create policy market_research_read on public.market_research_batches for select to authenticated using (app.has_role('admin','comercial','trafego'));
create policy market_research_insert on public.market_research_batches for insert to authenticated with check (app.has_role('admin','comercial','trafego') and created_by=(select auth.uid()));
