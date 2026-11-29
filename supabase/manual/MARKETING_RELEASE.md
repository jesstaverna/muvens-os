# Marketing release — manual migrations
Apply only in order after CI confirms the SQL and the deployment window is approved.
The existing production queue already has editorial_publish_queue.sql and editorial_publish_state.sql. Verify this before applying; do not rerun non-idempotent migrations.
1. editorial_publish_arming.sql
2. editorial_publish_formats.sql
3. instagram_inbound.sql
4. instagram_automation_drafts.sql
5. instagram_automation_history.sql
6. instagram_response_review.sql
7. instagram_response_execution.sql
8. instagram_migration_drafts.sql

Keep INSTAGRAM_PUBLISH_ENABLED, INSTAGRAM_MANUAL_PUBLISH_ENABLED, INSTAGRAM_AUTOMATIC_PUBLISH_ENABLED, INSTAGRAM_WEBHOOK_INGEST_ENABLED and INSTAGRAM_REPLY_ENABLED unset/false. Do not enable subscriptions or cron. Keep ManyChat active.
Meta Ads: separate META_ADS_MUVENS_ACCOUNT_ID and META_ADS_MUVENS_ACCESS_TOKEN; corresponding GURIA variables only if separately authorized. Read-only token with ads_read. No token in source or logs.
After deployment, verify authenticated routes, read-only account identity, missing-data state, brand isolation, draft import, dry runs, queue preparation and compatibility. No real post or message without separate authorization.
Known limitations: no active response executor, no automatic publication cadence, preservation-only v2 import of original follow-ups, delays, CTAs, buttons, media references and source graphs; no follow-up executor or live migration, no ingestion retention task, no live Meta Ads validation. Do not describe this release as a complete ManyChat replacement.
