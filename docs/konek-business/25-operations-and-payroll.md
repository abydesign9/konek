# Business operations and test payroll

28 December 2026 · Local implementation through migration 0108 · Starting revision `312c99f`

## Release decision

Keep this work local. Priority 2 now covers all nine work areas in the isolated application. Supplier settlement, externally verified beneficiaries and operating acceptance remain open. Priority 3 has started with employment, compensation, claims and test payroll. The next substantial feature is commission rules and settlement. This checkpoint authorises no provider call, push, shared migration, release or change to production data.

The existing Books application, database, signed workspace route, employee directory, team invitations, order records, manual payment records and financial gates remain in use. No commerce storefront, purchase financing, live payroll, lending product or new provider was added. A bank or card simulation never constitutes proof of funds or a paid invoice.

## Feature checklist

All paths below are relative to the checkout. Server modules are in `src/lib/books`. Interface modules are in `src/app/business/books`. Changes use `src/app/api/business/books/route.ts` and migration 0107 unless specified. The consolidated file list is at the end. This table supersedes the earlier entries for this scope in 17.

| ID and priority | Previously available | Implementation and evidence | Status and remaining acceptance |
|---|---|---|---|
| B09 · 2 · Sales and internal orders | Invoices, order conversion, staged dispatch, payment and delivery states, cost and commission | service, report, Orders and Document preserve a single sale. Link orders, purchase commitments, delivery charges and supplier returns. Tests cover converting once, over-procurement, split delivery, matching and profit. | IMPLEMENTED, EXTERNAL VERIFICATION PENDING. Rehearse historical and cross-role order journeys on an authorised environment. |
| B10 · 2 · Inventory | One stock pool, non-stock items, service records, reservations and stock return history | operations, fulfilment, workflows, Compose and Operations extend item records with alternatives, image evidence, stock checks, transfers, shortages, counts, adjustments, opening balances and damage. Tests exercise stale versions, duplicate openings, reservations, cost and location conservation. | IMPLEMENTED, EXTERNAL VERIFICATION PENDING. Validate initial physical counts, location names and evidence retention. Physical balances remain nonnegative under both policies. |
| B11 · 2 · Suppliers, orders, bills and accounts payable | Supplier contacts, basic approvals, receipt batches and matched linked orders | customerRecords, service, operations, Orders and Operations add statements, private records, draft submission, manual send confirmation, close and cancel, replacement or credit, rematching and a separate payment test. Tests cover a credit before billing, a rejected match, one active bill, remaining balance, reversal and test approval. | PARTIALLY COMPLETE. Real beneficiary verification, payouts, approved external delivery, credits exceeding the unpaid amount and separate tax or paid-refund reconciliation remain open. |
| B12 · 2 and 3 · Expenses and employee claims | Approval, manual records and order-linked direct costs | evidence, service, workflows, Compose and Operations add private receipts, category budgets, monthly spending, expected recurrence, card import, independent claim review and rejection reasons. Tests include encrypted read scope, repeats, amount and settlement checks and overpayment prevention. | PARTIALLY COMPLETE. Claims are entered by an authorised preparer. Direct employee self-service beyond that role, automatic scheduling, scanning and a hosted card feed remain unverified. |
| B13 · 2 · Contracts | Project labels and margin report | operations, workflows, report and Operations add customer, owner, period, currency, contract value, budget, costs, payment history, documents and status. The contract calculation matches `16. | IMPLEMENTED, EXTERNAL VERIFICATION PENDING. Verify historical exact-name matching and cost completeness with authorised operators before sign-off. |
| B14 · 3 · Employees | Existing employee directory, role invitations and separate external pay records | workforce, Workforce and migrations 0107–0108 add encrypted versioned profiles, suspension, offboarding, effective compensation, documents and history. Tests check permissions, stale versions and absence of automatic membership. | PARTIALLY COMPLETE. Review role removal and employee lifecycle together. No automatic login grant or revocation occurs. |
| B14 · 3 · Payroll | Monthly manual payroll and payment vouchers | workforce, Workforce, Document and 0107–0108 add elective cycles, funds check, independent approval, status by employee, one eligible claim per row, payslips, test results and CSV export. Integration tests cover employee scope, insufficient test funds, duplicates, mixed outcomes, pending transfers and retry. | PARTIALLY COMPLETE. Review statutory inputs, multiple claims per employee and real funding source reconciliation. No live execution. |
| B15 · 3 · Commissions | Collection-based rate on sales | Workforce shows an employee statement and preserves effective commission terms. The test payroll accepts an independently reviewed commission amount. | PARTIALLY COMPLETE. Build fixed, tiered and profit rules, assignment, eligibility, refunds, reversals, approval, unique allocation to payroll and reconciliation. No automatic settlement. |
| B16–B17 · 3 · Approval and payouts | Gated financial services and team roles | operations and workforce use two actors for payees and batch approvals. Test rows are separate from recorded payments. Tests cover rejected self-approval and retries. | PARTIALLY COMPLETE. General batch payouts, approval thresholds, card programme controls and bank verification remain. Live settlement is BLOCKED BY EXTERNAL DEPENDENCY. |
| CAC 1–16 · 2 and 3 | Registration centre, officer workflows, assignments, secure files, private messages, test checkout and refund state | Registration suites rerun against the expanded schema. No new CAC implementation in this checkpoint. See 20–24 for the existing scope. | PARTIALLY COMPLETE. Retain corrections, complaint, certificate, officer and access acceptance on the checklist. Official filing and identity upgrades require approved provider evidence. |

## Calculation examples and controls

1. **Hotel fit-out.** Sales after discounts and before tax are ₦2,000,000. Deduct ₦1,200,000 in stock and ₦100,000 delivery for ₦700,000 gross profit and 35% margin. Earned commission is 5% of eligible collected sales, or ₦100,000. Other expenses are ₦50,000. Contribution is **₦550,000**. Cost of ₦1,450,000 leaves ₦150,000 in a ₦1,600,000 budget. Open or incomplete results are estimates. A project uses the existing exact label, business, customer and currency. Capital spend and payroll are excluded.
2. **Warehouse reconciliation.** Main stock equals total stock less all satellite locations. Sales and supplier returns consume eligible main stock. Transfer goods back first if needed. Reserving a unit protects it against damage, transfers and negative count corrections. Transfers preserve total value. Receipts add discounted net cost and removals use weighted-average minor units. An opt-in shortage records unfilled demand separately. It does not manufacture stock or permit negative units.
3. **Supplier credit.** Three units at 2,000 minor units give 6,000. Returning one and recording a 2,000 credit leaves 4,000 payable. The original bill total still matches 6,000. Rejecting and rematching retains the earlier record. Reversing the 4,000 payment reopens the purchase and restores the 4,000 payable. References and movement IDs prevent duplicate decisions. Paid and tax differences require separate review.
4. **Card expense.** Require a settled same-business charge, currency, amount and provider reference. Recheck status and date at approval. A single external voucher brings the payable to zero. Additional payment and normal reversal are rejected. Use a common source reference when recording manual expenses. A different unsupported or missing reference cannot reliably identify the same purchase. Record transfers in their own workflow and stock through procurement.
5. **Test payroll.** The database fixture uses three net amounts of 110,000 minor units and a 2,500 reimbursement for one employee. Total test funds required are 332,500 minor units. The card fails, the wallet confirms and the bank transfer waits. Confirm the transfer separately and retry the failed card. Resending success or retrying a pending transfer is rejected. The final paid field stays zero on all three test payslips. A claim remains available for an external receipt after the simulation. The separate visual example uses ₦220,000 per employee to show the same three states.

## Operating instructions

Use the cleared lab and fictional information only. See 05–15 for schema, access, migration and rollback, security, provider boundaries and user steps. Existing `BUSINESS_BOOKS`, `DATABASE_URL` and `PII_MASTER_KEY` are used. No new provider secret is required. The existing simulation policy checks `APP_ENV`, `NODE_ENV`, `ENABLE_MOCKS`, `VERCEL` and `VERCEL_ENV`. Keep `KONEK_PROVIDER_DISABLED` and `KONEK_PROGRAMME_REVOKED` safeguards. The payment test also requires database `konek_synthetic`, role `konek_fixture`, a local socket and no listening address. Do not reproduce the lab identity in a shared environment.

The Books route returns private, non-cacheable data. Ordinary commands use workspace access checks and existing idempotency boundaries. Stock uses a version and reference. Claims use receipt evidence, a manager decision and a distinct finance decision. New matched orders use line receipts, supplier reference and original gross total. Historical unmatched orders keep their original receipt and bill actions. A pending test result requires explicit resolution. Review compensation and active beneficiaries again before executing a row.

**No deployment approval.** Before a shared release obtain independent decisions, incident clearance, verified backup restoration, encryption compatibility, least-privilege grants and hosted multi-role acceptance. Test the previously encrypted data without recording secret values. Older readers do not understand these new balances or test states. Pause writes and preserve the ledger before recovery. Refer to 13 for the rollback procedure.

## Master workflow cross-check

The following records the available evidence for section 35. Each row distinguishes tested controls from acceptance that still depends on the environment or a provider.

| Workflow | What the local checks establish | Remaining work |
|---|---|---|
| 1 · Service sales | Quotation response, conversion, partial allocation, outstanding amount, receipt and statement calculations are covered across tests. | Rehearse the complete signed-in journey with real roles and approved delivery. |
| 2 · Hospitality | A dedicated service test starts with a made-to-order product at zero stock, accepts a quotation and collects ₦1.4m. A separate standalone supplier bill of ₦1.2m receives independent test approval before receipt of goods. Simulating the wallet payment does not alter the payable. Delivery costs ₦100,000. The last ₦600,000 clears receivables. Gross profit is ₦700,000 and contribution is ₦600,000 after commission. Adding another ₦50,000 of project expenses gives the separate ₦550,000 checkpoint above. | New matched orders deliberately require all receipts before final bill approval. Pre-receipt approval was exercised on the compatible standalone service path. Do not treat it as approval to bypass matching. |
| 3 · Inventory | Weighted pool, receipts, dispatch, reservations, idempotency, transfers, counts, damage, credits, replacements, rejections and paid balances tested. | Reconcile real opening quantities and warehouse records under an authorised role. |
| 4 · Payroll | Employment, compensation, verified synthetic reference, approval, single retry, unknown outcomes, reconciliation, report fields and payslip status are covered across service and browser checks. | Complete hosted document review, statutory and source approval and live settlement. |
| 5 · Expenses | A preparer files a claim, a manager reviews encrypted evidence and finance approves. Wrong employee, repeated reimbursement and an additional payment on a settled charge are rejected. | Review employee self-service permissions, real feeds and file lifecycle. |
| 6 · Multiple businesses | Workspace isolation, revoked membership, scoped requests, role-specific visibility, offline errors and expired sessions covered. | Exercise branch-restricted roles in a hosted browser. |
| 7 · International | Currency segregation is preserved. | Confirmed foreign settlement, external fees and actual conversions require provider clearance. |
| 8–9 · Recurrence and reversals | Existing invoice timing, consent, deduplication, retry, reversal and receipt checks rerun. A pre-bill credit and its later payment reversal preserve the supplier balance. | External event, delivery and job acceptance remain open. |
| 10–12 · Administration and registration | Existing admin and registration tests exercised assignment, scope, pricing versions, private documents, test checkout and refunds. The browser rendered customer and officer screens. | Complete officer, complaint, correction and certificate journeys. Verify both identity paths before any approved account-name change. |

## Verification method

The isolated service and route tests used disposable records. The separate offline Chrome companion loaded the application components and compiled styles with synthetic responses. It had no access to the application database, external documents or network. It checked 320, 390, 768 and 1440 pixel layouts, sales, customer edits, collection and reversal controls, composition forms, approvals, registration and the new operations panels. Browser actions were checked against their outgoing commands. This is separate from an end-to-end login against a running service.

After adding direct purchase history, the targeted browser run opened the order, matching bill and recorded payment. It also checked a valid month-end, calculation inputs, an employee-specific claim, the test CSV and the single-row retry. Both browser runs ended successfully. The sandbox denied a background Google Updater service registration and Chrome logged a closing diagnostic pipe. Those events were outside the application assertions. The sandbox rules were unchanged.

## Results

- 514 automated cases passed. There were 314 unit tests across 63 files and 200 database tests across 36 files. The additional hospitality test brings the Books service total to 53. No failures remained in these suites.
- The upgrade from populated 0090 to 0108 and no-op replay passed. Synthetic database checks reported no duplicate settlements, negative wallets, currency differences, unbalanced journal groups or cache discrepancies.
- Separate TypeScript and lint checks, the production build with 319 generated pages and 51 compiled financial denials passed. Disabled Books, registration and invoice review requests were also checked.
- For the personal, business and admin regression breakdown see [12](12-testing-report.md). Hosted acceptance, independent release evidence, backup restoration and encryption compatibility remain open.

## Next handoff

Continue from `codex/business-milestones`. Start with the commission rules and eligibility in section 19. Keep the independent payment approvals, refund and reversal adjustments, uniqueness of allocations, cancelled runs, commission carry-forward and per-employee visibility in the tests. Preserve the separate manual payment path. Test outstanding supplier, claims and registration edge cases alongside that work. Resolve a changed beneficiary or compensation after a failed approved row under controlled review. Do not re-submit a prior success or treat a blocked payment as settled.

## Visual evidence

The offline gallery beside the checkout is `outputs/Konek-Business-Preview-0108/index.html`. It contains 44 views and 232 images. The gallery check decoded all 232, exercised the six workflow shortcuts and checked 320, 390 and 1440 pixel layouts. The corresponding ZIP passed integrity and file comparison checks. These files remain local outside the repository. SHA-256 for the ZIP is `42ebaebc6cf8b87da9945e1eeea130c6f9afa4b4dfa036d4223e4764c7107da6`.

## Exact change list

All 22 changed application and migration files match the isolated source byte for byte. The separate private engineering log in `docs/engineering-progress.md` is ignored by Git. Local lab tools and captures are outside this checkout.

### Created

- `db/migrations/0107_business_operations.sql`
- `db/migrations/0108_workforce_cycles.sql`
- `docs/konek-business/25-operations-and-payroll.md`
- `src/app/business/books/Operations.tsx`
- `src/app/business/books/Workforce.tsx`
- `src/lib/books/evidence.ts`
- `src/lib/books/inputs.ts`
- `src/lib/books/operations.ts`
- `src/lib/books/workflows.ts`
- `src/lib/books/workforce.ts`

### Modified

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
- `src/app/business/books/Books.tsx`
- `src/app/business/books/Compose.tsx`
- `src/app/business/books/CustomerRecords.tsx`
- `src/app/business/books/Document.tsx`
- `src/app/business/books/Orders.tsx`
- `src/app/business/books/books.css`
- `src/lib/books/books.integration.test.ts`
- `src/lib/books/customerRecords.ts`
- `src/lib/books/fulfilment.ts`
- `src/lib/books/model.ts`
- `src/lib/books/report.ts`
- `src/lib/books/service.ts`
