# Milestone billing and recurring invoice recovery

27 December 2026 · Local branch `codex/business-milestones` · Starting commit `4aab394932b1bbdf22e0e497f85dd79d2f779cf2`

## What changed

Sections 9–11 of the Business brief are still partially complete. A service business can now divide one accepted quotation into 2–12 invoices, see their balances together and give a customer a private receipt for one of them. A recurring invoice that cannot be issued retains a safe reason and its due cycle. No automatic debit, real payment or supplier operation is involved.

The old single invoice and two-invoice deposit flow remain available. An archived customer can no longer receive a new invoice via single conversion. The milestone option is deliberately limited to services, matching the existing staged billing architecture. All invoices issue together with increasing due dates. The 12-stage bound limits one transaction, and does not represent a business or regulatory requirement. This scope does not support stock splitting, conditional release at a later milestone, automatic collection, external refunds or procurement.

## Worked example

| Stage | Invoiced | Recorded | Open |
|---|---:|---:|---:|
| Deposit | ₦700,000 | ₦700,000 | ₦0 |
| Client review | ₦200,000 | ₦50,000 | ₦150,000 |
| Handover | ₦100,000 | ₦0 | ₦100,000 |
| Total | ₦1,000,000 | ₦750,000 | ₦250,000 |

This is a fictional walkthrough. The quote stays out of sales totals. The buyer's second-invoice link shows the ₦150,000 balance for that invoice alone. The workspace retains the whole plan. Original line discounts and all component remainders reconcile using integer minor units. See 09 for the method and 08 for permissions.

## Persistence and controls

- Migrations 0100 and 0101 are additive. The original first and final unique conversion slots remain. Intermediate positions are unique by workspace and quotation. A single transaction and the existing request key protect against retries and concurrent conversions.
- A due service cycle can record one immutable reason for each invalid date, dispute, archived buyer or changed customer snapshot. Repeated unsuccessful attempts with the same reason do not flood the log. A generated child invoice links the recovery to its cycle. Database outages and untrusted or stale requests are excluded from that record.
- The Books request, invoice review and quotation review routes were extended in place. No new endpoint or configuration secret. See 05–06 for schema and fields, 11 for the buyer data boundary, and 13 for migration and rollback. Earlier readers cannot reliably link all intermediate stages. Pause writes before reverting.
- Hold real services disabled. No connected database migrations, production key operations, public deployment, provider changes, CAC filings, live payments, email, SMS or GitHub writes were performed.

## Verification and remaining work

Final offline run on `codex/business-milestones` from 4aab394. The approved lab denied external and loopback TCP, the outside Unix socket and unrelated file reads. The PostgreSQL fixture used `konek_synthetic` and `konek_fixture` with TCP listeners off. The disposable database stopped after the suite. All 101 migrations applied from empty. A populated 0090 copy upgraded through 0101 with matching sampled contact, invoice, schedule and receipt values. Repeating the migration made no changes. No production or hosted database was used.

| Check | Result |
|---|---|
| Unit suite | 311 passed in 63 files |
| Database and handler integration suite | 176 passed in 36 files |
| Focused checks | 46 passed and included in the integration count |
| TypeScript, lint and local production build | Passed, no lint warnings, 319 of 319 static pages |
| Compiled controls | All 51 financial requests denied as expected. Disabled Books GET and POST, both registration routes and invoice review returned 404 with no-store. |
| Source comparison | All 1,096 compared source, script, asset, configuration and migration files matched the local checkout. |
| Offline Chrome | 60 PNG captures across 16 views, full-screen layout checks at 320, 390, 768 and 1,440 pixels. Customer profile and review detail were saved at 390 and 1,440. |
| Invoice printing | Each of Classic, Modern and Minimal printed 50 ordered lines over 5 A4 pages. All 15 pages inspected. Text assertions checked repeated headers, final payment terms, totals and absence of internal commission and controls. |

The first 0101 type check flagged an inferred union that omitted the invalid date case. The explicit reason type fixed both errors. The initial request for a lab rerun was held by workspace credit review. A later authorised run succeeded. A browser print test left screen media forced after a receipt check. That invalid sample exposed screen-only controls. Clearing the emulation override restored actual print media and all final PDF checks passed. Chrome logged a DevTools pipe error during shutdown after the assertions. The runner exited successfully.

Real route and PostgreSQL tests cover session expiry, workspace denial, quote acceptance, one-time conversion, duplicate and changed request keys, private review, recording and reversing an external receipt, and revocation. Only the Next cookie transport was substituted for these handler tests. The browser used controlled responses in a separate network-denied process. It checked desktop and phone display, the plan payload, over-allocation refusal, history, blocked-cycle retry, receipt print visibility, registration views, revoked access and session expiry. No signed-in remote browser session or approved live integration was tested.

Personal authentication, NGN wallet and ledger controls passed in the integration suite. Business tests covered workspaces, service and stock paths, recurring billing, quotation conversion, receipts and commerce. Admin operations, enrolment, governance and assisted registration tests passed. No new comprehensive remote dashboard or personal browser sweep was performed.

The CAC checklist for sections 1–16 and all 41 Business sections remains in report 21, with updated B05–B08 coverage in 17. Internal registration and simulated checkout remain distinct from official CAC registration and provider approval. No external service acceptance is claimed. The release controls in 13 remain open. Continue from 19. No ecommerce or lending functionality was added.

## Repository manifest

### Created

- `db/migrations/0100_invoice_milestones.sql`
- `db/migrations/0101_recurring_invoice_failures.sql`
- `docs/konek-business/22-milestones-and-recurring-recovery.md`
- `src/app/business/books/Milestones.tsx`
- `src/app/review-invoice/print.css`
- `src/lib/books/booksRoutes.integration.test.ts`

### Modified

- `docs/konek-business/05-database-changes.md`
- `docs/konek-business/06-api-documentation.md`
- `docs/konek-business/07-business-workflows.md`
- `docs/konek-business/08-roles-and-permissions.md`
- `docs/konek-business/09-financial-calculations.md`
- `docs/konek-business/11-security-and-privacy.md`
- `docs/konek-business/12-testing-report.md`
- `docs/konek-business/13-deployment-and-rollback.md`
- `docs/konek-business/15-business-user-guide.md`
- `docs/konek-business/16-outstanding-dependencies.md`
- `docs/konek-business/17-feature-completion-matrix.md`
- `docs/konek-business/18-changelog.md`
- `docs/konek-business/19-implementation-progress.md`
- `src/app/business/books/Books.tsx`
- `src/app/business/books/Compose.tsx`
- `src/app/business/books/Document.tsx`
- `src/app/business/books/books.css`
- `src/app/review-invoice/ResponseForm.tsx`
- `src/app/review-invoice/page.tsx`
- `src/app/review-quote/ResponseForm.tsx`
- `src/lib/books/books.integration.test.ts`
- `src/lib/books/collection.ts`
- `src/lib/books/math.ts`
- `src/lib/books/model.ts`
- `src/lib/books/quote.ts`
- `src/lib/books/service.ts`
- `src/lib/books/stages.test.ts`
- `src/lib/books/stages.ts`
