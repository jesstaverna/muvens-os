#!/usr/bin/env bash
# Valida migrações + regras de negócio/RLS em um PostgreSQL local descartável (sem Supabase).
# Uso: supabase/tests/run_local.sh   (requer PostgreSQL 16 instalado e permissão para iniciar o cluster)
set -euo pipefail
cd "$(dirname "$0")/.."
psql() { if [ -z "${CI_PG:-}" ] && [ "$(id -u)" = 0 ]; then runuser -u postgres -- env PGDATABASE="${PGDATABASE:-postgres}" psql "$@"; else command psql "$@"; fi; }
if [ -z "${CI_PG:-}" ]; then (pg_lsclusters | grep -q online) || pg_ctlcluster 16 main start; sleep 2; fi
psql -qAt -c "drop database if exists muvens_test with (force)" -c "create database muvens_test" postgres >/dev/null
export PGDATABASE=muvens_test
psql -q -v ON_ERROR_STOP=1 < tests/local_stub.sql
for f in migrations/*.sql; do echo ">> $f"; psql -q -v ON_ERROR_STOP=1 < "$f"; done
psql -q -o /dev/null -v ON_ERROR_STOP=1 < tests/rules.test.sql
psql -q -o /dev/null -v ON_ERROR_STOP=1 < tests/contracts.test.sql
psql -q -o /dev/null -v ON_ERROR_STOP=1 < tests/projects.test.sql
psql -q -o /dev/null -v ON_ERROR_STOP=1 < tests/task_tags.test.sql
psql -q -o /dev/null -v ON_ERROR_STOP=1 < tests/brand.test.sql
psql -q -o /dev/null -v ON_ERROR_STOP=1 < tests/portal.test.sql
psql -q -o /dev/null -v ON_ERROR_STOP=1 < tests/prospecting.test.sql
psql -q -o /dev/null -v ON_ERROR_STOP=1 < tests/google_ads.test.sql
# Validate actual release SQL against the base schema and the minimal marketing fixture.
psql -q -v ON_ERROR_STOP=1 < tests/marketing_prerequisites.sql
psql -q -v ON_ERROR_STOP=1 < migrations/20261205000001_monthly_editorial_task.sql
psql -q -o /dev/null -v ON_ERROR_STOP=1 < tests/monthly_editorial.test.sql
for f in editorial_publish_queue editorial_publish_state editorial_publish_arming editorial_publish_formats instagram_inbound instagram_automation_drafts instagram_automation_history instagram_response_review instagram_response_execution instagram_migration_drafts; do
  echo ">> manual/$f.sql"; psql -q -v ON_ERROR_STOP=1 < "manual/$f.sql"
done
psql -q -o /dev/null -v ON_ERROR_STOP=1 < tests/marketing_release.test.sql
echo "OK — todos os testes SQL passaram"
