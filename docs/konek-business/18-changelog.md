# Ravion Business delivery report

27 December 2026 · feature/business-operations-v7 · Review only

1. **Summary.** This branch adds registration preparation and operational books for verified organisations. It is a partial implementation of the master brief. Main and production remain unchanged by this release.
2. **Discovered.** The baseline has personal and staff authentication, workspace invitations, identity checks, ledger, wallets, employee and beneficiary lists, commerce records, distributions, cards, billing and staff operations. See 01 for 40 route entries.
3. **Preserved.** Existing login, verification requirements, APIs, wallet journals, disabled-provider gates and staged CAC work remain. Personal branding remains Raviion.
4. **Improved.** Ravion Business appears on the business experience and financial documents. The selector and overview handle failed loads and registration has an explicit handoff.
5. **Fixes.** The overview distinguishes a failed report request from empty activity. Workspace selection tolerates unavailable tab storage. Pending businesses avoid premature service queries. Server-side purchase rules prevent unsupported charges from distorting costs.
6. **Added.** New contacts, sales documents, private quotation answers, payment records and receipts, recurring service cycles, purchases, stock movements, expenses, payroll preparation, reporting and staff access control. See 07 and 17.
7. **Excluded.** No storefront, ecommerce checkout, lending, real vending, live money movement or production release.
8. **Created files.** Exact manifest below.
9. **Modified files.** Exact manifest below.
10. **Migrations.** 0089_cac_onboarding.sql carried forward and 0090_business_books.sql newly added. See 05.
11. **Migration steps.** Inspect schema_migrations, verify the target, then use the existing migration runner only in the isolated review environment. See 13.
12. **API changes.** Registration, business context, staff registration review, books and private quote endpoints are listed in 06.
13. **Provider review.** See 10 for gateway, accounts, card, payout, identity, eSIM and vending boundaries.
14. **External verification.** No provider transaction or official filing was verified.
15. **Simulation.** Only the isolated tests used fixtures. Existing restricted simulations remain separate from external bookkeeping.
16. **Configuration.** DATABASE_URL, SESSION_SECRET, ADMIN_SECRET, PII_MASTER_KEY, BUSINESS_BOOKS, ENABLE_MOCKS, KONEK_PROVIDER_DISABLED and KONEK_PROGRAMME_REVOKED. See 13.
17. **Approvals.** Official registration, verified authority, regulated account issuance, payment providers and sender arrangements remain external. See 16.
18. **Money.** The two acceptance calculations and treatment of tax, stock and commission are in 09.
19. **Permissions.** See 08 for the role matrix and 12 for isolation, removal and staff control tests.
20. **Tests.** See 12 for counts, browser coverage, fixture adaptations and limits.
21. **Baseline failures.** No unresolved failures in the tested baseline.
22. **New failures.** No unresolved failures in the listed checks.
23. **Personal regression.** The V7 route inventory passed the navigation, layout and response checks.
24. **Business regression.** The browser covered pending registration and a separate verified workspace. It did not activate an account or process funds.
25. **Admin regression.** The synthetic staff session reached the dashboard and exercised the pause control. Full production admin parity remains unverified.
26. **Build.** Production-mode compilation passed locally. No Vercel deployment was requested by this brief.
27. **Readiness.** Suitable for isolated review. Keep BUSINESS_BOOKS disabled outside review. Do not approve live use on this evidence.
28. **Rollback.** Disable the flag and restore the previous app build. Retain audit and business data. See 13.
29. **Risks.** Full-workspace reads, sensitive records, duplicate entry across separate systems, link forwarding and manually entered costs require operational review.
30. **Next.** Prioritise contact corrections, document revisions, attachment handling, branch isolation, payroll controls, provider test contracts and performance. See 16 and 17.

## Created (50)

- `db/migrations/0089_cac_onboarding.sql`
- `db/migrations/0090_business_books.sql`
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
- `scripts/check_business_books.py`
- `scripts/check_business_registration.py`
- `src/app/admin/BookAccess.tsx`
- `src/app/admin/RegistrationCheck.tsx`
- `src/app/api/admin/business/[id]/books/route.ts`
- `src/app/api/admin/business/[id]/cac/route.ts`
- `src/app/api/business/books/route.ts`
- `src/app/api/business/cac/route.ts`
- `src/app/api/review-quote/route.ts`
- `src/app/business/BusinessStart.tsx`
- `src/app/business/books/Books.tsx`
- `src/app/business/books/Compose.tsx`
- `src/app/business/books/Document.tsx`
- `src/app/business/books/Review.tsx`
- `src/app/business/books/books.css`
- `src/app/business/books/page.tsx`
- `src/app/review-quote/ResponseForm.tsx`
- `src/app/review-quote/page.tsx`
- `src/components/BooksFlag.tsx`
- `src/lib/books/admin.ts`
- `src/lib/books/books.integration.test.ts`
- `src/lib/books/math.test.ts`
- `src/lib/books/math.ts`
- `src/lib/books/model.ts`
- `src/lib/books/quote.ts`
- `src/lib/books/report.ts`
- `src/lib/books/service.ts`
- `src/lib/business/cac.integration.test.ts`
- `src/lib/business/cac.ts`

## Modified (20)

- `docs/RAVIION_V7_SCREEN_AUDIT.md`
- `src/app/admin/AdminConsole.tsx`
- `src/app/admin/page.tsx`
- `src/app/api/business/apply/route.ts`
- `src/app/api/business/me/route.ts`
- `src/app/api/workspaces/route.ts`
- `src/app/business-solutions/page.tsx`
- `src/app/business/OverviewClient.tsx`
- `src/app/business/Registration.tsx`
- `src/app/business/billing/BillingClient.tsx`
- `src/app/business/layout.tsx`
- `src/app/business/settings/SettingsClient.tsx`
- `src/app/login/page.tsx`
- `src/app/settings/pin/page.tsx`
- `src/app/signup/page.tsx`
- `src/components/BusinessShell.tsx`
- `src/components/WorkspaceSwitcher.tsx`
- `src/lib/business/application.ts`
- `src/lib/business/businessService.ts`
- `src/lib/security/production.integration.test.ts`

## 27 December 2026 · cb7b56a continuation

Local changes cover workspace recovery, Business naming, sales enquiries, customer corrections, CSV, receipt history and quote revision. Existing Personal and admin credentials, provider settings, deployment configuration and money movement policies were untouched. New additive migration 0091. The exact source and migration manifest follows. See 12 for actual test outcomes.

- db/migrations/0091_book_contact_revision.sql
- src/app/business-solutions/page.tsx
- src/app/business/BusinessStart.tsx
- src/app/business/BusinessWallet.tsx
- src/app/business/OverviewClient.tsx
- src/app/business/books/Books.tsx
- src/app/business/books/Compose.tsx
- src/app/business/books/Contacts.tsx
- src/app/business/books/Document.tsx
- src/app/business/layout.tsx
- src/app/login/page.tsx
- src/app/review-quote/ResponseForm.tsx
- src/app/review-quote/page.tsx
- src/app/support/page.tsx
- src/components/BusinessShell.tsx
- src/components/WorkspaceSwitcher.tsx
- src/lib/books/books.integration.test.ts
- src/lib/books/contacts.test.ts
- src/lib/books/contacts.ts
- src/lib/books/model.ts
- src/lib/books/service.ts
- src/lib/business/scopedFetch.test.ts
- src/lib/business/scopedFetch.ts
- src/lib/business/teamService.ts
- src/lib/business/workspaceClient.test.ts
- src/lib/business/workspaceClient.ts
- src/middleware.ts

## Billing continuation · 27 December 2026

Fixed quotation prefill typing in src/app/business/books/Compose.tsx. Updated Document.tsx and Books.tsx in the same directory. Updated src/lib/books/service.ts, model.ts, math.ts, report.ts and books.integration.test.ts. Added src/lib/books/recurrence.ts, recurrence.test.ts, stages.ts and stages.test.ts. Added db/migrations/0092_business_invoice_cycles.sql and db/migrations/0093_business_balance_invoice.sql. No new route, credential, provider or production change.

## Final local verification

Updated src/app/business/books/books.css and Document.tsx for labelled mobile line items. Kept the desktop and A4 table. A separate browser check measured the rendered rate and amount heights at narrow widths. No revision to provider gates, production settings or lockfiles. The exact changed source and migration paths at this checkpoint follow.

- db/migrations/0091_book_contact_revision.sql
- db/migrations/0092_business_invoice_cycles.sql
- db/migrations/0093_business_balance_invoice.sql
- src/app/business-solutions/page.tsx
- src/app/business/BusinessStart.tsx
- src/app/business/BusinessWallet.tsx
- src/app/business/OverviewClient.tsx
- src/app/business/books/Books.tsx
- src/app/business/books/Compose.tsx
- src/app/business/books/Contacts.tsx
- src/app/business/books/Document.tsx
- src/app/business/books/books.css
- src/app/business/layout.tsx
- src/app/login/page.tsx
- src/app/review-quote/ResponseForm.tsx
- src/app/review-quote/page.tsx
- src/app/support/page.tsx
- src/components/BusinessShell.tsx
- src/components/WorkspaceSwitcher.tsx
- src/lib/books/books.integration.test.ts
- src/lib/books/contacts.test.ts
- src/lib/books/contacts.ts
- src/lib/books/math.ts
- src/lib/books/model.ts
- src/lib/books/recurrence.test.ts
- src/lib/books/recurrence.ts
- src/lib/books/report.ts
- src/lib/books/service.ts
- src/lib/books/stages.test.ts
- src/lib/books/stages.ts
- src/lib/business/scopedFetch.test.ts
- src/lib/business/scopedFetch.ts
- src/lib/business/teamService.ts
- src/lib/business/workspaceClient.test.ts
- src/lib/business/workspaceClient.ts
- src/middleware.ts


## 27 December 2026 · Customer controls and assisted registration

Added invoice controls, customer directory extensions and assisted registration. The earlier portal-first preparation workflow is superseded. No live interactions or GitHub write. See 20 for the current working-tree manifest.

## 27 December 2026 · 0099

Added 0099, encrypted case file storage, per-officer read positions, complaint files and feedback, isolated registration checkout and identity outcomes, and private invoice simulation with reversible receipts. Retained all live transaction denials.


## 27 December 2026 · Billing through 0101

Extended controlled quotation conversion, printable billing details, private receipts and recurring invoice recovery. Fixed the archived-customer single conversion path. Preserved existing deposit pairs, private link rules and provider denials. See report 22 for changed paths and remaining work.

## 27 December 2026 · Billing and development checkout through 0104

Added traceable standalone invoice replacement, external refund documentation with matching credit and net reporting, encrypted draft quotation attachments, owner branding with pinned logos, bounded missed reminder recovery and shared card, transfer and wallet test adapters. Added migrations 0102–0104. Existing real provider blocks remain in effect. See report 23 for test boundaries.

## 28 December 2026 · Billing and sales orders through 0106

Added the billing lifecycle and guest checkout in 0105, then sales orders, staged stock movements and supplier matching in 0106. Added duplicate comparison, versioned registration contact groups and updated operator guidance. Corrected calendar-day handling, invalidated settled links on reversal, prevented excess procurement and blocked bill payment after supplier returns. See [report 24](24-orders-and-invoice-lifecycle.md) for scope and evidence.

Extended the sales-order pass to include employee attribution and approved direct cost links. Fixed the duplicate review’s singular and plural labels. Added a comparison of order and project profitability, with private employee fields withheld from the buyer.

## 28 December 2026 · Operations and payroll through 0108

Added stock counts and warehouse transfers, approved procurement stages and return credits, expense receipts and reviews, settled card imports, budgets and project contribution. Extended the employee directory with private employment history, pay terms, payroll calculations, approved reimbursements and individually tracked simulated attempts. Kept the existing provider gates.

## 28 December 2026 · Portal design checkpoint

Integrated the portal navigation, Business account and performance views, private invoice layouts and staff reporting. Kept customer routes and provider controls unchanged. See [report 26](26-raviion-portals.md).

## 28 December 2026 · Business and Admin through 0115

Added encrypted payroll roster imports, scoped payment profiles and review conditions. Corrected the handling of previously attempted rows after reapproval. Added cancellation of undelivered stock, member read history, dated invoice follow-up, filtered reports, finance evidence and matching, price sheet review, suspension controls, owner consent and one-use certificate access. Admin account closure checks unsettled linked businesses. See [verification and limitations](28-business-admin-acceptance.md).

## 28 December 2026 · Admin review through 0117

Added separate commission totals per currency, historical content and identity checklists, proof requests on pending agent applications, campaign consent and budget tests, and linked referral refund rehearsals. Added migrations 0116–0117 in the isolated lab. [Open the acceptance results](29-admin-review-and-follow-up.md).
