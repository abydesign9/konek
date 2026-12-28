# Feature completion matrix

27 December 2026. Status applies to the scope named in each row. B means the common files under src/lib/books, src/app/business/books and src/app/api/business/books/route.ts, with migration 0090 and the GET/POST contract in 06. Q adds src/app/review-quote, src/app/api/review-quote and src/lib/books/quote.ts. A adds src/lib/books/admin.ts and the admin books route and BookAccess. C uses migration 0089 and CAC files listed in 18. A dash means no new implementation. T denotes the focused integration suite, U arithmetic tests, W browser tests, G regression tests. See 12 for exact evidence. Rows without a provider requirement need no external credential for the described internal work.

|ID|Priority|Feature|At baseline|Current status|Code, data, API and screen|Evidence|Dependencies and remaining work|
|---|---|---|---|---|---|---|---|
|B01|0|Loading and workspace selection|Unbounded loading|PARTIALLY COMPLETE|WorkspaceSwitcher, OverviewClient, workspace and me routes|G,W|Test intermittent network and session expiry|
|B02|0|Business registration|Pending staged change|IMPLEMENTED, EXTERNAL VERIFICATION PENDING|C, BusinessStart, Registration, RegistrationCheck|W,G|Official filing, authority verification and KYB decision remain separate|
|B03|0|Business isolation|Existing team checks|COMPLETE AND VERIFIED|B, company keys and per-command checks|T cross-company and removal|Limited to books requests|
|B04|1|Customers and statements|No books directory|PARTIALLY COMPLETE|B, contacts, Contacts and statements|W persisted balance|See B04 update below|
|B05|1|Quotes|Missing lifecycle|PARTIALLY COMPLETE|B+Q, documents, Sales, private response|W,T one decision and conversion|Attachments and additional billing stages remain|
|B06|1|Invoices|Existing gated commerce|PARTIALLY COMPLETE|B, documents, Sales, A4 templates|U,T,W|See B06 update below|
|B07|1|Manual partial payment and reversal|No external books|COMPLETE AND VERIFIED|B, payments, receipts and reversal|T retry, overpayment, reversal, W receipt|Manual records only|
|B08|1|Recurring billing and reminders|Separate commerce reminders|PARTIALLY COMPLETE|B, cycle and series on documents, document actions|T concurrency and schedule|Manual generation, consented test dispatch only|
|B09|2|Orders and delivery|No linked order book|PARTIALLY COMPLETE|B, delivery state, invoice actions|T stock delivery|Dedicated orders, staged dispatch, returns|
|B10|2|Inventory|Missing|PARTIALLY COMPLETE|B, items and movements, Inventory|T weighted stock, W service|Warehouses, units, transfers and physical counts|
|B11|2|Suppliers and payables|Payout vendors only|PARTIALLY COMPLETE|B, contacts and documents, Purchases|T PO, receipt, bill|Part receipts, returns and reconciliation with beneficiaries|
|B12|2|Expenses|No external ledger|PARTIALLY COMPLETE|B, documents, Expenses|T approved project costs|Evidence upload, employee submission and multilevel review|
|B13|2|Projects|Missing|PARTIALLY COMPLETE|B, branch and project fields, Reports|T hotel example|Formal project budgets and cost allocations|
|B14|3|Employees and payroll|Employees and distribution module|PARTIALLY COMPLETE|B · Workforce, Document, workforce, 0107–0109|T and W · mixed test payroll, dates, allocations, claims|Live funding, signed-in payroll acceptance, reviewed statutory inputs|
|B15|3|Commission|Agent systems separate|PARTIALLY COMPLETE|B · PeoplePayments, incentive, settlements, 0109|U and T · collection basis, revisions, splits, single allocation|Historical adjustments below previously paid amounts need manual review. No live payout.|
|B16|3|Business accounts and international settlement|Existing gates|BLOCKED BY EXTERNAL DEPENDENCY|Existing business accounts, wallet and payments. B adds simulated outgoing rows only.|W · currency displays. T · isolated instruments.|Authorised provider and settlement evidence for each supported market|
|B17|3|Bulk payments and beneficiaries|Existing restricted services|PARTIALLY COMPLETE|B · PeoplePayments, settlements, 0109|T · 20 rows, 18 successes, 1 failure, 1 pending, 22 events after recovery|Real account validation, provider fees and settlement|
|B18|3|Card issuance|Existing restricted adapters|BLOCKED BY EXTERNAL DEPENDENCY|Existing cards API, card desk and expense import|G · synthetic lifecycle tests. W · privacy and masking.|Issuer programme approval, hosted sensitive fields, capability checks|
|B19|4|Branches and departments|Employee departments|PARTIALLY COMPLETE|B · ControlCentre, oversight, 0110–0111|T · owner checks, archive, private preferences and balanced expense splits|Scoped delegated branch permissions and warehouse linkage|
|B20|4|Independent review|Existing team permissions|PARTIALLY COMPLETE|B · settlements, workforce, 0109 and staff route grants|U and T · revoked reviewer, policy change, second signer, maker exclusion|Exhaustive role, department and source-specific policies outside test payroll and batches|
|B21|4|Analytics and reconciliation|Commerce and wallet activity|PARTIALLY COMPLETE|B · ControlCentre, intelligence, report, oversight, 0110|U and T · partial dispatch, reversals, periods, statement differences|Provider settlement files, historical close, external operating acceptance|
|B22|4|Pause and independently restore books|Missing|COMPLETE AND VERIFIED|A · access controls, audited counts, AdminConsole, navigation|U and T · staff grants, independent restoration, aggregate summary|Signed-in lifecycle check on deployed environment remains separate|
|B23|4|Communications|Existing notifications|PARTIALLY COMPLETE|B · ControlCentre, intelligence, oversight, 0110–0111|U and T · deduplication, read status, private member preferences|Persistent delivery archive, templates, retries and approved outbound channels|
|B24|5|Subscription billing for books|Existing business billing|NOT STARTED|No new subscription charges|—|Plan limits, upgrade lifecycle and billing approval|
|B25|5|Public developer API for books|Existing v1 API elsewhere|NOT STARTED|Internal session routes only|—|Scoped credentials, schemas, signed webhooks|
|B26|5|Security and scalability|Existing session and middleware|PARTIALLY COMPLETE|B+A+Q, private schema and role checks|T,G|Data minimisation, server pagination, load and accessibility testing|
|B27|—|Ecommerce, storefronts and lending|Outside scope|INTENTIONALLY EXCLUDED|—|—|Excluded by brief|

## Continuation supplement · supersedes the corresponding gaps above

|ID|Priority|Original status|Current status|Files, data, API and interface|Verification and open work|
|---|---|---|---|---|---|
|B01|0|Initial fetch timeout only|PARTIALLY COMPLETE|workspaceClient, WorkspaceSwitcher, scopedFetch, middleware, login, layout and OverviewClient. No schema or route contract change.|10 new unit cases. Check actual signed-in navigation and cross-tab behaviour.|
|B01a|0|Mixed naming, no sales entry|PARTIALLY COMPLETE|Business and quotation copy, public Business page and support form. Existing support API and data.|Check signed-in support submission with a synthetic test inbox. No sender configured.|
|B04|1|Create, archive and statements|PARTIALLY COMPLETE|0091, books service, model, contacts, Books, Contacts and Compose. POST editContact and importCustomers. Filtered export, customer profile, new invoice and quote actions.|Contact unit and integration cases. Merge, attachments, tax identifiers and assignment pending.|
|B05|1|One decision, no revisions|PARTIALLY COMPLETE|Books, Compose, service, books.integration.test. POST reviseQuote uses the existing document source key. No new table.|Revision concurrency and snapshots passed. Deposit and balance invoices are now supported for services. Attachments and the full buyer browser journey remain open.|

## Verified service billing scope · 27 December

|ID|Priority|At previous checkpoint|Current status|Implementation and evidence|Remaining scope|
|---|---|---|---|---|---|
|B05|1|Quote race tests pending|PARTIALLY COMPLETE|Both revision and buyer race tests passed. Existing source relationships preserve prior documents.|Buyer browser journey with the new revision, attachments and order conversion.|
|B06|1|Single conversion only|PARTIALLY COMPLETE|Migration 0093, stages.ts, math.ts, report.ts, model.ts, service.ts and Document.tsx. splitQuote issues deposit and balance in one transaction. Unit and integration tests cover rounding, race, retry and reversal.|Two service stages only. Credit notes, online settlement and additional milestones remain open.|
|B08|1|Monthly only|PARTIALLY COMPLETE|Migration 0092, recurrence.ts, service.ts, model.ts, Books.tsx and Document.tsx. Interval, end and generation history tested, including leap days, stale retries and archived customers.|Manual generation. Automated scheduling, consent-aware reminder delivery and failure history remain open.|

## Current scope through 0098 · supersedes earlier partial-work lists

|ID|Priority|Feature and previous gap|Status|Implementation and checks|Remaining|
|---|---|---|---|---|---|
|B04|1|Customer files, assignment and duplicates|PARTIALLY COMPLETE|0096, 0098, Books customerRecords, CustomerRecords, Compose and Contacts. Customer roles, stale revisions, attachments, alias history and employee assignment.|Signed-in browser verification, file scanning and retention review.|
|B06|1|Invoice credit and correction controls|PARTIALLY COMPLETE|0094, balances, report, CreditNotes, Document and Books command. Balance race, reversal and receipt preservation.|Separate refund and replacement-invoice workflows, broader tax review.|
|B07|1|Invoice-specific collection|PARTIALLY COMPLETE|0095, review-invoice, collection and Collections. Revocation, expiry, dispute and receipt privacy.|Approved checkout and settlement are unavailable.|
|B08|1|Scheduled reminders|PARTIALLY COMPLETE|0095, cron tick, collection and Collections. Opt-in, duplicate suppression and stopping conditions.|Only simulated in-app delivery. No external sender or missed-day recovery.|
|CAC01–16|0|Managed registration replacing portal-first preparation|PARTIALLY COMPLETE|0097, both registration routes and screens, service, model and tests. Per-section breakdown in 20.|Operational, security and provider dependencies in 16 and 20.|

## 27 December 2026 · 0099

B06–B08 and CAC 1–16 remain PARTIALLY COMPLETE for the full brief. Simulations and internal workflow coverage do not establish external settlement, legal registration or banking approval. Report 21 records the changed scope, limits and section references.


## 27 December 2026 · Billing through 0101

| ID | Priority | Previous coverage | Current status | Changes and evidence | Remaining |
|---|---|---|---|---|---|
| B05 | 1 | Single conversion or deposit pair | PARTIALLY COMPLETE | 0100, Books service, stages and milestone UI. Accepted quotations convert to 2–12 named service invoices. Concurrent conversion and retry checks. | Attachments and order conversion. |
| B06 | 1 | 3 templates and basic fields | PARTIALLY COMPLETE | Compose, Document, templates and buyer projection. Added line descriptions, customer PO, payment and delivery terms and owner footer. Tested 50-line prints. | Logo, signature, replacement and refund workflows. |
| B07 | 1 | Private invoice and simulated checkout | PARTIALLY COMPLETE | Private receipt printing, stage context and protection from simulated print entries. Signed session route tests. | Approved provider and remote end-to-end evidence. |
| B08 | 1 | Manual cycles and reminder events | PARTIALLY COMPLETE | 0101, Books and Document. Immutable due-cycle failure reasons, retry and links to recovered invoices. | Automated generation, outage handling and missed-day reminders. |
| CAC 1–16 | 0–5 | See report 21 | PARTIALLY COMPLETE | No CAC workflow changes. Existing service and route tests rerun. | Official filing and financial provider acceptance remain separate. |

Report 22 contains the source manifest, evidence and acceptance boundaries.

## 27 December 2026 · Billing and development checkout through 0104

| Feature | Priority | Before | Current status | Evidence and next boundary |
|---|---|---|---|---|
| B05 · quotation attachments | 1 | No draft file workflow | PARTIALLY COMPLETE | 0103, QuoteFiles, buyer projection, encrypted read and withdrawal checks. Shared binaries and order conversion remain open. |
| B06 · identity and corrections | 1 | Templates and footer with no replacement action | PARTIALLY COMPLETE | 0102–0103, Branding, Compose, Document and service. Concurrent replacement and frozen branding checks. No verified digital signing or linked invoice replacement. |
| B07 · refund records | 1 | Credit and receipt reversal only | PARTIALLY COMPLETE | 0102, Refunds, CreditNotes, Review and buyer receipt. Full and partial returns, redaction and race tests. External money movement excluded. |
| B07 · test checkout | 1 | Immediate wallet simulation | PARTIALLY COMPLETE | 0104, development adapters and per-tester invoice events. Card, delayed transfer, replay and reversal checks. No provider acceptance. |
| B08 · missed reminders | 1 | Exact date only | PARTIALLY COMPLETE | 0104, collection service and history. Consent, latest date and three-day boundary tests. Synthetic dispatch only. |
| CAC 7 · payment instruments | 1 | Outcome selector | PARTIALLY COMPLETE | Shared adapters, Application and signed registration tests. Pending bank transfer still requires finance. No official fee collection. |

Report 23 links the changed paths, API contracts, security checks, remaining dependencies and test evidence. All other feature rows retain their previous status.

## 28 December 2026 · Billing and sales orders through 0106

The table in [24](24-orders-and-invoice-lifecycle.md) supersedes older open-item lists for B04–B11 and CAC 5. B07 manual receipt controls retain their verified status. Guest simulation and provider settlement are separate scopes. The new work leaves B12–B13 at their prior partial status.

B09, B12 and B13 update. Orders include assigned salesperson, linked direct expenses, gross profit, earned commission and contribution after delivery. A database test compared project and order results, withheld staff fields from the customer and rejected mismatched expenses. Employee claims, recurring costs, evidence uploads, full budgets and contract allocation remain open.

## 28 December 2026 · Operations and payroll through 0108

Report 25 supersedes the earlier B09–B17 rows for this checkpoint. It records prior scope, changes, local evidence and remaining dependencies by feature. External payroll, supplier payouts and identity upgrades have no live sign-off.

[Open the current feature checklist](25-operations-and-payroll.md#feature-checklist).

## 28 December 2026 · Portal design checkpoint

The V10.3 update applies to Business and Admin. [The per-screen register](26-handoff-coverage.csv) and [the 52-case register](26-review-cases.csv) separate shared design work, captured views, outstanding checks and excluded customer screens.

28 December 2026 · The local status of B14–B23 is detailed in [People, payments and reporting](27-people-payments-reporting.md). Tests and simulations do not certify a live integration.

## 28 December 2026 · Business and Admin through 0115

[Report 28](28-business-admin-acceptance.md) updates B14–B23. Payroll imports, test releases, approval conditions and membership restrictions now have additional evidence. Branch-specific exports, remaining stock cancellation, invoice follow-up, registration and staff access are covered in the report. Keep the external dependencies and the open scenarios in [the review register](26-review-cases.csv) visible. No issuer programme, settlement or live notifications were enabled.

## 28 December 2026 · Admin review through 0117

[Report 29](29-admin-review-and-follow-up.md) updates the evidence for B15 and B20–B23 with agent commission review, identity and content snapshots, test campaign scheduling, pending address proof and a simulated referral adjustment. The remaining work is listed by master section.
