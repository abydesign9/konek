# Customer management and assisted CAC registration

27 December 2026 · Development branch engineering report · codex/konek-business

## Decision

Keep this revision in isolated testing. There is no release or authorisation to take payment, submit filings or enable a banking programme. The two registration services ship paused. No real CAC filing, provider action, outbound communication, production database change or deployment was made. The implementation was pushed to codex/konek-business at 88ed0e8. GitHub main remained at cb7b56a at that check.

The original workspace switcher, business owner and team records, personal verification, staff authentication, KYB application, private document store, Books records, external payment receipts, permissions and notification inbox remain in use. Personal wallet and business financial controls remain separate from management access. No financing, lending, storefront, shopping cart or migration of funds was introduced.

## Customer and collection work

- B04 adds an active employee assignment and a duplicate link. The link archives the duplicate and rolls its documents into the primary profile and statement. It preserves original invoice ownership, avoids chained aliases and invalidates the duplicate's private links. It is a permanent UI action and should be used only for a verified match. The profile shows linked projects, receipt history, net credits, last confirmed payment, full cash payment duration and balances by currency.
- Owner and finance users can store encrypted tax identifiers and restricted attachments. Only the final four tax characters appear in their read model. Other roles receive neither the suffix nor the file index. Attachments accept UTF-8 text up to 32 KB or PDF, PNG and JPEG up to 2 MB. Tax data and file contents stay out of contact CSV, fingerprints and ordinary reads. The existing private document signature detector is reused. File scanning remains a release dependency.
- B06 adds numbered credit notes against issued, undisputed invoices. A reason is mandatory. Reversal adds another record, preserves the prior receipt and reopens the balance. The original invoice and cash ledger are unchanged. Cash receipt and credit races use the same locks. The pro-rata calculation is documented in 09.
- B07 adds expiring, replaceable private invoice links with limited item and payment data, outstanding balance and printable unreversed receipts. No customer email, address, private memo, commission or internal payment reference is returned. A payment is recorded through an authorised external record only. The guest cannot claim a successful payment.
- B08 supports the seven requested UTC offsets. Simulated in-app delivery needs an invoice recipient with a matching verified email, sign-in and consent. Rotation, archive, disabled reminders or expanded schedules invalidate consent. The job checks account state, restrictions, payment, credit, dispute and link state under the invoice lock. Replays cannot duplicate a delivered offset. Daily catch-up, external channels and a live provider are outside this pass.

## CAC addendum traceability

These are priority 0 registration changes. The original path offered a private preparation draft, external portal instructions and a registered-company application. No managed filing or registration-service catalogue existed. The common implementation uses migration 0097, src/lib/registration, the customer and staff registration routes and the shared Registration Centre components. See the manifest below for exact files. The statuses concern the described scope only.

|Section|Status|Implemented and verified scope|Remaining work or dependency|
|---|---|---|---|
|01 · Identity|IMPLEMENTED, EXTERNAL VERIFICATION PENDING|The two onboarding choices retain the original registered application. A verified individual can open an owner-only management workspace. It stores the trading name separately, permits Books and staff-directory work and blocks ordinary financial approval. Existing-company evidence uses a separate case. Both routes have integration coverage.|A real provider must establish the account name and entitlement. No receiving account is created.|
|02 · Assisted filing|PARTIALLY COMPLETE|Application, staff review, evidence and handover live in Konek. No CAC credentials are requested. Portal-first instructions were removed.|Qualified staff or partner and a real filing process must be confirmed.|
|03 · Customer centre|PARTIALLY COMPLETE|Service list, draft, application detail, timeline, current requirements, payment history, files, messaging, complaints and provider-review request. Offline browser checks cover rendering.|Signed-in browser coverage with the real test API remains.|
|04 · Services|IMPLEMENTED, EXTERNAL VERIFICATION PENDING|Business Name and LTD start inactive. Managers can create and version services, dates, requirements, estimated durations, partner labels and fees. The existing-company proof channel cannot be priced.|Actual terms and pricing need approval. Partner onboarding and accreditation are not automated.|
|05 · Forms|PARTIALLY COMPLETE|Configurable sections, field types, order, archive, disable, required fields, conditions against earlier answers, declarations, type checks, repeating people and share totals. First submission is retained. Changes cannot silently replace an existing submission.|Repeatable people are names or name-and-share pairs. Nested person fields and a general rule editor are not implemented.|
|06 · Documents|PARTIALLY COMPLETE|Private encrypted storage, application-scoped access, versioning, replacement, reasons, review, officer uploads, image preview, individual downloads and audited JSON package. Self-approval is blocked. Test covers rejection and resubmission.|2 MB per file, 80 files and 16 MB per package. Progress measures local file reading. PDF is download-only. Malware scanning, retention and durable storage review required.|
|07 · Pricing and payment|PARTIALLY COMPLETE|Frozen per-case quote, distinct costs, statutory charges, service revenue, passed costs, discounts, tax, effective dates and contribution. Synthetic finance reconciliation, pending, failed, confirmed, test receipt, refund request and refund recording. Duplicate settlement is constrained. Arithmetic and original-price retention tested.|No approved external payment or refund adapter. No real receipt, debit, transfer or ledger credit. The synthetic request and full refund race passed at the handler level. Browser and provider acceptance remain open.|
|08 · Tracking|PARTIALLY COMPLETE|Controlled transitions, separate payment and file states, timestamped actor events, corrections, reviewed evidence prerequisites, references and certificate release. Manager can disable specified stage transitions.|Transition order is constrained in code. An arbitrary state-machine editor and external confirmation are absent.|
|09 · Conversations|PARTIALLY COMPLETE|Application messages, supporting files, staff notes, templates, read markers and assignment. Internal note isolation and loss of case, file and messaging access after officer reassignment passed in authenticated handler tests.|Read state is shared across staff. No per-officer delivery acknowledgement. Conversation attachments are case-level.|
|10 · Complaints|PARTIALLY COMPLETE|Numbered complaints, categories, priority, assignment, status history, response target counts, resolution, reopening and free-text responses. Tested creation, resolution and reopening.|Manual escalation. Dedicated satisfaction scores, automatic escalation and per-ticket attachment links remain.|
|11 · Staff controls|PARTIALLY COMPLETE|Separate manager, processor, reviewer, support, finance, audit and super-admin grants, assignment, queue filters, CSV summaries, case events and service configuration. Server checks staff identity, conflict and role. Tests include finance, support, manager, reviewer and cross-owner denial.|No standalone partner accreditation registry or global CAC audit explorer. Complete role-by-role signed-in checks before release.|
|12 · Identity upgrade|BLOCKED BY EXTERNAL DEPENDENCY|A reviewed registration can record its name, number and date in the same workspace. Independently reviewed certificate and explicit customer consent precede a request for provider review. Original contacts and financial gates are tested.|Provider verification is queued locally only. No provider callback or business-account provisioning. The management flag cannot simply be promoted to verified.|
|13 · Completed documents|PARTIALLY COMPLETE|Approved files become customer-visible at Documents available or Completed. Earlier and cross-case access is denied. Certificate download tested.|Provide a controlled PDF viewer and review large package limits.|
|14 · Notifications|PARTIALLY COMPLETE|Case actions use the existing in-app infrastructure and record timeline events. Private notes do not notify customers.|External messaging disabled. Initial unassigned cases use the queue. Confirm the operating team's notification routing.|
|15 · Reporting|PARTIALLY COMPLETE|Filters, sorted case list, payment totals, service and officer breakdowns, conversion to completion, complaint backlog, mean times and permitted export.|No live acquisition or financial-account conversion metrics. Reports use the visible case population, not a statutory financial statement.|
|16 · Testing|PARTIALLY COMPLETE|Database scenarios, unit checks, build, disabled-handler checks and synthetic browser views are recorded in 12.|No live provider, actual filing or production access. Signed-in browser acceptance and security review remain.|

## Interfaces and operating controls

The authenticated owner sends POST requests to /api/business/registration. Staff send POST requests to /api/admin/registration. Both require BUSINESS_BOOKS and ASSISTED_REGISTRATION. List or read with an empty body or id. A current revision protects mutations. Customer actions include existingProof, start, save, submit, upload, message, complaint, ticket, cancel, refund and authorise. Staff actions include publish, assign, review, finishProof, message, note, upload, ticket, payment and advance. Download and package recheck rights. See 06 for Books commands.

The payment action is limited to simulation mode on the local socket-only konek_synthetic database owned for these tests by the konek_fixture role. Only authorised finance staff can record fixture events. Existing disabled programmes are unchanged. Staff actions do not communicate with CAC. An evidence record is an internal attestation, not a response from CAC. Customer-facing fixture amounts are examples only.

## Operational checks and rollback

1. Use an approved, disposable lab with no production network path or production secrets. Check out the reviewed working tree including untracked files. Preserve the original checkpoint and back up the test database and private document directory as a pair.
2. Use the locked dependencies. Supply private test values for DATABASE_URL, SESSION_SECRET, ADMIN_SECRET, PII_MASTER_KEY and KYC_DOCUMENT_STORAGE_DIR. Verify directory permissions, key recovery, staff identity linkage and the active workspace. Keep KONEK_PROVIDER_DISABLED=true, KONEK_PROGRAMME_REVOKED=true and ENABLE_MOCKS=false for the release-style build. Do not use a live provider credential.
3. Run node scripts/migrate.mjs against the approved test target, check migrations through 0098, run again and confirm no change. Compare customer, invoice, receipt, schedule and ledger snapshots. Do not run this migration chain on the original customer database as part of this handover.
4. Set BUSINESS_BOOKS=true and ASSISTED_REGISTRATION=true only for the authorised review. Keep both services paused until the operating team approves the requirements. Use the test commands and results in 12. Check the review paths /business, /business/books, /business/registration, /admin/registration and /review-invoice. Use synthetic identities only.
5. For rollback turn the two flags off and restart. Restore the previous reviewed application if broader onboarding rollback is needed. Preserve additive tables, case records, files, encrypted envelopes and versioned keys. Reconcile pending records before re-enabling. No destructive down migration is supplied.
6. Before deployment, obtain independent incident and release clearance, confirm a restorable backup and approved private storage, review scoped disclosure, verify signed-in role journeys, test browser refunds and provider event replay and obtain explicit deployment approval.

## Test interpretation

The final 0098 run passed 306 unit tests and 163 integration tests, standalone TypeScript, lint, fresh migration replay, a populated upgrade, production-mode build and compiled route checks. The build produced a BUILD_ID and all 319 static pages. All 51 financial POST denials and the disabled Books, guest invoice and two registration endpoints behaved as expected. No automated test failures remain in this run. Earlier attempts encountered host pressure and an isolated worker shutdown error. The successful retry bounded worker count and memory without weakening the sandbox. See 12-testing-report.md for details. The isolated database tests exercise persisted services. The browser companion renders components with controlled responses in a separate offline profile. Its screenshots do not prove authenticated browser-to-database delivery. No production readiness claim follows from either result.

## Implementation manifest at 88ed0e8

Compared to cb7b56ac214f0d8c996f3a5c60ad0eb666f61401. Includes prior in-progress Business work already present at resumption. The list covers the cumulative implementation through 88ed0e8. See the follow-up in 12-testing-report.md for later test changes. The ignored local docs/engineering-progress.md is also updated. Lab helpers and synthetic previews are outside the repository.

### Created · 40

- `db/migrations/0091_book_contact_revision.sql`
- `db/migrations/0092_business_invoice_cycles.sql`
- `db/migrations/0093_business_balance_invoice.sql`
- `db/migrations/0094_books_credit_notes.sql`
- `db/migrations/0095_books_collections.sql`
- `db/migrations/0096_books_customer_records.sql`
- `db/migrations/0097_assisted_registration.sql`
- `db/migrations/0098_books_customer_documents.sql`
- `docs/konek-business/20-customer-and-registration-report.md`
- `src/app/admin/registration/page.tsx`
- `src/app/api/admin/registration/route.ts`
- `src/app/api/business/registration/route.ts`
- `src/app/api/review-invoice/route.ts`
- `src/app/business/books/Collections.tsx`
- `src/app/business/books/Contacts.tsx`
- `src/app/business/books/CreditNotes.tsx`
- `src/app/business/books/CustomerRecords.tsx`
- `src/app/business/registration/Application.tsx`
- `src/app/business/registration/Builder.tsx`
- `src/app/business/registration/Centre.tsx`
- `src/app/business/registration/centre.css`
- `src/app/business/registration/page.tsx`
- `src/app/review-invoice/ResponseForm.tsx`
- `src/app/review-invoice/page.tsx`
- `src/lib/books/balances.ts`
- `src/lib/books/collection.ts`
- `src/lib/books/contacts.test.ts`
- `src/lib/books/contacts.ts`
- `src/lib/books/customerRecords.ts`
- `src/lib/books/recurrence.test.ts`
- `src/lib/books/recurrence.ts`
- `src/lib/books/stages.test.ts`
- `src/lib/books/stages.ts`
- `src/lib/business/workspaceClient.test.ts`
- `src/lib/business/workspaceClient.ts`
- `src/lib/registration/http.ts`
- `src/lib/registration/model.test.ts`
- `src/lib/registration/model.ts`
- `src/lib/registration/registration.integration.test.ts`
- `src/lib/registration/service.ts`

### Modified · 56

- `docs/konek-business/01-existing-product-audit.md`
- `docs/konek-business/02-feature-gap-analysis.md`
- `docs/konek-business/03-implementation-plan.md`
- `docs/konek-business/04-architecture-overview.md`
- `docs/konek-business/05-database-changes.md`
- `docs/konek-business/06-api-documentation.md`
- `docs/konek-business/07-business-workflows.md`
- `docs/konek-business/08-roles-and-permissions.md`
- `docs/konek-business/09-financial-calculations.md`
- `docs/konek-business/10-provider-integrations.md`
- `docs/konek-business/11-security-and-privacy.md`
- `docs/konek-business/12-testing-report.md`
- `docs/konek-business/13-deployment-and-rollback.md`
- `docs/konek-business/14-admin-user-guide.md`
- `docs/konek-business/15-business-user-guide.md`
- `docs/konek-business/16-outstanding-dependencies.md`
- `docs/konek-business/17-feature-completion-matrix.md`
- `docs/konek-business/18-changelog.md`
- `docs/konek-business/19-implementation-progress.md`
- `src/app/api/business/books/route.ts`
- `src/app/api/business/employees/[id]/route.ts`
- `src/app/api/business/employees/export/route.ts`
- `src/app/api/business/employees/route.ts`
- `src/app/api/business/me/route.ts`
- `src/app/api/cron/tick/route.ts`
- `src/app/business-solutions/page.tsx`
- `src/app/business/BusinessStart.tsx`
- `src/app/business/BusinessWallet.tsx`
- `src/app/business/OverviewClient.tsx`
- `src/app/business/books/Books.tsx`
- `src/app/business/books/Compose.tsx`
- `src/app/business/books/Document.tsx`
- `src/app/business/books/books.css`
- `src/app/business/layout.tsx`
- `src/app/login/page.tsx`
- `src/app/review-quote/ResponseForm.tsx`
- `src/app/review-quote/page.tsx`
- `src/app/support/page.tsx`
- `src/components/AdminShell.tsx`
- `src/components/BooksFlag.tsx`
- `src/components/BusinessShell.tsx`
- `src/components/WorkspaceSwitcher.tsx`
- `src/lib/books/books.integration.test.ts`
- `src/lib/books/math.ts`
- `src/lib/books/model.ts`
- `src/lib/books/quote.ts`
- `src/lib/books/report.ts`
- `src/lib/books/service.ts`
- `src/lib/business/businessService.ts`
- `src/lib/business/requestTeam.ts`
- `src/lib/business/scopedFetch.test.ts`
- `src/lib/business/scopedFetch.ts`
- `src/lib/business/teamService.ts`
- `src/lib/business/workspaces.ts`
- `src/lib/kyc/documentStorage.ts`
- `src/middleware.ts`

## 27 December 2026 · 0099

The implementation manifest above ends at 88ed0e8. Report 21 supersedes the notes on shared staff read markers, filesystem-only registration storage, feedback, ticket files, customer test checkout and simulated identity decisions. No official submission or live business account provisioning has been enabled.
