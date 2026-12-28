# Raviion V10.3 for Business and Admin

28 December 2026 · Local implementation · Branch `codex/business-milestones` · Parent `597e758`

## Scope

The owner limited this design change to the Business and staff portals. The existing application, staff dashboard, database and provider adapters remain in place. No deploy, push, new database, migration, real transaction, live sign-in or filing took place. This is an engineering checkpoint, not release clearance.

The design handoff describes 310 destinations and 52 scenarios. Destinations include related views, empty states, controls, shared screens and review aids. They do not correspond to 310 separate routes. The repository contains 15 Business page files and 38 Admin page files. The handoff’s two Personal entries, public buyer experience, generic recovery screens and marketing surfaces are outside this pass. The handoff uses **Ravion Business** and **Raviion Admin**. The existing logo is retained.

- [Screen coverage](26-handoff-coverage.csv) indexes every supplied destination. A source path is a starting point for inspection. A captured view can relate to more than one row. An existing route or a screenshot is insufficient to establish full parity.
- [Scenario register](26-review-cases.csv) lists every supplied review case and records the evidence available in this pass. No complete end-to-end scenario is signed off based on a rendering check.
- [Previous operations and payroll work](25-operations-and-payroll.md) records the existing capabilities through migration 0108. Its remaining safeguards continue to apply.

## Implemented in the existing application

| Area | Behaviour and evidence |
| --- | --- |
| Access | Login uses the existing allowlist of Business return paths. Signup uses its existing `next=/business` condition. Both use the split brand panel and compact mobile header. The staff page keeps its credentials, authenticator, help and enrolment paths. The default customer sign-in keeps its original story and copy. |
| Navigation | Both layouts import the portal design rules. Desktop rails collapse, mobile navigation uses a native modal with Escape, and menu search links to actual tools. Business search supports Cmd/Ctrl K. The active workspace comes from the workspace selector. Existing membership rechecks and workspace headers remain in force. |
| Business overview | The wallet uses existing balances, displays unreported pending and reserved values as unavailable, and keeps each account currency explicit. The first current card comes from the card service, with the previous card list as fallback only when no current card exists. The amount eye affects the two dashboard amounts. It leaves the financial statement readable. Full card reveal remains unavailable. |
| Business performance | Existing Books records drive 7, 30 and 90-day reporting. Delivered sales, expenses, estimated contribution and receivables stay distinct. Receivables use all dates. The item chart counts delivered invoices containing each item, once per invoice. It does not attribute the entire invoice value to every item. The overview also shows recent issued invoices. |
| Sales and contacts | Specific links open quotations, orders, invoice lists, a new invoice, suppliers, purchase orders, payroll, reports and preferences. The compact Sections menu retains other Books destinations. Status, document search, CSV and money values use the existing Books data. The record-payment picker focuses the external-payment form on a selected eligible invoice. It cannot post a payment by itself. Contact rows preserve supplier and customer actions in Business. |
| Invoice studio | Fifteen named layout choices share presentation rules with the private invoice view. An optional allowlisted value is stored in the existing document body. New invoices, draft saves and replacement invoices support it. Historical records with no layout keep their saved template. This change does not restyle public invoice links, authorise payments or alter tax and credit calculations. |
| Staff operations | The existing Admin layout passes the current staff role and grants to navigation. The guarded dashboard pages, action queues, CAC flags and audit links use the relevant navigation policy. Page and API access checks remain authoritative. The linked sales and fee components use the existing delivered NGN product report. Missing provider costs are disclosed. Reported fee revenue is gross. |
| Registration and cards | The setup banner, registration centre, masked card display and staff queue follow the portal styles. The registration submission confirmation and legal consent remain unchanged. The protected-details action in the test card desk explains the masked-only limitation. |

## Continuing safely

1. Start from this branch in the existing VS Code checkout. Keep the design rules within the portal boundaries. Preserve the Personal story, workspace selection, buyer surfaces and global styles.
2. Use the screen register to inspect outstanding individual layouts. Prioritise branch and workspace selection, the Business inbox, access and team controls, staff detail records, and role-specific service states. Confirm that each link, inactive state and back action is correct with a signed-in fixture. Review each invoice layout on long A4 documents, at print scale, with different brand colours and long names.
3. Review the separate audit cases one by one. The existing product sales report cannot establish settlement volume, fee refunds or provider costs. Do not relabel those values without a matching ledger source. Test caller scope, mixed payroll, retries, linked registration cases and consent at the server boundary.
4. Use the approved, network-denied `konek-lab-02` and offline Chrome companion for any follow-up execution. The local harness is in the adjacent `work` directory, outside the repository. Its sync script copies changes relative to HEAD, so a later checkout must be checked against the lab source before execution. Never import the standalone prototype, demo credentials, review data or session fixtures into application code.
5. Leave payment, provider, release and deployment settings unchanged. A real card reveal requires protected issuer handling. Current test card behaviour intentionally exposes only masked details. The independent review and incident-clearance checkpoints still govern any external release.

## Rollback

The last local revision before this work is `597e758`. Reverting only the portal checkpoint would restore the previous UI. No schema or data rollback is required. Keep stored invoice snapshots intact, including optional layout values, and check uncommitted work before a revert.

## Verification on 28 December 2026

| Check | Result |
| --- | --- |
| Source comparison | All 34 changed application and test files matched the lab copy byte for byte. No Personal route, public document view, migration, provider configuration or global stylesheet changed. |
| Static checks | TypeScript passed with incremental compilation disabled. Next lint reported no warnings or errors. The build script runs lint separately. |
| Automated tests | 316 unit tests in 64 files and 201 database tests in 36 files passed. Synthetic local PostgreSQL only. No production database or external client was used. |
| Production-mode compilation | The isolated build completed, including 319 generated pages. Mock responses were supplied separately to the browser. Build configuration disabled external providers. |
| Compiled restrictions | 51 financial POST routes rejected requests in the disabled configuration. The same check verified disabled Books, registration and invoice review paths without a database. This is not an authenticated role audit. |
| Browser | Offline Chrome rendered 24 views at 320, 390, 820 and 1440 CSS pixels. No page exceeded viewport width in this sweep. The companion exercised both drawers, Escape, tool search in both portals, workspaces, card masking, a real 30-second idle interval, a currency change, the external-payment chooser, invoice-only filtering, all 15 layout choices appearing and selection of Executive. It also checked restricted staff navigation and the original Personal sign-in branch. |
| Gallery | 57 PNG captures across 32 sections. The local gallery and ZIP are in the output folder beside this checkout. Images are first-viewport component captures plus selected interactions. The gallery ZIP passed its integrity check. |

The offline companion uses application components, synthetic records, a route shim and a fresh browser profile in the approved macOS sandbox. It cannot establish actual Vercel rendering, server sessions, middleware redirects, provider behaviour or the state of the deployed database. The setup screen was rendered with the application workspace selected directly because the file-based browser cannot navigate to a server route. An earlier preview showed stale styling and a fixture redirect error. The final run used rebuilt CSS and a matching synthetic workspace.

The screen register has 30 links to related captures, 34 routes checked for the Admin shell, 11 registration staff states marked for detail review, 221 further entries pending individual review, ten excluded screens and four review aids. These are evidence categories, not an implementation percentage. The 52 original examples include two excluded customer scenarios. The other fifty still need case-by-case acceptance evidence. No claim of complete V10.3 parity or live acceptance is made.

## Subsequent local work through 0111

[Report 27](27-people-payments-reporting.md) supersedes the evidence totals above for the current checkout. The linked screen and scenario CSVs now include the newer checks. This section preserves the original baseline for comparison.
