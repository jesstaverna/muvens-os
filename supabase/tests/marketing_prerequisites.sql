-- Disposable CI fixture for the marketing tables provisioned manually in production.
-- The release SQL references these columns; this fixture is not a production migration.
create table if not exists public.marketing_plans(id uuid primary key, client_id uuid, scope text not null);
create table if not exists public.marketing_activities(id uuid primary key,plan_id uuid not null references public.marketing_plans(id),kind text not null,channel text not null,status text not null,format text);
