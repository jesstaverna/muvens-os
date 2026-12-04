alter table public.prospect_qualifications alter column updated_by drop not null;
comment on column public.prospect_qualifications.updated_by is 'Authenticated reviewer; NULL for service-role automated evidence updates. Existing RLS requires auth.uid() on user writes.';
