# Feature completion matrix

27 December 2026. Status applies to the scope named in each row. B means the common files under src/lib/books, src/app/business/books and src/app/api/business/books/route.ts, with migration 0090 and the GET/POST contract in 06. Q adds src/app/review-quote, src/app/api/review-quote and src/lib/books/quote.ts. A adds src/lib/books/admin.ts and the admin books route and BookAccess. C uses migration 0089 and CAC files listed in 18. A dash means no new implementation. T denotes the focused integration suite, U arithmetic tests, W browser tests, G regression tests. See 12 for exact evidence. Rows without a provider requirement need no external credential for the described internal work.

|ID|Priority|Feature|At baseline|Current status|Code, data, API and screen|Evidence|Dependencies and remaining work|
|---|---|---|---|---|---|---|---|
|B01|0|Loading and workspace selection|Unbounded loading|PARTIALLY COMPLETE|WorkspaceSwitcher, OverviewClient, workspace and me routes|G,W|Test intermittent network and session expiry|
|B02|0|Business registration|Pending staged change|IMPLEMENTED, EXTERNAL VERIFICATION PENDING|C, BusinessStart, Registration, RegistrationCheck|W,G|Official filing, authority verification and KYB decision remain separate|
|B03|0|Business isolation|Existing team checks|COMPLETE AND VERIFIED|B, company keys and per-command checks|T cross-company and removal|Limited to books requests|
|B04|1|Customers and statements|No books directory|PARTIALLY COMPLETE|B, contacts, Contacts and statements|W persisted balance|Contact merge and duplicate resolution|
|B05|1|Quotes|Missing lifecycle|PARTIALLY COMPLETE|B+Q, documents, Sales, private response|W,T one decision and conversion|Staged invoicing and attachments|
|B06|1|Invoices|Existing gated commerce|PARTIALLY COMPLETE|B, documents, Sales, A4 templates|U,T,W|Credit notes, invoice-specific online requests, configurable branding assets|
|B07|1|Manual partial payment and reversal|No external books|COMPLETE AND VERIFIED|B, payments, receipts and reversal|T retry, overpayment, reversal, W receipt|Manual records only|
|B08|1|Recurring billing and reminders|Separate commerce reminders|PARTIALLY COMPLETE|B, cycle and series on documents, document actions|T concurrency and schedule|Manual generation, monthly interval only, no automated sender|
|B09|2|Orders and delivery|No linked order book|PARTIALLY COMPLETE|B, delivery state, invoice actions|T stock delivery|Dedicated orders, staged dispatch, returns|
|B10|2|Inventory|Missing|PARTIALLY COMPLETE|B, items and movements, Inventory|T weighted stock, W service|Warehouses, units, transfers and physical counts|
|B11|2|Suppliers and payables|Payout vendors only|PARTIALLY COMPLETE|B, contacts and documents, Purchases|T PO, receipt, bill|Part receipts, returns and reconciliation with beneficiaries|
|B12|2|Expenses|No external ledger|PARTIALLY COMPLETE|B, documents, Expenses|T approved project costs|Evidence upload, employee submission and multilevel review|
|B13|2|Projects|Missing|PARTIALLY COMPLETE|B, branch and project fields, Reports|T hotel example|Formal project budgets and cost allocations|
|B14|3|Employees and payroll|Employees and distribution module|PARTIALLY COMPLETE|B, business_employees lookup, Payroll|T inactive worker, partial payment and uniqueness|Statutory rules, cycles and batch execution|
|B15|3|Commission|Agent systems separate|PARTIALLY COMPLETE|B, document calculation and Reports|U,T earned amounts|Plans, staff assignment and payment reconciliation|
|B16|3|Business accounts and international settlement|Existing gates|BLOCKED BY EXTERNAL DEPENDENCY|Existing commerce and wallet APIs preserved|G release gates|Approved account, collection, FX and payout provider|
|B17|3|Bulk payments and beneficiaries|Existing restricted services|PARTIALLY COMPLETE|Existing vendors and distribution routes, see 01|G|Salary batch reconciliation and provider verification|
|B18|3|Card issuance|Existing restricted adapters|BLOCKED BY EXTERNAL DEPENDENCY|Existing cards API and screens|G disabled service|Issuer approval and sandbox|
|B19|4|Branches and departments|Employee departments|PARTIALLY COMPLETE|B, reporting tags|G type checks|Formal branch records, permissions and transfers|
|B20|4|Independent review|Existing team permissions|PARTIALLY COMPLETE|B, pending state and Preferences|T self-approval denial|Amount thresholds, per-module and sequential reviews|
|B21|4|Analytics and reconciliation|Commerce and wallet activity|PARTIALLY COMPLETE|B, report.ts, Review, summary and CSV|T ageing, costs and reversal|Bank feed, posting-period views, drilldowns and ledger consolidation|
|B22|4|Pause and independently restore books|Missing|COMPLETE AND VERIFIED|A+B, config, audit_log, Business accounts|T access control and audit|Staff browser pause and self-restore refusal checked, independent restoration verified in T|
|B23|4|Communications|Existing notifications|PARTIALLY COMPLETE|B+Q, copy link and mail draft|W private link|Sender approvals and automated delivery|
|B24|5|Subscription billing for books|Existing business billing|NOT STARTED|No new subscription charges|—|Plan limits, upgrade lifecycle and billing approval|
|B25|5|Public developer API for books|Existing v1 API elsewhere|NOT STARTED|Internal session routes only|—|Scoped credentials, schemas, signed webhooks|
|B26|5|Security and scalability|Existing session and middleware|PARTIALLY COMPLETE|B+A+Q, private schema and role checks|T,G|Data minimisation, server pagination, load and accessibility testing|
|B27|—|Ecommerce, storefronts and lending|Outside scope|INTENTIONALLY EXCLUDED|—|—|Excluded by brief|
|V01|1|VTpass personal airtime|Only simulation|IMPLEMENTED, EXTERNAL VERIFICATION PENDING|0091, src/vendors/vtpass.ts, purchases and receipt status routes|Isolated transport tests|Live credentials, float and account verification|
