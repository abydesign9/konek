# Billing and development checkout

27 December 2026 · Local branch `codex/business-milestones` · Baseline `50810ddb653b0a1f3a79b2213a5326e657cef2a1`

A business can correct an eligible invoice, document a completed outside refund, attach supporting material to a quotation and brand new documents. The in-app test dispatcher can recover a recently missed reminder. Eligible testers can try several payment methods without sending money. This work continues Business sections 9–11 and CAC 7. The full sections remain **partially complete**.

## Changes by requirement

| Brief and feature | Implemented behaviour | Evidence and boundary |
|---|---|---|
| 9 · B05 | Editors attach, read and withdraw draft files. Each uploaded payload is encrypted. The sent version freezes the list. | Duplicate upload, wrong workspace, withdrawal, size limit and sending checks. Only opted-in UTF-8 text goes to buyers. PDFs and images stay internal and unscanned. |
| 10.1–10.2 · B06 | Owner settings provide a normalised PNG, dark colour and printed signatory. Quotations, invoices and their private views use saved branding. | Stored logo, contrast, prior-document and buyer projection checks. The name is an attribution. It carries no cryptographic or regulatory verification. |
| 10.3 · B06 | Owner or finance issues a new number for the same customer and currency with an internal reason. The earlier invoice becomes replaced. Its history remains, and its active request and reminders end. | A concurrent retry produced one successor. No correction over prior payments or credit history, reservation, delivery, dispute, linked quotation, stage or recurring series. |
| 10.3–10.4 and 11 · B07 | A completed refund outside Konek is allocated to one unreversed receipt. It gets an immutable refund number and a matching credit. Business staff can print and export the return. Buyers can print a limited record. | Partial and full refunds, concurrent requests, duplicate reference, disputes, refund and credit reversal guards and private field exclusion. No funds move. |
| 10.6 · B08 | On the next test dispatch, recover at most the most recent eligible reminder, one to three UTC days late. Preserve the offset and actual delay. | Checked two and three days late, expired recovery window, new consent, stale pre-due and duplicate attempts. No background production job, email, SMS or WhatsApp sender enabled. |
| 10.4 and 11 · B07 | Test card, pending bank transfer and wallet are independent built-in methods. Invoice history and reversals are scoped to tester, business and invoice. | Decline, partial approval, pending result, receipt, rejection, replay, stale balance, reversal and route session checks. No real order, bank or wallet credit. |
| CAC 7 | The existing assisted registration checkout uses the same method decisions and case total. Finance handles pending transfers. | Confirmed signed route cases for instrument-specific references, unsuccessful attempts and unresolved payments. No CAC filing, provider acceptance or live fee. |

## How to exercise a development payment

Use an approved synthetic session in the existing isolated environment. Start with an open invoice. Create a private request under **Request payment**. Open that link while signed in as an eligible tester. A link alone only grants the limited buyer view.

1. Choose the declined card ending 0002. The failed entry leaves the test balance unchanged.
2. Choose the approved card ending 4242 and a partial amount. Only the test balance falls.
3. Choose bank transfer for the rest. A pending transfer blocks another attempt until it is resolved. Reject it to leave the balance unchanged, or confirm receipt to create one test receipt.
4. Reverse a confirmed test receipt. Its original reference remains and the amount returns to the test balance. Check the invoice and wallet separately. Neither receives a simulated posting.
5. In assisted registration, open a case awaiting payment. Select a card, bank transfer or test wallet. A pending transfer waits for finance review. The customer cannot settle their own pending case.

The checkout labels are synthetic options. Do not enter a real payment instrument. A test receipt is excluded from the customer’s official printout. A receipt for a recorded external payment remains a separate historical record. For the arithmetic and scope of net reporting, see [09](09-financial-calculations.md).

## Architecture, security and operational limits

The existing Books handler, transaction locks, idempotency keys, workspace roles, link digests, audit log, private projection and financial blocks are retained. The implementation extends the existing registration route and Books service. No external API endpoint or platform dependency was installed. [06](06-api-documentation.md) lists commands and endpoints, [08](08-roles-and-permissions.md) lists permissions and [11](11-security-and-privacy.md) lists data limits.

Migrations 0102, 0103 and 0104 are additive. See [05](05-database-changes.md) and [13](13-deployment-and-rollback.md) before any shared use. The local lab used `konek_synthetic` and `konek_fixture` without a TCP listener. The existing gates use `DATABASE_URL`, `PII_MASTER_KEY`, `BUSINESS_BOOKS`, `ASSISTED_REGISTRATION`, `APP_ENV`, `NODE_ENV` and `ENABLE_MOCKS`. The existing protected preview also checks `VERCEL_ENV`, `CAC_TEST_MODE`, `KONEK_PROVIDER_DISABLED` and `KONEK_PROGRAMME_REVOKED`, its designated database role and expiring synthetic user grants. No new secret or provider credential is required. No public deployment is approved by this report.

The three-day catch-up window is an implementation choice. Recovery requires recorded consent by the scheduled UTC date and current eligibility. Earlier consents without a recorded time cannot recover missed days. The fourteen- and thirty-day offsets remain available. Existing on-time delivery still checks the current account, plan, restrictions, dispute, balance, active link and recipient. An older pre-due slot is never backfilled after the due date.

## Verification

| Check | Result |
|---|---|
| Isolation | Network, unrelated sockets and protected file probes denied. Disposable PostgreSQL only. No shared database or external provider was used. |
| Migrations | Clean through 0104, replay unchanged. A separate populated 0090 upgrade checked a customer, invoice, monthly cycle and receipt. |
| Regression | 311 unit tests in 63 files and 182 integration tests in 36 files passed. 493 distinct suite tests, including the focused set of 52. No failures in the final run. |
| Build | Standalone TypeScript and lint passed. Production build generated all 319 pages. The compiled checks confirmed 51 financial denials and disabled Books GET and POST, invoice review, business registration and admin registration. |
| Personal, Business and Admin | Existing authentication, wallet, ledger, business workspaces, invoicing, commerce, registration and admin suites ran. The browser covered selected Books, buyer, registration and officer screens. A full hosted personal and admin walkthrough was outside this run. |
| Signed requests | Integration tests used the application’s real session and route logic with synthetic PostgreSQL. The Next cookie transport was substituted. The browser used controlled responses and checked submitted commands independently. |
| Visual evidence | Network-denied Chrome checked 320, 390, 768 and 1440 px layouts, form submissions, revoked access, expired sessions and print isolation. The offline gallery loaded all 110 images across 24 views. Each of three separately printed samples contained all 50 items, headings, totals, terms and the signatory. All 15 A4 pages were reviewed. |

An intermediate type-check run failed during development. The final standalone check and production build both passed. Chrome logged a DevTools pipe error on shutdown after successful checks. The first gallery verifier lacked a Python import. The corrected verifier loaded every local image and exited successfully. No external gateway, shared database migration, hosted browser flow or release was tested.

The evidence folder is `outputs/Konek-Business-Preview-0104` beside the checkout. It includes `index.html`, still images and the Classic, Modern and Minimal sample PDFs. A ZIP contains the same files. No account data or credentials are included. [16](16-outstanding-dependencies.md), [17](17-feature-completion-matrix.md) and [19](19-implementation-progress.md) track the remaining work. The earlier CAC and whole-brief coverage report remains [21](21-registration-and-payment-tests.md).

## Repository manifest

### Created

- `db/migrations/0102_invoice_corrections.sql`
- `db/migrations/0103_quotation_files.sql`
- `db/migrations/0104_test_checkout_and_reminders.sql`
- `docs/konek-business/23-billing-and-test-checkout.md`
- `src/app/business/books/Branding.tsx`
- `src/app/business/books/QuoteFiles.tsx`
- `src/app/business/books/Refunds.tsx`
- `src/lib/books/branding.ts`
- `src/lib/books/quoteFiles.ts`
- `src/lib/payments/development.ts`

### Modified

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
- `src/app/business/books/Books.tsx`
- `src/app/business/books/Collections.tsx`
- `src/app/business/books/Compose.tsx`
- `src/app/business/books/CreditNotes.tsx`
- `src/app/business/books/Document.tsx`
- `src/app/business/books/Review.tsx`
- `src/app/business/books/books.css`
- `src/app/business/registration/Application.tsx`
- `src/app/review-invoice/ResponseForm.tsx`
- `src/app/review-quote/ResponseForm.tsx`
- `src/lib/books/books.integration.test.ts`
- `src/lib/books/booksRoutes.integration.test.ts`
- `src/lib/books/collection.ts`
- `src/lib/books/model.ts`
- `src/lib/books/quote.ts`
- `src/lib/books/service.ts`
- `src/lib/books/testCheckout.ts`
- `src/lib/registration/registrationRoutes.integration.test.ts`
- `src/lib/registration/testing.ts`
