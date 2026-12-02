-- Extend existing role-protected manual qualification without changing technical scores.
alter table public.prospect_qualifications
  add column if not exists score_evidence jsonb not null default '{}'::jsonb;
alter table public.prospect_qualifications
  add constraint prospect_qualification_score_evidence_object check (jsonb_typeof(score_evidence) = 'object' and octet_length(score_evidence::text) <= 20000);
