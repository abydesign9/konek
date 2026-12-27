# Isolated review and rollback

No production rollout is authorised. The code is on feature/business-operations-v7. Keep real payments and vending off.

1. Check out the reviewed commit in an isolated environment. Install the locked dependencies with npm ci. Use a disposable database with no production network path. Configure DATABASE_URL, SESSION_SECRET, PII_MASTER_KEY and, for staff tests, ADMIN_SECRET. Never reuse production keys.
2. Inspect schema_migrations. Apply missing files in order using npm run db:migrate on the verified test target. The runner applies all pending files. Verify 0089 and 0090 and compare schema, grants, RLS and application access. If a manually applied file lacks its record, stop and reconcile the schema before running the migration. Do not replay existing DDL.
3. Set BUSINESS_BOOKS=true only in the review environment. Keep ENABLE_MOCKS=false, KONEK_PROVIDER_DISABLED=true and KONEK_PROGRAMME_REVOKED=true. Run npm run check and npm run build, then start on loopback. Use the synthetic tests described in 12. Verify that disabling BUSINESS_BOOKS hides the option and denies the endpoints.
4. Require a separate decision for release after external reviews, backup verification and a restore drill. No live provider configuration is needed to inspect books.

For rollback disable BUSINESS_BOOKS and restart. Redeploy the previous approved application for broader onboarding rollback. Leave additive tables and columns intact. Keep the PII key available. Reconcile created documents, archived contacts and manual payments before re-enabling. Export and preserve audit evidence. Use a reviewed forward migration for any database repair. No destructive down migration is supplied.
