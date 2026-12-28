# Konek Business · Billing, orders and registration

28 December 2026 · Local branch `codex/business-milestones` · Starting checkpoint `39af97e` · Migrations 0105 and 0106

## What changed

The existing Books workspace now handles an invoice from draft to controlled issue, a private collection request and a verified receipt view. An accepted quotation can instead start a sales order with one invoice, procurement and staged delivery. Registration services can collect separate people on a new form version. Both priorities still have open items. This is a local engineering checkpoint. No release, shared migration or real transaction took place.

The original application already provided customers, statements, quote acceptance, invoice and milestone creation, reversals, credit notes, replacement invoices, controlled refund documentation, assisted registration, stock movement and review roles. Those records and actions stay in their existing modules. This change extends the same workspace and session checks, document tables, Books transaction, scoped reads and audit trail. Existing personal, admin, provider and wallet controls were retained. Storefronts, e-commerce and lending remain intentionally excluded by the brief.

## Feature checklist

This updates the corresponding rows in [17](17-feature-completion-matrix.md). Status applies only to the scope described. The original product baseline is recorded there. The starting status here is the state at `39af97e`. All relevant source paths are in the manifest below. See [05](05-database-changes.md), [06](06-api-documentation.md) and [08](08-roles-and-permissions.md) for contracts and permissions.

| ID · priority | Starting point | Changes and checks | Current status and open work |
|---|---|---|---|
| B04 · 1 | Partial directory, 50-row import and link confirmation | Contacts and CustomerRecords compare profiles and balances by currency, flag work that prevents linking, and import up to 250 customers atomically. Covered import bounds, order guards, unchanged financial history and UTC calendar days. | PARTIALLY COMPLETE. Retention controls, production-scale imports and the operating policy for permanent links need review. |
| B05 · 1 | Quotes with invoice and milestone conversion | Books and Document now offer an order under the existing quote lock. Competing invoice, staged plan and order conversions produce one winner. Test channel records use existing private sharing. | PARTIALLY COMPLETE. Authorised senders and approved binary scanning remain open. Buyer sharing stays limited to permitted text. |
| B06 · 1 | Direct issue, replacements and monetary corrections | Compose and Document support versioned drafts, explicit issue, sent and viewed history, reasoned cancellation, and appended customer reference or delivery corrections. Stale revisions, changed parties and financial history are checked. | PARTIALLY COMPLETE. Approved receiving details, signature method and broader financial adjustments for complex linked records require review. |
| B07 · 1 | Verified manual records, private links and tester checkout | Collections, ResponseForm, collection and testCheckout add expiring settled receipt access and an explicit isolated guest capability. Invalid secrets, replays, separate balances, reversal then repayment and signed-out requests have regression tests. | COMPLETE AND VERIFIED for the local manual and synthetic cases listed. BLOCKED BY EXTERNAL DEPENDENCY for provider settlement, fee reconciliation and external refund execution. |
| B08 · 1 | Manual generation, failure history, consented test inbox | Opt-in schedules can run on the existing isolated tick. Test concurrent and repeated runs, pause, ineligible schedules and failure recording. The choice belongs to the issuer. Each tick handles at most 100 eligible series and one due cycle each. | PARTIALLY COMPLETE. Production scheduling, alerting and approved delivery with retries are open. The system never debits a customer on schedule. |
| CAC 5, 7 · 1 | Versioned registration, name lists and sample checkout | Builder, Application and registration model add optional details for each proprietor, director and shareholder. Tests cover old plain records, draft saving, malformed data, disallowed fields and precise share totals. Existing case checkout stays separate from invoices. | PARTIALLY COMPLETE. Version approval, attachment scanning, official fees, provider-approved identities, live payments and CAC filing remain separate. |
| B09 · 2 | No internal order lifecycle | Orders and service add draft, confirmation, procurement, processing, readiness, partial delivery, completion, safe cancellation and full-return status. Payment and delivery are independent. A quote or order creates no second sale. | PARTIALLY COMPLETE. Employee attribution and linked delivery costs are included. Complete cost adjustments and more complex return and cancellation workflows. |
| B10 · 1–2 | Basic item records, reservation and costing | Added preferred supplier, description, category, barcode, cost, tax category, archive and restore, line quantities, references and stock return history. Checks cover scope, stale quantities, oversupply, concurrent dispatch and rounding. | PARTIALLY COMPLETE. Locations, counts, loss and damage, transfers, configurable policies and reconciliation remain. |
| B11 · 2 | Purchase, receipt and bill | Linked purchase orders support receipt batches and supplier returns. Full quantity, supplier reference and declared amount are checked before a bill enters review. A subsequent supplier return blocks payment. | PARTIALLY COMPLETE. Resolve supplier credits and replacements, reconcile against external documents, confirm beneficiaries and schedule authorised payments. |
| B12–B13 · 2 | Basic expenses and project reporting | Order-linked delivery and direct costs inherit project and branch. The order and project reports agree after approval. Attributed sales retain the internal employee identity, excluded from buyer views. | PARTIALLY COMPLETE. Employee claims, supporting evidence, recurrence, budgets, contracts and allocated project profitability remain. |

## Review examples and limits

1. Create a ₦1,000,000 invoice. In the signed-out route test a guest approves a ₦700,000 sample card deposit twice with the same reference. The second call leaves one event. A ₦300,000 bank transfer stays pending until the sample bank response. The test balance becomes zero. Real recorded payments and receipts remain zero. The existing manual receipt flow is independent.
2. For a settled formal invoice, create a receipt-only link. A reversal revokes that link permanently. Paying again requires a new link. For incorrect delivery terms or a customer order reference, append a correction. An internal reason is never displayed to the buyer.
3. The inventory integration case uses three units and a one-kobo discount. Batches of one and two cost 14,999 kobo together. After delivery, net sales of 30,000 kobo less stock cost give 15,001 kobo gross. A full return restores the historical stock cost and leaves the paid amount unchanged for separate financial review. The visual example uses a larger, fictional 20-unit order to show partial delivery.
4. For a new registration form enable contact details on the relevant person field. The old form remains readable. A submitted share split of 33.33% and 66.67% passes. An incomplete total or unsupported data field fails validation. The customer and authorised reviewer see readable entries.
5. The signed order-cost test recognises a 100,000-kobo service sale. Before expense approval the order has no approved direct costs. After approval the 15,000-kobo delivery charge reduces gross profit to 85,000 kobo. Subtracting 5,000 kobo commission leaves 80,000 kobo. The project report agrees. The test also refused a wrong currency, capital expense, unrelated document and unknown salesperson. The sample order in the gallery uses ₦1,000,000 of sales, ₦600,000 of stock, ₦25,000 of approved delivery and ₦50,000 of commission.
6. Work through the owner, finance, preparer and reviewer checks in [08](08-roles-and-permissions.md). A private test link grants no workspace access. Manual payment records document previously completed activity. No test adapter can settle an official invoice.

## Safety and release

The test workspace used `konek-lab-02` with a disposable PostgreSQL cluster, socket-only `konek_synthetic` database and `konek_fixture` role. It has network denial and a restricted environment. The Chrome companion runs offline with synthetic responses. Route and database suites exercise real handlers separately. Browser pictures show the rendered components, not hosted acceptance or evidence of provider approval.

No new environment variable or secret is required. Existing controls include `BUSINESS_BOOKS`, `APP_ENV`, `NODE_ENV`, `ENABLE_MOCKS`, `VERCEL`, `VERCEL_ENV`, `KONEK_PROVIDER_DISABLED`, `KONEK_PROGRAMME_REVOKED` and `CAC_TEST_MODE`. Existing protected configuration includes `DATABASE_URL`, `SESSION_SECRET` and `PII_MASTER_KEY`. Never copy production values to test. See [10](10-provider-integrations.md) and [11](11-security-and-privacy.md) for the scope of simulation and credential boundaries.

Apply only in an approved environment following [13](13-deployment-and-rollback.md). A successful isolated rehearsal gives no authority to change the original database. Retain the independent release decisions, incident clearance, verified restore, key-compatibility and runtime-permission checkpoints. No live payment, payout, vending, communication or CAC integration was activated.

## Verification evidence

| Check | Evidence from the final source |
|---|---|
| Unit tests | 314 passed across 63 suites. Includes ownership, monetary calculations, authentication and application controls. |
| Database and route tests | 192 passed across 36 suites. Includes 45 Books integration cases and three signed Books route cases, personal authentication, wallet and ledger controls, business workspaces, registration, admin operations, enrolment and governance. These are 506 automated tests in total. |
| Schema | Disposable fresh migrations and populated 0090–0106 rehearsal with a customer, invoice, recurring series and payment, then replay. No shared database changes. |
| Type and build | Standalone TypeScript passed. Lint returned no warnings or errors. The offline production build generated 319 of 319 pages with mocks disabled and provider blocks active. |
| Compiled denials | 51 restricted financial POST routes denied requests. Disabled Books GET and POST, invoice review and both registration routes returned closed responses in the compiled application without a database. |
| Source comparison | 30 changed application and migration files matched the isolated source byte for byte. |
| Prior failures | The skipped schedule parameter, historical date edge case, invalidated reviewer fixture and stale customer selection variable were corrected. No unresolved test failure in the suites above. |

The releasable scope remains limited by the independent checks listed in [16](16-outstanding-dependencies.md). Hosted acceptance, external integration tests and a real-account browser walkthrough were outside this isolated run.

## Visual acceptance

The offline Chrome companion rendered the existing components with synthetic responses at 320, 390, 768 and 1440 pixels. The final run exercised both blocked and confirmed duplicate selections, the draft edit and issue sequence, salesperson selection, order conversion, dispatch, purchase matching, direct costs, profit, receipt and refund printing, role loss, session expiry, structured person review and guest payment decisions. The gallery supplies 35 views and 178 images including cropped details. The separate offline gallery test decoded all 178 images and checked navigation targets and page widths. The ZIP passed its integrity check. Open `outputs/Konek-Business-Preview-0106/index.html` next to the checkout or unzip `outputs/Konek-Business-Preview-0106.zip` and open the included index. The gallery is a local set of screenshots with no live accounts. Chrome logged a DevTools pipe diagnostic during shutdown after the checks. Both browser processes returned success.

## Continuation

Continue from this local branch. The next development work is supplier return resolution, commission plans, inventory counts and transfers, expense claims and contract budgets. Retest the application, account and role boundaries after each stage. Track authorised external work separately in [16](16-outstanding-dependencies.md). Keep older reports as historical evidence.

## Code and documentation manifest

This list is relative to the local checkout at `39af97e`. All changed application files and migrations were compared byte for byte with the isolated test copy. The private running log, offline browser harness, lab data and screenshot gallery remain outside the commit.

### Created

- `db/migrations/0105_invoice_lifecycle.sql`
- `db/migrations/0106_sales_orders.sql`
- `docs/konek-business/24-orders-and-invoice-lifecycle.md`
- `src/app/business/books/Orders.tsx`
- `src/lib/books/automatic.ts`
- `src/lib/books/fulfilment.ts`
- `src/lib/books/synthetic.ts`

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
- `src/app/api/cron/tick/route.ts`
- `src/app/business/books/Books.tsx`
- `src/app/business/books/Collections.tsx`
- `src/app/business/books/Compose.tsx`
- `src/app/business/books/Contacts.tsx`
- `src/app/business/books/CustomerRecords.tsx`
- `src/app/business/books/Document.tsx`
- `src/app/business/books/books.css`
- `src/app/business/registration/Application.tsx`
- `src/app/business/registration/Builder.tsx`
- `src/app/business/registration/centre.css`
- `src/app/review-invoice/ResponseForm.tsx`
- `src/lib/books/books.integration.test.ts`
- `src/lib/books/booksRoutes.integration.test.ts`
- `src/lib/books/collection.ts`
- `src/lib/books/contacts.test.ts`
- `src/lib/books/contacts.ts`
- `src/lib/books/model.ts`
- `src/lib/books/report.ts`
- `src/lib/books/service.ts`
- `src/lib/books/testCheckout.ts`
- `src/lib/registration/model.test.ts`
- `src/lib/registration/model.ts`
