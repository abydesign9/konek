# People, payments and reporting

28 December 2026 · Raviion V10.3 · Local Business and Admin development · Base `a6143c7` on `codex/business-milestones`

## Release status

Test workspace only. The Business and Admin source was edited in the existing VS Code checkout. No Personal pages, public invoice or quotation pages, credentials, provider addresses, production records, deployment settings or release switches changed. No remote push or Vercel release. Prior incident evidence, key recovery verification and independent release checks stay open. A successful local build cannot clear them.

The consolidated Konek Business and CAC master brief and the V10.3 destination and scenario registers govern this pass. The portal design is scoped to Business and Admin. The original [screen register](26-handoff-coverage.csv) and [case register](26-review-cases.csv) retain the supplied identifiers. A related capture means the implementation was rendered. It does not certify visual parity or every transition.

## Priority 3 · people and payments

| Master area | Local implementation and reproduction | Still requiring evidence or work |
| --- | --- | --- |
| Section 17 · Employee management | Retain separate employee records and team invitations. People → Payroll contains employment status, dated compensation, private documents and profile history. Employee records do not grant login access. | Validate the complete joiner, mover and leaver journey with real authorised operator roles. Suspension of employment does not revoke an unrelated login. |
| Section 18 · Calculations | Use monthly, weekly, biweekly or custom periods. Select active staff with effective terms and approved test beneficiaries. Add allowances, other incentives, bonus, overtime, reviewed deductions, employer amounts, approved invoice commissions and now multiple employee claims. Payroll keeps the component amounts and claims on its payslip. | Statutory amounts are manually reviewed. No tax, pension or legal rules are assumed. |
| Section 18 · Execution | Submit and approve with separate users. Salary dates, available simulated funds, current membership, compensation, invoice entitlement and outstanding claims are rechecked. Test card, transfer and wallet outcomes stay separate from manual external payroll. Pending transfers can only be resolved. A previously approved cycle can be cancelled before the first attempt. | Live funding, account verification and bank settlement require separate authorised integrations. The available amount is an input to the lab. |
| Section 19 · Commissions | People → Commissions. Assign one invoice rule with up to 30 staff shares totalling 100%. Fixed, rate, gross profit with entered cost, target and marginal tier rules support invoice, collection or full-payment timing. Optional eligible item or service, customer, discount, tax, deposit and delivery choices. Statements show earned, residual, reserved and paid amounts, dates and review history. | Thresholds are per invoice. Cross-period quotas, reusable team rule sets and recovery of excess after a paid adjustment remain open. A discrepancy is flagged. It cannot debit a worker. |
| Section 20 · Business accounts | Preserve the existing workspace account, statement and currency routes and existing provider gates. Simulated payment references and instructions stay in the Books test records. | No new provider coverage, international payout, currency conversion, source balance guarantee or bank access is implied. |
| Section 21 · Beneficiaries and bulk payments | Use approved test employee or supplier labels. Download the CSV header, enter unique references, preview fees and debit, submit for independent review, and run eligible rows only. A saved batch can supply the next recipient group with blank references. Search by status, export and inspect each result. | The import is deliberately strict, up to 200 plain comma-separated rows. Duplicate beneficiary, category and amount combinations are rejected. Provider verification and real bank fees are outside this test. |
| Section 22 · Business cards | Existing supported programme controls, masked card views, transaction history, employee assignment, expense import, receipt evidence and sandbox lifecycle checks were retained. | No simulated card number, new issuer, sensitive credential storage or unsupported issuer controls. Daily, weekly and merchant restrictions require programme-specific validation. |
| Section 24 · Approvals | Bulk payments → Approval limits. A maker cannot sign their own payroll or batch. One reviewer is required below the threshold and two distinct reviewers at or above it. Changing the currency policy requires renewed approvals. Removed reviewers cannot authorise execution. Retry, cancellation and adjustment decisions require evidence where indicated. | The new limits cover payroll cycles and bulk batches. No general-purpose override for super admins. Branch, department and payment-source delegation plus the wider role matrix still require separate review. |
| Section 15 and Section 18 · Claims | An employee’s approved unpaid expenses can be reserved together on a salary line. The legacy single-claim input remains valid. Duplicate IDs, a different employee or currency, a second reservation and a changed balance are rejected. Cancelled pre-execution payroll releases the reservation. | Employee self-service without a suitable application role and real reimbursement execution are outside this pass. |

## Priority 4 · reporting and administration

| Master area | Local implementation and reproduction | Still requiring evidence or work |
| --- | --- | --- |
| Section 23 · Branch management | Business books → Organisation. Owner-created units, manager attribution and versioned archive or restoration. Active names appear in the document editor. My branch preferences save layout and branch alert choices per member and business. | Manager attribution confers no access. History still relies on exact names. No automatic inventory remapping or delegation across branches. |
| Section 23 · Departments | Active departments and cost centres appear in expense splits. Review is blocked when a split is incomplete, above the total or repeated. The server independently checks names and integer amounts. | Incomplete entries remain on the current form only. No automatic cross-branch accounting transfers. |
| Section 25 · Analytics | Reports → Analytics. Trailing 7 and 30 days, month, quarter, year or custom dates, an equal-length preceding period, currency, employee, customer or supplier, department and branch. Check sales, gross profit, contribution, cash and source records. | This is a management view. It marks revenue with missing linked cost evidence as estimated. Complete business books and an authorised close remain necessary for final profit. |
| Section 25 · Financial reports | Issued cohorts use the current document outcome. Recognise delivered units on partial shipment and defer remaining lines and ancillary charges. Dated cash uses actual payments, reversals and refunds in the chosen period. No exchange-rate assumption or cross-currency addition. | No restated historical close or audited financial statements. Current ageing uses today and the selected issue cohort. Current stock is company-wide for the chosen currency. |
| Section 25 · Business reports | Customer, supplier, employee, branch, product, service, month, department and expense breakdowns. Select a group to inspect records. CSV, Excel-compatible SpreadsheetML XML and print use the same selected rows. The browser print dialogue offers PDF. | The workbook is an XML spreadsheet. Native XLSX, automatic slide packages and a provider-generated bank statement are not offered here. |
| Section 26 · Reconciliation | Bulk payments → Reconciliation. Compare test statement evidence by currency, direction, reference and amount. Separate matched, unmatched, partial, duplicate and reversed comparisons from independent investigation and resolution. Link pending and failed instructions to their owning flows. | No provider feed or automatic correcting entries. Resolving a review never confirms a payment. |
| Section 28 · Notifications | Business books → Notifications. Current record events produce in-app notices for sales, payments, expenses, payroll, cards, approvals, inventory and bills. Member-specific preferences, read status and duplicate suppression. | Current-state notices retain up to 1,000 read keys. No complete delivery archive, automated retries, template engine, outbound messages or customer communication. |
| Section 29 · Administrative controls | The existing operations centre requests only permitted queues. Filter businesses by name and verification state. Independent staff holding both Books management and business approval grants can inspect audited counts and pause or independently restore entries. Six sensitive GET routes and sixteen staff pages received additional checks. | A complete live role-by-role audit, broader configuration approvals, case reassignment, provider evidence and platform revenue reconciliation remain separate. There is no direct balance editor. |

## Data, adapters and operational controls

- Apply migrations 0109, 0110 and 0111 in order through the existing guarded runner. New tables are company-scoped with RLS enabled and public grants revoked. Approval history, statement evidence, policy revisions and payment outcomes have immutable event protections. No user account or original payment record is reseeded.
- All new Business operations use the existing scoped Books API and request idempotency. New commands are `commissionRule`, `commissionReview`, `limitRule`, `submitBatch`, `batchReview`, `batchRun`, `batchCancel`, `saveUnit`, `branchView`, `inbox`, `statementLine` and `resolveException`. Existing `payCycle` accepts optional approved award IDs and claims. Staff counts use the existing business Books GET route. No new public route or secret is needed.
- Settlement and statement commands require the existing simulation gate, `BUSINESS_BOOKS`, the synthetic database and fixture role, a Unix socket and no listening addresses. Payroll and registration continue to require their existing encryption and feature settings. No environment values are recorded here.
- The simulation uses only the existing development adapters. Wallet has no test fee, card is 1% per row and a bank transfer has a 25.00 example fee in the selected currency. These constants demonstrate fees and are not provider prices. Bulk category labels do not settle the associated accounting document or post a real debit. Reuse a group only after entering new references.
- Do not send a pending transfer again. Reconcile the original reference. A failed row requires the expected revision and a reason for retry. A confirmed row is terminal. Statement investigation is an evidence trail, separate from transaction processing.
- If a regression occurs, stop this simulation and retain its evidence. For a lab reset, recreate only the disposable fixture through the established recovery process. For a persistent environment, keep the additive schema and history. Do not drop financial records or deploy the base revision without reviewing schema compatibility and the separate release controls.

## File register

Relative to the Konek checkout. This excludes the local lab harness, synthetic preview files and progress documents.

- `db/migrations/0109_books_settlement_controls.sql`
- `db/migrations/0110_books_reporting.sql`
- `db/migrations/0111_books_branch_views.sql`
- `src/app/admin/AdminConsole.tsx`
- `src/app/admin/BookAccess.tsx`
- `src/app/admin/agent-program/page.tsx`
- `src/app/admin/agents/page.tsx`
- `src/app/admin/card-products/page.tsx`
- `src/app/admin/customers/page.tsx`
- `src/app/admin/financial-config/page.tsx`
- `src/app/admin/funding/page.tsx`
- `src/app/admin/kyc-config/page.tsx`
- `src/app/admin/kyc/page.tsx`
- `src/app/admin/marketplace/page.tsx`
- `src/app/admin/notifications/page.tsx`
- `src/app/admin/onboarding/page.tsx`
- `src/app/admin/pages/page.tsx`
- `src/app/admin/promotions/page.tsx`
- `src/app/admin/rates/page.tsx`
- `src/app/admin/referrals/page.tsx`
- `src/app/admin/users/UsersConsole.tsx`
- `src/app/admin/users/page.tsx`
- `src/app/api/admin/admin-users/route.ts`
- `src/app/api/admin/agents/route.ts`
- `src/app/api/admin/partners/route.ts`
- `src/app/api/admin/reconciliation-runs/route.ts`
- `src/app/api/admin/roles/route.ts`
- `src/app/api/admin/vendors/route.ts`
- `src/app/business/books/Books.tsx`
- `src/app/business/books/Compose.tsx`
- `src/app/business/books/ControlCentre.tsx`
- `src/app/business/books/Document.tsx`
- `src/app/business/books/PeoplePayments.tsx`
- `src/app/business/books/Workforce.tsx`
- `src/app/portal.css`
- `src/components/BusinessShell.tsx`
- `src/lib/admin/navigation.ts`
- `src/lib/admin/portalAccess.test.ts`
- `src/lib/admin/toolAccess.ts`
- `src/lib/books/admin.ts`
- `src/lib/books/books.integration.test.ts`
- `src/lib/books/incentive.ts`
- `src/lib/books/intelligence.test.ts`
- `src/lib/books/intelligence.ts`
- `src/lib/books/model.ts`
- `src/lib/books/operations.ts`
- `src/lib/books/oversight.ts`
- `src/lib/books/portal.test.ts`
- `src/lib/books/report.ts`
- `src/lib/books/service.ts`
- `src/lib/books/settlements.ts`
- `src/lib/books/workflows.ts`
- `src/lib/books/workforce.ts`

## Verification on 28 December 2026

| Check | Final observed outcome |
| --- | --- |
| Environment and source | The previously approved network-denied `konek-lab-02` and offline Chrome companion were used. All 1,072 source and migration files matched the VS Code checkout. 53 source, migration and test files changed. File-name and SHA-256 manifest digest `f4e0b8c4eb8e7536c2a2a7f3e5180ec275c2da724a766a36fdbd4034299cccd0`. |
| Schema | Fresh synthetic PostgreSQL applied 111 migrations and a no-op replay. The populated 0090 upgrade and replay through 0111 preserved the example customer, invoice, recurring cycle and receipt. No changes to any Vercel or original database. |
| Static checks | Standalone TypeScript with incremental mode disabled and separate Next lint passed. Lint found no warnings or errors on the final run. |
| Automated tests | 335 unit tests across 66 files and 206 database integration tests across 36 files passed. The previous unit failure was fixed by supplying the fixture’s missing unit directory. The full existing test collection was run in isolation. No Personal UI was edited. |
| Build and disabled configuration | Next production-mode build completed with 319 generated pages. Verification of the compiled output denied 51 financial POST requests, plus disabled Books GET/POST, registration and invoice-review paths. This is a local build. |
| Business and Admin browser checks | 24 existing views and 11 new or extended views at 320, 390, 820 and 1440 CSS pixels. No page-level horizontal overflow was detected. Tested the mobile drawers and Escape, navigation search, role-scoped queue requests, invoice filtering, 15 layouts, currency switching, card masking, a real 30-second privacy timeout, partial payment controls, reports and split validation. Multi-claim processing was tested at the database layer. |
| Export checks | On the same synthetic branch selection, the CSV, parsed XML workbook and print-media HTML included INV-000041 and excluded INV-000042. The test did not open a desktop spreadsheet application or submit a print job. |
| Preview evidence | `outputs/Raviion-V10.3-Business-Admin-111/index.html` and the sibling ZIP beside the checkout. 86 PNG captures across 50 sections, archive integrity verified. These are first-viewport renders from the application with a route shim, synthetic data and no network. No live sign-in or deployment claim. |

### Acceptance examples

- A ₦5,000,000 invoice at 5% earns ₦175,000 after a 70% receipt and leaves ₦75,000 potential. The database test rejects double allocation and a stale commission when a new receipt changes eligibility. Split calculations conserve the last kobo.
- The 20-entry batch preserved 18 successes, retried one confirmed failure and resolved one pending transfer. The final 20 confirmations required 22 events. Successful payments and stale revisions were rejected on retry. A changed approval limit and revoked reviewer each blocked execution.
- Three of ten units from a ₦950,000 sale recognise ₦285,000 of sales. Reserved units do not count. The separate stock test confirmed two units still reserved after dispatching one of three.
- The reporting example recognises ₦3,700,000 delivered sales less ₦1,800,000 operating expense. The resulting ₦1,900,000 contribution increased 18.75% from ₦1,600,000. The UI warns where delivered invoices have no linked cost evidence.
- A ₦420,000 opening receivable plus a ₦1 million invoice requesting ₦300,000 produced no receipt. After a confirmed ₦700,000 payment and a retry of the same command, one receipt remained, with ₦300,000 due on that invoice and ₦720,000 open overall.
- An incomplete ₦50,000 allocation remained on the form until the ₦5,000 gap was closed. Duplicate, excessive and short allocations failed at the service boundary. The final browser run also confirmed that the support view requested only the support queue. The two-business review filtered to a single verified result.

## Next session

The 310-state register now contains 49 related capture entries, 33 Admin shell and route checks, 11 Admin registration views awaiting state-specific review, 203 entries awaiting individual review, 10 excluded destinations and 4 package aids. The separate register of 52 scenarios records 3 verified local cases, 24 with partial evidence, 23 pending and 2 excluded. This is a coverage count, not a percentage complete.

1. Keep working in the same local branch. Use the current [feature matrix](17-feature-completion-matrix.md), [screen register](26-handoff-coverage.csv) and [case register](26-review-cases.csv). Review the explicit gaps above before calling either priority complete.
2. Prioritise role-specific payroll review, month rollover, beneficiary repair and policy scope. Check outstanding cases 7, 26, 39–42 and 51 in an approved signed-in test environment. Do not translate a prototype staff override into a bypass of independent review.
3. Continue Admin cases with actual test records for fee reconciliation, transaction disputes, release holds, staff access changes and the CAC correction and document-release journey. Preserve the blocked external services. No real filing, money movement or customer contact is authorised by a preview.
4. Revalidate release evidence and obtain the required independent decisions before any separate remote deployment. No production migrations, credential recovery or release actions were attempted in this pass.
