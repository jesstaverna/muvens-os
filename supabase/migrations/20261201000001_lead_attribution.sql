-- Add first-touch attribution without changing existing lead ownership or conversion links.
alter table public.leads
  add column if not exists form_origin text check (form_origin in ('sites','diagnostico','other')),
  add column if not exists acquisition_brand_id uuid references public.clients(id) on delete set null,
  add column if not exists utm_source text,
  add column if not exists utm_medium text,
  add column if not exists utm_campaign text,
  add column if not exists utm_content text,
  add column if not exists utm_term text,
  add column if not exists fbclid text,
  add column if not exists landing_page_url text,
  add column if not exists acquired_at timestamptz;
create index if not exists leads_form_origin_idx on public.leads(form_origin) where form_origin is not null;
create index if not exists leads_utm_content_idx on public.leads(utm_content) where utm_content is not null;
