# Isolated review and rollback

No production rollout is authorised. The original handoff was on feature/business-operations-v7. Current local work is on codex/konek-business, based on cb7b56a. Keep real payments and vending off.

1. Check out the reviewed commit in an isolated environment. Install the locked dependencies with npm ci. Use a disposable database with no production network path. Configure DATABASE_URL, SESSION_SECRET, PII_MASTER_KEY and, for staff tests, ADMIN_SECRET. Never reuse production keys.
2. Inspect schema_migrations. Apply missing files in order using npm run db:migrate on the verified test target. The runner applies all pending files. Verify 0089 and 0090 and compare schema, grants, RLS and application access. If a manually applied file lacks its record, stop and reconcile the schema before running the migration. Do not replay existing DDL.
3. Set BUSINESS_BOOKS=true only in the review environment. Keep ENABLE_MOCKS=false, KONEK_PROVIDER_DISABLED=true and KONEK_PROGRAMME_REVOKED=true. Run npm run check and npm run build, then start on loopback. Use the synthetic tests described in 12. Verify that disabling BUSINESS_BOOKS hides the option and denies the endpoints.
4. Require a separate decision for release after external reviews, backup verification and a restore drill. No live provider configuration is needed to inspect books.

For rollback disable BUSINESS_BOOKS and restart. Redeploy the previous approved application for broader onboarding rollback. Leave additive tables and columns intact. Keep the PII key available. Reconcile created documents, archived contacts and manual payments before re-enabling. Export and preserve audit evidence. Use a reviewed forward migration for any database repair. No destructive down migration is supplied.

## Continuation rollback

No remote release or operational change. For a separately approved rollout, verify a backup and apply 0091 before deploying the new writer. Avoid concurrent old and new editors. To revert, stop new edits, return to the recorded cb7b56a application snapshot and retain the additive columns and existing audit history. Previously superseded offers must stay withdrawn. Never restore or publish an invalidated private link. Keep external programmes disabled. A rollback exercise on a copy of a populated installation remains outstanding.

## Deployment order for 0092 and 0093

After verified backup and separate release approval, apply migrations in sequence through 0093 before using the new commands. Do not mix old and new writers. For a rollback, stop edits and generation, preserve the additive columns, then restore the prior application in read-only mode. An old client will not understand the balance link or non-monthly recurrence. Reconcile staged documents and schedule dates before allowing writes. Never regenerate historic cycles or erase documents as part of rollback.


## 27 December 2026 · Customer controls and assisted registration

Apply migrations through 0098 in a separate, backed-up test database first. Use the locked runtime and scripts/migrate.mjs. Re-run migrations and compare record snapshots. Enable BUSINESS_BOOKS=true and ASSISTED_REGISTRATION=true only in the approved test environment. Supply a test-only PII_MASTER_KEY and private KYC_DOCUMENT_STORAGE_DIR. Preserve live disable flags. Stop if the private directory or key cannot be verified. Turn off ASSISTED_REGISTRATION and BUSINESS_BOOKS to pause their routes. For full application rollback, redeploy the previous reviewed revision, preserve the new tables and encrypted files, and keep the corresponding key material. No destructive rollback.

## 27 December 2026 · 0099

The protected deployment uses the existing konekapp project. Require SSO with no exceptions, only the dedicated synthetic connection and keys, and no scheduled jobs or live provider credentials. Enable BUSINESS_BOOKS, ASSISTED_REGISTRATION and CAC_TEST_MODE only for the protected test build. Leave ENABLE_MOCKS false, KONEK_PROVIDER_DISABLED true and KONEK_PROGRAMME_REVOKED true. Do not promote this deployment to production. To pause the preview, withdraw test grants or redeploy the preceding protected version with the new flags off. Retain the additive migration and encryption material.

The public deployment still requires independent review evidence, incident clearance, original key compatibility and a verified private restore rehearsal. Its last observed schema was 0091. Compare applied filenames, rehearse 0092–0099 against the restored schema, review grants and constraints, verify the full original row set and ensure transaction controls are closed. The stored backup passed archive and table checks only. Never copy sample services or test grants to that environment.

### Git deployment routing

The first 0099 publication used a 321-character ignoreCommand. Both Git integrations rejected it before build because Vercel allows 256 characters. The revised rule is 202 characters. Prefix a commit subject with [preview-only] to hold its Git-triggered builds. Empty subjects fail closed. Normal main builds remain eligible only on konekapp and normal staging builds only on konek. All 30 local routing checks passed, including project-name fallback. A manual protected archive deployment overrides the Git ignore step in its upload only.


## 27 December 2026 · Billing through 0101

Apply through 0101 before using these writers. First verify a backup, rehearse on a restored isolated copy, compare migration history, and review table permissions. Use the existing `node scripts/migrate.mjs` runner only in a cleared environment with the correct isolated `DATABASE_URL`. Repeat to verify no changes. A restricted runtime needs read and insert access to the failure history, with no update or delete privileges. No new environment variables or provider approvals are needed for internal invoicing. Existing feature flags and denial controls remain in force.

To roll back, pause writes and preserve the database and audit history. If no new plans have been issued, restore the 4aab394 application with the additive schema retained. Older builds do not understand intermediate milestone links. If plans exist, keep affected workflows paused until a compatible reader is restored and reconcile each quotation, invoice, receipt and credit. Never delete child invoices or replay a converted quote. The remote test and original environments were not changed in this step. The independent release and incident checks above remain open.

## 27 December 2026 · Billing and development checkout through 0104

Before any shared change verify a backup and restore rehearsal, reconcile migration filenames, validate encryption compatibility, obtain independent review and incident clearance, and verify the target database, runtime role and flags. In an approved isolated target only, run `node scripts/migrate.mjs` through 0104 and repeat to confirm a no-op. Review RLS policies and least-privilege grants for the runtime, including the new relations and identity sequence. Test with the actual restricted role before enabling writers. Never grant public access. Do not place test grants in production.

Pause Books and CAC writes and disable test access before rollback. Retain all migrations, keys and history. If no new records exist, the local application baseline is `50810dd`. After replacements, refunds, attachments or multi-method events exist, keep the affected paths offline until a compatible build is ready. An older reader may count a failed or pending event as payment or misstate a refunded receipt. Prefer a forward fix. Never discard audit or financial records to fit old code.

## 28 December 2026 · Billing and sales orders through 0106

Local checkpoint before this pass is `39af97e`. In a cleared, backed-up environment, verify the restored copy and migration history, review restricted runtime permissions, pause writes and use the existing `node scripts/migrate.mjs` runner with the isolated database configured. Apply every pending migration in order through 0106, rerun, compare history, check existing record counts, review grants and exercise synthetic data before any shared rollout. No new environment variable is required. Never grant a hosted runtime the lab role.

To back out, pause Books and the schedule tick, preserve the new records and audit history, and revoke shared links where needed. The previous application is suitable only if no new-format records are in use. Otherwise retain a compatible reader and forward-fix or restore the verified backup in isolation and reconcile subsequent writes first. Do not remove live columns or delete payments, corrections or fulfilment. Release review, incident clearance and key compatibility remain separate requirements.

## 28 December 2026 · Operations and payroll through 0108

The pre-change application is 312c99f. For a cleared isolated database only, verify the backup and restoration, compare the migration ledger, then use `node scripts/migrate.mjs` through 0108 and replay for a no-op. Check identity, socket restriction, roles, RLS, triggers, invoice conversion, historical receipts, existing schedules and key compatibility. Stop writes before rollback. Preserve all new rows and audit history. An old application is unsafe after new stock, credit, matched bills, payroll or claim activity. Use a compatible forward fix or reconcile newer events against a verified restore in isolation before switching. Do not drop tables or replay payments.
