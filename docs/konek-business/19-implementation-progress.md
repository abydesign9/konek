# Implementation progress

Baseline GitHub 3c7aa218d835db4774256c73672a9af90922db40, local 2ca63cf, tree 4e22fade9e5ebe35840a0a50c11757defde6da02. Preserved 23 staged paths in 9735ea9. Baseline build, lint, tsc, 286 unit and 139 isolated integration cases passed. Temporary copies use a loopback test cluster on port 5759 instead of unsupported Unix sockets. No production release authorised for this brief.

P0. Added timeout and explicit retry, storage fallback and invalid workspace handling. Failed report requests no longer produce zero metrics.

P1–3 initial vertical flows. Added isolated books schema, workspace commands and screens for contacts, quotes, invoices, external payments, receipts, inventory, supplier purchases, expense approval and payroll entries. Five new calculation and database tests passed in disposable Postgres and Vitest. Type check, lint and 288 unit tests passed with UI. Browser review and extended cases pending. No live provider changes.

P4–5 initial flows. Added contact statements and CSV, monthly service cycles with pause, resume and cancellation, email drafts, checks for inactive employees. Seven tests passed including concurrent generation. Integration with external delivery, automatic scheduling and broader administrative configuration remain open.

P4 controls. Eight tests passed after adding the separate books.manage permission, conflict checks, mandatory review reasons, audit and independent restoration. First local production build passed. Chromium completed CAC draft through pending application, and customer, service, quotation, conversion, payment, receipt, PDF and persisted statement. Added ageing and payment reconciliation export for final regression.

P1 extension. First full regression passed 288 unit and 145 integration tests, 71 personal routes and both business browser checks. Added private quotation responses with one-time decisions and revocation. Nine focused tests passed including concurrent acceptance and decline. Repeating regression against final sources.

P1 receipt follow-up. Full private-link regression passed 288 unit and 146 integration cases and the separate buyer session. Added stable receipt numbers, issuer role and historical outstanding balance. Focused tests and signed-in browser flow passed with the receipt snapshot.

Final review checkpoint. TypeScript, lint, 288 unit cases, 146 isolated integration cases, local production build, 71 personal route checks, business registration, separate buyer quote acceptance, receipt snapshot, PDF output and synthetic staff dashboard controls passed. See 12 for limitations. The 19 documents cover delivery, testing, rollout safety and open features. Continue from 17 and 16. No deployment, live payment or vending action was performed.

## 27 December 2026 · Continuation

GitHub main was cb7b56ac214f0d8c996f3a5c60ad0eb666f61401 at inspection. The clean local main at ea66530 retains its separate handover change. Work continues on codex/konek-business from the GitHub revision. No merge or deployment. Reviewed the 19-file handover and refreshed 01–04. The Git archive matched every source file in the disposable lab copy. Verified 740 locally applicable cached tarballs by lock integrity, including both new packages. The initial test configuration explicitly disabled required mock providers and caused 44 failures. Recheck with normal Vitest defaults inside the offline lab before attributing failures to source changes.

B01 baseline passed after restoring the repository test defaults inside the offline sandbox. 288 unit tests, 146 integration tests, 90 migrations with no changes on repeat, lint, TypeScript and a production-mode build with 313 static pages. Ten new workspace regression cases then passed with the full unit suite (298). Added bounded invitations, revalidation every 30 seconds while visible and on focus, same-tab actor and role invalidation, a sign-in action on expiry, explicit retry and a Business path allowlist. Corrected Business labels and linked sales enquiries to the existing authenticated support form. No message was sent. Browser behaviour remains to be checked.

B04. Migration 0091 and the contact module add versioned corrections, customer import, filtered exports and financial summaries. All ten Books integration cases passed at this stage. The full run had one existing bulk payroll timeout and 148 passing cases. Corrected a lint error after removing the phone number from the invitation error. 301 unit cases and lint passed. B05 adds source-linked revisions, duplication, withdrawn links and buyer concurrency cases. Check the latest evidence in 12 before continuing. No deployment, external calls from the application or real account access.

### Latest checkpoint · local branch codex/konek-business

The final build became unresponsive with host load above 500. Only this lab build and its waiting queue were stopped. Latest source changes are in the local working tree. No production activity or remote write. The new quote tests are not included in the 301 unit or 148 integration passes. See 12 for details. Prioritise final validation of B01, B04 and B05, including the unchanged commerce retry scenario and mobile checks. Inspect 17 for remaining partial work. Keep provider and messaging actions off. Do not restart from the older local main or mistake the historical release report for current results.

### Resumed verification and billing expansion · 27 December 2026

The 21 focused cases passed with unchanged test timeouts. The 20-row commerce retry completed in 1.718 seconds and both quote concurrency checks passed. Full integration runs then passed 151 cases before billing extensions, 153 with recurrence and 155 with staged invoicing. Fixed a TypeScript inference failure in the earlier quote form initializer. The latest run has 304 passing unit cases across 61 files, 155 integration cases across 33 files, TypeScript and lint. The sandbox applied 93 migrations and repeated without changes. No external provider activity. B06 and B08 now support two linked service invoices and multiple repeat intervals. See 05, 06, 09 and 17. The browser companion operates with synthetic responses, separately from database verification.

### Verified handoff · 27 December 2026 · supersedes the stalled build

Local checkout codex/konek-business, starting at cb7b56ac214f0d8c996f3a5c60ad0eb666f61401. Changes are in the working tree. Use 12 for exact evidence and 18 for the source manifest. The earlier bulk retry timeout, quotation prefill type error and mobile price wrapping are resolved. Final results are 304 unit and 155 integration passes, clean TypeScript and lint, 313 static pages built, fresh and populated 0090–0093 migration checks passed. The 51 compiled financial controls and two disabled Books handlers denied actions as expected. The offline browser covered screen and payload behaviour with synthetic responses. See 12 for limits.

Local evidence is under outputs/Konek-Business-Preview-0093 in the parent work folder. The local lab scripts and fixture are outside the repository. No push or deployment. No real money, customer communication or production access. Resume B06 and B08 with credit notes, consent-aware reminders and controlled collection requests. Keep the prior revision and two-stage race tests. Further priorities remain as listed in 17. No release clearance is implied.

### 27 December 2026 · Customer controls and CAC addendum
0094–0096 are in the working tree. 161 integration and 304 unit cases passed. Populated upgrade and rerun passed. B04 now includes duplicate links, assignment, private tax suffix and encrypted UTF-8 attachments. B06–B08 include net credits, expiring invoice review and opt-in test notifications. The new assisted registration brief replaces the self-service CAC portal journey. Continue in the same workspace. Evidence-based registration must never grant banking access by itself.

### CAC01–CAC16 · implementation checkpoint
Pass through 0096 included TypeScript, lint, full build and 51 compiled financial denials. New migration 0097 and registration services have passed a first focused run of 32 cases. The new scenario exercised encrypted upload, rejection and replacement, preserved versions, staff messaging, complaints, synthetic reconciliation, evidence and independent certificate approval, private retrieval and the unchanged personal financial gate. Corrected an inferred UUID type in the test. New customer and staff screens now require final checks. Both initial services remain inactive.

### 0098 · final customer records and guest review

The 0098 populated upgrade preserved the 0090 sample and a repeat made no changes. Both individual-name and registered-company tests passed. Books now accepts encrypted PDF and image files as well as text. Private review of management-only invoices and quotes requires the issued management marker and an eligible active personal owner. The original issue showed a link the recipient could not use. The customer-facing company page no longer sends the applicant to the CAC portal to file.

Standalone verification passed 306 unit cases, 163 integration cases, TypeScript and lint. All 76 locally changed or new source and SQL files matched the copies in the approved lab. Browser assertions passed and 34 synthetic renders were captured in outputs/Konek-Business-Preview-0098. The first final build compiled but stalled during the embedded type check under high memory pressure. Stopped only that process. Its exit status appeared successful after SIGTERM, but it had no BUILD_ID. Do not count it as a full build. Retrying with a 1152 MiB Node old-space limit, all checks enabled, requiring a BUILD_ID and a full page-generation log.

### Latest verified handoff · 27 December 2026 · supersedes pending build notes

0098 passed. The first memory-limited attempt encountered a sandboxed minifier shutdown error. The final build with bounded worker sizing and a 1392 MiB old-space limit passed with a BUILD_ID, 319 generated pages and successful compiled denial checks. All 306 unit and 163 integration tests passed, along with TypeScript, lint, migration replay, populated upgrade and the offline browser assertions. See 12 for test boundaries and the updater shutdown diagnostic. Use 20 for the working-tree manifest and all 16 CAC sections. No release or real account action. Next verify both signed-in journeys in an approved isolated browser-to-test-API setup, exercise full refund and officer reassignment workflows, review document storage and confirm approved financial-provider contracts. Both services stay paused.

### GitHub and authenticated handler follow-up · 27 December 2026

GitHub confirmed the 96-file implementation at 88ed0e8 on codex/konek-business. The main branch still pointed to cb7b56a. The manifest in report 20 ends at that first commit. No merge, deployment, external registration, real transaction or production database operation was requested for this follow-up.

The next change adds src/lib/registration/registrationRoutes.integration.test.ts and adjusts one timeout in src/lib/commerce/business.integration.test.ts. All 35 focused cases passed on a fresh 0098 fixture. The payroll case took 10.533 seconds to finish and the later shared-wallet check passed. The two signed handler scenarios verify officer handover, revoked access, customer privacy, paid price retention and concurrent refund recording. The handlers use a test cookie transport. Browser-to-API testing remains separate.

Final follow-up result: 471 tests passed, comprising 306 unit and 165 integration cases. Standalone TypeScript and lint passed. Report 12 records earlier timing failures and the final single-worker lab settings. No application files changed beyond tests. Reuse the 319-page build evidence for the unchanged application. The offline gallery still covers 34 screen sizes and views. Next verify signed-in browser journeys against the isolated test API, review document storage, scanning and retention, and obtain provider and release approvals before enabling any real service.

## 27 December 2026 · 0099

Branch codex/cac-test-payments from b9e4be4. Local checks passed 476 automated cases, build, type, lint, browser fixtures and migration replay. Test store upgraded to 0099. Read report 21 for the change manifest, section coverage and remaining release checks. The protected deployment and actual alias status are recorded in the local engineering progress log.

## 27 December 2026 · Business priority 1 continued

Starting from 4aab394 on local branch `codex/business-milestones`. Sections 9–11 allow controlled milestone billing. The existing implementation supports one full invoice or a fixed deposit and balance. Extend this with named service stages, independent due dates, protected review links and a reconciliation check for every component. Preserve original quotations and the existing one- and two-invoice paths. Verification pending in the isolated lab. No remote changes.

First local milestone checkpoint. The synthetic lab passed 40 focused integration and 311 unit checks, TypeScript and lint. All 100 migrations applied to an empty fixture and a populated 0090 fixture upgraded without changing the sampled contact, invoice, repeat cycle or receipt. Replay made no changes. Offline Chrome confirmed the 70/20/10 payload, edit and excess checks and private invoice display. The stacked billing forms need a clearer choice on phones. Continue with customer-facing sales document details and long-form printing before final regression.

Milestone follow-up. Billing choices are now selectable. Customer order numbers, individual descriptions, payment and delivery terms and the document footer are snapshotted. All 44 focused integration checks, type checks and lint passed. Two tests use the real session and route code with an in-memory cookie transport. Offline Chrome verified receipt-only printing, that mock checkout stays out of print, and the billing choices. Three 50-line samples printed to five A4 pages each. Prepared to extend recurring invoice exception handling in section 10.5. No deployment or shared database changes.


## 27 December 2026 · Billing through 0101

Added migration 0101 for deduplicated recurring invoice exceptions. The lab passed 46 focused integration tests, an empty installation, repeat migration and populated 0090–0101 upgrade. The initial type check caught a narrowed reason type that excluded invalid dates. Corrected the annotation and started the complete suite. No unattended invoice generation, payment or outbound delivery was enabled.

### Verified local handoff · 0101

487 automated checks passed, comprising 311 unit and 176 integration tests. Standalone TypeScript, lint, full production build, all 51 compiled financial denials, disabled route checks, synthetic upgrades and offline browser checks passed. See reports 12 and 22. Receipt-only printing excluded the simulation and all 15 pages of the final templates were inspected. The 60 captured views and three example PDFs are available in `outputs/Konek-Business-Preview-0101` beside the checkout.

Next continue Priority 1 with traceable replacement invoices and refund documentation, then quotation attachment controls, approved identity branding and reminder recovery. Keep the existing wallet and live provider blocks. Report 21 still covers CAC sections 1–16. Neither migration was applied to any shared database and no new release was published. Do not resume from the older remote revision without carrying this branch forward.

## 27 December 2026 · Business sections 9–11 continued

Resuming the clean local `codex/business-milestones` branch at 50810dd. The owner chose built-in card and bank transfer adapters for development. Implement replacement invoices, documented external refunds, draft quotation files, business identity and reminder recovery. Preserve wallet, provider and production restrictions. Verify all writes against temporary synthetic fixtures only.

First billing checkpoint. 49 focused checks, the populated fixture upgrade through 0104, replay, lint and standalone TypeScript passed. Replacements are limited to open, unpaid standalone invoices with no financial history. Refunds document money already returned and pair it with a non-reversible credit. Only the latest eligible reminder can recover, for up to three UTC days after its scheduled date. Added protected draft quotation files, normalized business logos and printed signatory names. Retest with the expanded 0103 schema before promotion.

The expanded quotation and logo schema passed the populated upgrade and replay. After wiring the development adapters, 52 focused tests, standalone TypeScript, lint and the offline component pack passed. Invoice checkout has approved and declined cards, delayed transfers and a test wallet. Assisted registration uses the same card and transfer decisions with a separate finance review. Full regression and visual checks follow.

## 27 December 2026 · Verified local billing checkpoint through 0104

Working branch `codex/business-milestones`, based on `50810dd`. Sections 9–11 and CAC 7 now include standalone replacement invoices, confirmed external refund documentation, encrypted quotation files, owner-managed branding, missed reminder recovery and built-in card, transfer and wallet tests. Report [23](23-billing-and-test-checkout.md) maps the accepted scope and changed paths. Reports 05–18 and the feature matrix describe the controls and gaps. This checkpoint supersedes the earlier 49 and 52 focused checkpoints.

493 automated tests passed. Standalone TypeScript, lint, all 319 build pages, migration replay through 0104, a populated upgrade, all 51 compiled financial denials and the disabled Books, invoice and registration route checks passed. The browser used synthetic responses in the offline companion. The local gallery beside the checkout includes 110 captures across 24 views and three branded A4 samples in `outputs/Konek-Business-Preview-0104`. No shared database, live integration, GitHub push or Vercel deployment was involved.

Resume from this branch. Keep Priority 1 open for internal order conversion where applicable, remaining document lifecycle states, approved payment instructions and sharing, hosted signed-in acceptance, restricted-role migration rehearsal and externally authorised settlement and delivery. Review 16, 17, 21 and 23 before changing other sections. Keep provider blocks and the release review requirements intact. Migrations 0102–0104 are local only.

## 27 December 2026 · Priority 1 completion pass and Priority 2 entry

Resuming local `codex/business-milestones` at `39af97e`. Checked the master brief, reports 16–23 and actual service commands. First address drafts, cancellation, customer imports, protected test sharing and checkout, and opt-in recurring issuance. Then implement the quotation-to-order handoff and operational workflow in the same Books architecture. Use built-in test adapters only. No live provider, production or shared database changes.

Priority 1, migration 0105. Added versioned invoice drafts, cancellation with reasons, sent and viewed history, a 250-row import boundary, lab-only guest capabilities, simulated channel history, and opt-in automatic issuance. First run passed 50 of 56 focused checks and standalone TypeScript and lint. Six schedule cases exposed a skipped PostgreSQL parameter in the new schedule update. Corrected the parameter numbering and queued a rerun. No production scheduler was enabled.

After the scheduling fix, all 56 focused cases, populated migration upgrade and replay through 0105, TypeScript, lint and browser packaging passed. The new synthetic guest test used a ₦700,000 card payment plus a ₦300,000 transfer with no official receipt, transaction or wallet credit. Adding immutable, non-financial correction notices and read-only links for settled invoices before the order handoff.

## 28 December 2026 · Priority 1 verification and entry into Priority 2

57 focused checks passed with migration 0105, including settled receipt-only links, linked document corrections with internal reasons withheld, correction version checks and denial after reversal. Populated upgrade and replay, TypeScript, lint, and offline Chrome checks passed. Chrome exercised draft revision and issuance, delayed invoices, guest controls, corrections and channel simulation at four widths. Email and WhatsApp are local previews with simulated delivery records. External messaging, real settlement, approved payee verification, official CAC processing, production scheduling and malware scanning remain gated. Continuing sections 9 and 12–14 with linked orders, staged fulfilment, procurement and stock records.

Priority 2 · migration 0106 adds orders, procurement links, inventory metadata and per-line movement history. First 60-case run surfaced two issues. A same-day payment appeared as minus one day across local midnight because the database issue date used local time and payments used UTC. New issue dates now use UTC explicitly, with a regression check for older rows. An earlier membership-removal test had also invalidated the reviewer in a later procurement fixture. The removal check now runs last. No permission check was weakened.

60 focused tests passed, including the new order and stock paths. The hospitality example received three units in two batches, checked a one-kobo discount across batches, refused a mismatched supplier bill, blocked a simultaneous dispatch, settled the balance and returned the stock without a duplicate receipt. Reviewing four-width browser evidence and broader cost attribution.

Receipt reversal now retires the receipt link even if a new payment settles the same invoice later. Added an order quantity cap across active purchases, a payment block after supplier returns and a signed-out guest test using the actual route handlers. Rechecking these cases alongside the registration form changes.

CAC 5. Registration forms can opt into separate contact records per proprietor, director or shareholder. Older versions keep their text format. New shareholder fields use whole hundredths for the ownership check. Owners can save incomplete drafts, add or remove individuals and review the readable submission. Corrected the simulated checkout to use the legal name captured on the document instead of the trading brand. No live receiving instructions were enabled.

Verification checkpoint. 314 unit and 191 database tests passed, including a signed-out handler test with an invalid link, a repeated test card deposit and a pending transfer. Added a final duplicate review to compare the two customer records and prevent permanent links that strand open orders or drafts. Removed a repeated legal-name line on private invoices. These last edits require a fresh build and regression run.

The duplicate-review refactor exposed a stale target variable in TypeScript. Fixed the command to pass the selected primary customer ID. The first build before this refinement had passed all 319 pages and the compiled restrictions. Rechecking the exact final sources.

The final database run passed 191 integration tests in 36 suites and the unit sweep passed 314 tests in 63 suites. Compared all changed repository source and migration files to the lab copy after the customer review fix. The current application build is running with live programmes and provider access disabled.

Priority 2 order costing. A linked expense can now inherit the sale’s branch and project. Only delivery and direct costs enter order gross profit after approval. The order shows earned commission separately. Sales documents support a workspace employee or the existing free-text salesperson, and the private buyer projection remains restricted. Comparing the order calculation with project reporting and exercising the confirmed duplicate link path.

Order-cost verification passed in the disposable database. The new test checks a 100,000-kobo sale and 15,000-kobo delivery cost with a 5% commission. Both order and project show 85,000 kobo gross profit and 80,000 kobo after commission. Pending costs are excluded. The customer view withheld private sales attribution. Updated reports 05–09, 15–16, 18 and 24.

After adding the order-profit test, the latest run passed 192 integration tests and 314 unit tests, 506 total. This supersedes the earlier 505-test result. TypeScript and lint passed. Checking the final production build and re-rendering the gallery with the linked expense and completed order.

The final seven-step lab run completed with exit codes [0, 0, 0, 0, 0, 0, 0]. TypeScript, lint, both test sweeps, fresh and populated migration checks, 319 build pages, 51 compiled denials, disabled feature checks and browser packaging all passed. No remote writes or real transfers.

## 28 December 2026 · Verified local checkpoint through 0106

Updated the existing VS Code checkout on `codex/business-milestones`. Start with [report 24](24-orders-and-invoice-lifecycle.md) in docs/konek-business, then read 16 and 17. The working baseline was `39af97e`. The local checkpoint subject is `[preview-only] Extend invoice controls, guest checkout and order fulfilment`.

The final run passed 506 automated cases, TypeScript, lint, migration replay with populated records, the 319-page build and all 51 compiled financial denials. The offline companion checked desktop and mobile components with controlled data. It tested confirmed and blocked duplicate links, selected employee, order profitability, invoice corrections, registration forms and guest checkout. The tested gallery at `outputs/Konek-Business-Preview-0106/index.html` beside the checkout contains 178 images across 35 views and has a ZIP copy. Browser checks and database routes were tested separately.

Priority 1 is still open for approved account and signature details, scanning and retention, real provider settlement and delivery, automated production operations and hosted acceptance. Priority 2 is in progress. Continue with supplier credits and replacements, inventory counts and transfers, expense evidence and claims, then project contracts and budgets. Do not skip remaining CAC, personal or admin checks. Use only built-in test payment adapters. No live credentials, shared migrations, push or deployment. Independent release review, incident clearance, key compatibility and a verified restore remain separate gates.

## 28 December 2026 · Priority 2 continuation from 312c99f

Rechecked the clean local business branch, the combined master brief sections 12–19, 35–40 and the previous test handoff. Preserve all existing journeys and money controls. Continue with inventory and purchasing, expenses and project contracts, then workforce and payroll. Use the cleared socket-only synthetic lab, the existing development instruments and the offline browser companion. No external delivery, shared migration or live payment.

0107 adds isolated operational records with restricted access. Stock checks now use version and reference guards, weighted removal costs, main-location reservations and transfer histories. Added purchase stages, supplier credit or replacement decisions and a separate test-only payment schedule with independent review. A scheduled or simulated payment cannot edit a supplier’s recorded balance. Beginning the synthetic migration drill and compatibility checks.

Initial 0107 focused run failed 49 of 62 tests. The first read used an undefined role instead of the workspace’s authorised role. This also aborted the pause-and-restore fixture early and caused dependent cases to fail closed. Corrected the read without relaxing access checks. Rechecking from a fresh fixture.

64 focused tests, standalone TypeScript and lint passed after the workspace-role fix. Added expense date, vendor, department, method, card reference checks, claim review, encrypted receipt storage, monthly review cycles and budgets. Extended the hotel example to a formal project with a budget and owner. Added project, expense and evidence regression cases.

66 focused cases passed, including the master contract benchmark, currency-scoped monthly variance, duplicate expense detection, EOM recurrence and independently reviewed claims. Integrated stock, supplier, expense, project and test-payment screens in the existing Books navigation. New purchase forms require matching after full receipt. Legacy records keep their original paths.

Priority 2 visual checks passed at four widths for warehouse transfer, supplier dashboard, payment schedule, expense budgets, a manager-reviewed claim and the hotel contract. Moving to Priority 3. Inspected the existing directory and Settings invitations. Migration 0108 adds employment revisions, pay-cycle dates and append-only payment attempts. Employment and workspace login access remain separate. Preparing a three-person test payroll using card, wallet and transfer outcomes.

The mixed payroll run passed in the focused synthetic suite. Added employee and payroll panels. Review found that a settled card import could look payable after approval. Added a second settlement check, one linked payment voucher and guards against duplicate payment and manual reversal. Matched purchases now require line receipts and manual payroll checks employment state.

Added pre-bill return credits and replacement matching after a rejected supplier bill. Kept the old bill for audit, preserved the single-active-bill constraint and reopened the linked purchase on a payment reversal. Added a test covering original total, reduced payable, repeated matching, reversal and document history. Running the complete checks again against the revised migration.

Extended test payroll with approved commissions, one approved outstanding reimbursement per employee and a finance-only CSV report. The server checks ownership, amount and duplicate use. Added tests for a different employee, an overlapping run and separate external recording after simulation.

First full pass completed with 314 unit and 198 database tests, populated migration replay through 0108, a 319-page build and 51 compiled financial denials. The final suite includes the subsequent pre-bill return and reimbursement work. Updated engineering notes 02–11 and 13–18 while the new run was in progress.

The revised database run passed 199 tests across 36 files, including all 52 Books service tests. Both early-credit rematching and the payroll claim restrictions passed. Added report 25 with per-feature status, calculations, what the test adapters do, remaining limits and handoff steps.

Final database and unit counts are 199 and 314. All 22 source and migration files match the lab byte for byte. Separate TypeScript and lint checks are clean. See 12 for coverage and 25 for feature-level limits. The full UI companion and gallery verification remain to be recorded.

The first full offline browser run passed. It verified the generated test CSV and the failed-row retry command. Final interface refinement adds direct order and bill history to the supplier panel, clarifies payroll status labels and uses a valid month-end for a new monthly draft. Rechecking these interface-only changes.

Added a dedicated section 35 hospitality journey test using the existing standalone purchasing path for a pre-receipt approval. It combines a non-stock product, 70/30 collection, supplier bill, independently approved test wallet, delivery expense, commission, final receipt and a check that no stock moved. The matched purchasing route still requires goods before bill approval.

The refined production build generated 319 pages. All 51 compiled financial denials and disabled Books, registration and invoice checks passed. The browser verified supplier history links, employee selection, reimbursement and commission inputs, the payroll report and single-row retries. Both app browser runs exited successfully. macOS separately denied Chrome’s background updater registration. The standalone hospitality case passed with zero synthetic stock movement.

## 28 December 2026 · Verified local checkpoint through 0108

The final run supersedes the intermediate counts above. 314 unit cases plus 200 database cases passed, including 53 Books service tests. The dedicated non-stock hospitality case covers a 70/30 sale, pre-receipt payment approval on the existing standalone path, delivery, receipt, commission and zero stock movement. TypeScript and lint passed. The production build generated 319 pages, the 51 compiled financial denials passed and the populated migration and replay drill succeeded. The last change after the application build was a test case only. All 22 source and migration changes match the isolated copy.

Open [report 25](25-operations-and-payroll.md) in docs/konek-business and the updated 12, 16 and 17 before continuing. The 44-view preview beside this checkout is `outputs/Konek-Business-Preview-0108/index.html`. All 232 images and six shortcuts loaded offline. The ZIP is in the same outputs directory. The preview uses synthetic component data and separate database tests. This is not a hosted login.

The local branch is `codex/business-milestones`. Pre-change revision `312c99f`. Checkpoint subject `[preview-only] Extend business operations and isolated payroll controls`. Priority 2 has local coverage across all nine areas. Outstanding items include hosted and independent acceptance, supplier tax and paid-return differences, file scanning and retention, employee self-service and external verification. Priority 3 has begun. Next implement section 19 commission policies and allocation, then approval limits, non-payroll batches and card controls. Keep outstanding CAC acceptance and personal and admin regressions visible. No new provider, real settlement, remote migration, GitHub push or deployment. Keep the release and incident gates closed.

## 28 December 2026 · Raviion V10.3 design integration

Starting from clean local revision `597e758` on `codex/business-milestones`. The owner requested implementation across the existing application. The supplied screen map includes 310 review destinations and 52 scenarios. The prototype is design evidence only. Preserve the signed-in flows, release controls, real APIs, earlier Books changes and original application logo. No runtime use of the handoff JavaScript, sample balances, demo credentials or role selector. The previous baseline is 514 local tests, 319 generated pages and 51 compiled denials. Local main is 4aab394. Authenticated production and current deployment are not asserted.

Inspection found that fees and products use the same grouped NGN order source but different fields. The order list is restricted to the configured spend types. Finance separately reads balance and operational reports. Repeated values alone do not prove duplicated posting. Keep labels specific to their source. Do not present gross recorded product fees as net revenue or unresolved orders as a complete settlement ledger.

Scope confirmed by the owner during implementation. Apply V10.3 only to Business and Admin. Exclude Personal, marketing and customer review pages. Portal styles are imported only in portal layouts and guarded by portal-specific selectors. Only the Business mode of shared entry points may adopt the design.

Business navigation and performance now use the existing active workspace, portal flags, business accounts, masked card records and the Books report. Pending and reserved amounts are unavailable in the account API. No spending limit, extra currency account, card number, role or provider result is inferred. Staff search and dashboard navigation share actual role grants for the guarded routes.

TypeScript found two missing async declarations in the newly asynchronous Admin layout. Marked the layout async. Added Books links to specific views, invoice subfilters and a scoped 15-layout picker for business print copies. Public buyer review pages and the existing Personal layout stay unchanged.

The shared login and signup pages select the new panel only for the existing Business destination allowlist. Admin retains staff credentials, the authenticator challenge and enrolment steps. Personal login keeps the original AuthStory and links.

Added a linked sales breakdown and fee summary to Admin using the existing delivered NGN report. Invoice previews and business print views share design selectors. Added grant and layout regression tests including persistence and rejection of unknown layouts.

The first verification run caught malformed SVG interpolation and a unit test importing JSX with the repository’s preserve-JSX configuration. Corrected the path syntax and separated the staff navigation policy into a pure TypeScript module. A clean rerun is required.

The first offline Chrome pass covered 17 views at 320, 390, 820 and 1440 pixels. Visual inspection found inherited personal balance styles on Business action links and excessive navigation above mobile invoices. Isolated the Business balance selector, condensed Books navigation, added a status filter and linked the payment chooser to the existing external-payment form. No payment command runs on selection.

TypeScript, lint and all 316 unit checks passed on the corrected code. The expanded browser pass covered Business signup, setup, employee and vendor lists and cards. The new setup colour had been absent from the earlier CSS bundle. Added an explicit scoped banner background. Dashboard previews now include the actual Demo entry and the same executive report component used in the page.

Displayed the card service’s available balance when supplied. The Business eye now masks both dashboard amounts and resets on blur, page exit, backgrounding or 30 seconds without interaction. A non-NGN wallet links explicitly to NGN vendors. The card service continues to return masked details only. No issuer reveal or static challenge has been added.

The 24-view browser pass covered the populated payroll fixture, the registration queue and the active Business application centre. The available amount and main balance were masked together, vendor currency labels changed correctly, and choosing an open invoice focused its existing external-payment form without a request. Corrected dark registration header contrast and legacy branding in private business documents. Cleared the selected print design after closing or saving an invoice.

Indexed all 310 design destinations and all 52 supplied audit examples in the two 26-series registers. The Admin menu has 36 distinct static targets with corresponding page files. The report separates implemented shared UI, browser evidence, protected routes, out-of-scope surfaces and individual reviews still outstanding.

Final verification for this checkpoint passed. 316 unit and 201 synthetic database tests, clean TypeScript and lint, 319 generated pages, 51 compiled financial POST denials plus disabled product checks. The 34 changed source and test files in the VS Code checkout matched the lab copy. Offline Chrome passed 24 views at four widths, role-filtered navigation, Personal sign-in isolation, search, drawer dismissal, the invoice chooser and a 30-second amount privacy check. The 57-image gallery is in the adjacent outputs/Raviion-V10.3-Portals folder.

Continue from [report 26](26-raviion-portals.md), the [310-entry register](26-handoff-coverage.csv) and [52-case register](26-review-cases.csv) under docs/konek-business. The shared design is implemented. Full visual and scenario acceptance remains open. No push, deployment, production access, live payment or real filing. Checkpoint subject `[preview-only] Apply Raviion V10.3 to Business and Admin portals` on `codex/business-milestones`.

## 28 December 2026 · People, payments, reports and V10.3 acceptance

Resumed on clean codex/business-milestones at a6143c7. Rechecked the consolidated Konek Business and CAC master brief, the 26-series design registers, 25, the existing Books routes and schema. All 1,060 tracked src and migration files are byte-identical to the cleared lab baseline. Existing results were 316 unit tests, 201 database tests, lint, TypeScript, 319 generated pages and compiled denials. Current scope remains Business and Admin. No Personal redesign, external communication, real funds, release or production access. Continue with commission assignment, payroll linkage and protected multi-recipient simulations before reporting.

### Priority 3 settlement checkpoint · 28 December 2026

Migration 0109 and the service layer passed TypeScript, lint and 73 focused tests across six suites on a fresh isolated database. The 20-row simulation preserved 18 confirmed rows, retried one failure and resolved one pending transfer with 22 recorded events. A changed collection blocked an outdated payroll allocation. The new Business views and the broader regression checks are still being verified. No external services or production data were used.

### Priority 4 checkpoint · 28 December 2026

The lab applied 0110. All 74 focused database checks passed, including two independent signers, removal of a signer's role, policy revision, tenant isolation, private preferences, stale exception decisions and audited Admin counts. The new reporting screens still need a complete build and browser pass. An unused argument flagged by lint was removed. The original portal routes, disabled live adapters and separate release gates remain in place.

### Further acceptance checks · 28 December 2026

Multi-claim payroll preserves the original one-claim input, rechecks each approved claim and prevents overlapping reservations. Focused regression and the populated 0090→0110 upgrade passed. Added 0111 for branch settings, member-specific alert overrides and list/grid layout. On the next run all 205 database tests passed. One of 329 unit tests failed because the inbox fixture omitted the unit directory. Corrected the fixture. Staff queue access, direct page grants and verified-business search are being tested before sign-off.

### Local Business and Admin checkpoint · 28 December 2026

[Report 27](27-people-payments-reporting.md) records the Priority 3 and 4 implementation, exact changed paths, test environment, manual checks and remaining work. The V10.3 [destination register](26-handoff-coverage.csv), [acceptance cases](26-review-cases.csv) and [feature matrix](17-feature-completion-matrix.md) were updated.

The final build generated 319 pages. TypeScript, lint, 335 unit tests, 206 synthetic database tests and 51 compiled financial-route denials passed. Fresh and populated migration checks reached 0111. Chrome covered 35 Business/Admin views at four widths, with scoped staff access, idle masking, filtered export contents, allocation validation and selective retry. The 86-image offline gallery is in outputs/Raviion-V10.3-Business-Admin-111 beside the checkout.

The local review register has three verified example cases, 24 partial, 23 pending and two excluded. Provider evidence, custom approval scope, signed-in acceptance, outstanding portal states and incident/release sign-off remain open. No live adapters, external messages, production changes, remote push or deployment.

## Business and Admin acceptance follow-up · 28 December 2026

Resuming from `9892e1e`. Verified all 1,072 source and migration files against the isolated copy. Scope remains Business and Admin, excluding the public invoice and Personal services cases. Only the existing built-in test instruments are authorised. Work is starting with payroll, scoped approvals and the staff and financial acceptance cases.

Payroll and batch review in progress · Added versioned conditional reviewer requirements, server-side role rechecks, a payroll month shortcut and roster exception review. Evidence pending isolated database and browser runs. No external payment path was added.

First isolated pass · TypeScript and lint passed, 338 unit tests and 77 focused database tests passed with 112 migrations. The test database preserved the December confirmation and created a separate January draft with a different payment reference. Conditional approval, beneficiary rejection and encrypted roster checks passed. Added partial cancellation, customer follow-up, archive controls and read history for the next pass.

Second isolated pass · 79 focused database checks passed. S-101 released seven undelivered reservations after three dispatches without changing stock on hand, recognition or cash. Invoice reminders stayed private to the member’s read history and the customer could be archived only after settlement and task completion. Added Finance evidence storage, assignment and independent matching for the next full regression.

Full SQL regression · 210 tests and the populated migration drill passed through 0113. The first TypeScript run flagged implicit types in the new finance test. Added explicit row types and scheduled a rerun. Business Analytics now exports offline HTML documents and slide pages from the same filtered rows used for CSV, Excel XML and print.

Registration and staff access · Added immutable content-specific owner consent, a two-minute single-use download pass for current approved official files and staff suspension with a reason, atomic reassignment and revocation through the existing session trigger. Signed registration and permission checks are running against synthetic records.

Payment safety review · Found that renewing approval after a partial payroll run could reset attempted rows. Restricted reapproval to outstanding work, retained all row outcomes and added a service pause, programme and funds recheck before a new test attempt. Added regression checks for a pause before release and a policy change during a mixed payroll.

The corrected suspension fixture uses three separate synthetic workspaces, preserving the application uniqueness constraint. All 80 focused integration tests passed, including the payment-pause, mixed-result reapproval and staff-revocation checks. Added price comparison, duplicate detection and aggregate conversion and retention reporting. Full regression pending.

Added owner-managed payment profiles to narrow existing finance and approver permissions across payroll, commissions, batches and beneficiary review. The server verifies current membership and profile permissions again when counting approvals. Existing roles remain the maximum grant. Database and browser checks pending.

Admin closure review · The first build passed 319 pages and disabled route checks. Found an Admin closure request could bypass linked business balances. Added a transactional guard before the existing account status change, owner in-app notices and a ledger-based wallet and hold test. Rerun required after this change.

Visual acceptance · The approved offline Chrome companion checked 15 focused views and 24 portal regression views at 320, 390, 820 and 1440 CSS pixels. No page-level horizontal overflow. The gallery contains 100 PNGs in 60 sections. Its ZIP passed an integrity and file-count check. The first 0115 run passed 340 unit tests, 214 integration tests, populated migration, build and disabled-route checks. The closure guard is under separate verification.

### 28 December 2026 · Linked business closure and V10.3 evidence

The isolated Admin operations suite passed all seven tests. It measured ₦250,000 of additional NGN liability with ₦30,000 reserved. The blocked closure left ₦12,000 intact and the owner active. Repeated attempts sent one local notice. After the fixture cleared the balance, all five wallet entries remained. Cases 6 and 8 now record the tested scope. The wider database run passed 214 of 215 tests. A separate money quote validation test exceeded its 60-second deadline during a system pause. Rerun required without changing the test or time limit.

### 28 December 2026 · Priority 3, Priority 4 and V10.3 checkpoint through 0115

Business and Admin only. See `docs/konek-business/28-business-admin-acceptance.md` for scope, recovery, results and outstanding work. All 1,081 source and migration files match the lab. TypeScript, lint, 340 unit tests and the fresh 215-test database rerun passed with unchanged timeouts. The populated migration, 319-page build and checks for 51 disabled financial routes passed. The 53 portal pages were present without matches for the 21 design-review markers. The offline companion covered 39 views at four widths. There are 100 PNGs in `outputs/Raviion-V10.3-Business-Admin-115`.

V10.3 stands at 25 isolated examples verified, 19 partial, six pending and two excluded. Full Priority 3 and 4 acceptance remains open. Resume with case 11, then 19, 20 and 23–25. Retain the maker restriction while case 7 remains unresolved. No change to Personal UI, live integrations, shared database or deployment.

### 28 December 2026 · Admin review follow-up

The agent roster previously added currencies together. The page editor overwrote its prior state and the KYC configuration did not retain the revision used when a review case opened. Added local migration 0116 to preserve page versions and new review checklists. Existing cases remain unversioned where original evidence was unavailable. Verification pending. No shared database or public UI changes.

Admin review follow-up · Added a reviewer-only page preview and append-only restore, KYC checklist comparison, agent monthly and currency detail, and a reviewed commission release bound to the exact outstanding accruals. Added isolated stale-save, access, suspension, replay and revision tests. Pending verification in the isolated lab.

Admin lab run · Populated upgrade through 0116 and 340 unit checks passed. Two new database scenarios passed, including restoring page revision 13 as 15 and retaining the v4 identity checklist. The commission fixture correctly accrued nothing for an unapproved agent. It now asserts that behaviour before explicitly approving the synthetic account. TypeScript also identified a nullable row count, now handled. Rerunning checks.

### 28 December 2026 · Admin review through 0116

Local tests and screenshots passed after correcting a repeated setup step in the commission test. Approval must precede accrual. A rate change left the prior ₦30 intact. Twelve current ₦1,000 orders at 3.5% earned ₦420. A suspended account earned no further commission. Its initial ₦60,000 float rose to ₦60,420 only after a reviewed test settlement. Replaying the reviewed release failed. The API now keeps currency totals separate. Only a single currency can produce a scalar paid amount. The Admin client must request the settlement preview before submitting the current review key.

Content revisions are append-only, staff access is checked on read and write, and stale saves are rejected. The test restored v13 as v15 and preserved v14. The current Admin editor manages About only. NG tier 2 identity review cases retained their v4 checklist after the v5 change. Earlier unrecorded versions were never fabricated. The rule snapshot applies to newly opened identity cases, with no change to the Personal interface.

TypeScript, lint, 340 unit tests, 218 database tests in 38 files, a populated 0090–0116 upgrade, 319-page build, 51 disabled financial route denials and disabled Books, registration and invoice review checks passed. All 1,083 source and migration files match the lab. Chrome verified the three additional Admin views at 320, 390, 820 and 1440 after wrapping the roster controls. The gallery now has 106 screenshots. Case 19 passed, 11 and 24 remain partial for the differences recorded in the register. Current total is 26 verified, 21 partial, three pending and two excluded. No shared environment was touched.

### 28 December 2026 · Test campaign and pending membership controls

Added a test email schedule outside the real dispatcher. A reviewer can compare returning customers, consent exclusions, per-address cost and a budget in NGN. The server rechecks the reviewed audience at scheduling and simulated dispatch. Cancellation and simulation compete for one state transition. Added an in-app address request for pending verified applicants and a link to a subsequent address verification from the same user and generation. Both activation paths consult current proof. Migration 0117 and tests pending.

Admin refund simulation · Audited the existing referrals path. Current cumulative-spend awards have no individual qualifying sale in their history. The test preview refuses ambiguous credits. Only linked synthetic evidence and a confirmed full refund can produce one shared audit reference on both histories. This rehearsal does not debit an existing customer wallet or change real credit balances. Added concurrent and changed-amount tests.

### 28 December 2026 · Admin controls under final verification

The first 0117 run passed 220 database tests, 340 unit tests and the populated upgrade. It caught a TypeScript mismatch in the database wrapper used for consent counts. Corrected the query without changing the filters. Added a duplicate schedule check and a separate referral rehearsal with explicit sale evidence. Fresh TypeScript and lint passed. Final tests, build, production denials and screenshots are being checked separately. See report 29.

Follow-up database verification · The current 0117 run passed all 221 tests in 39 files. Both approval endpoints rejected a missing proof. The campaign checks now include duplicate scheduling and re-evaluation of a later opt-out. Concurrent requests for the same simulated ₦500 referral adjustment shared one reference across both test histories. Existing rewards stayed unchanged.

### 28 December 2026 · Verified local checkpoint through migration 0117

See `docs/konek-business/29-admin-review-and-follow-up.md`, the updated feature matrix and both 26 registers. TypeScript, lint, 340 unit tests, 221 database tests in 39 files, populated 0090–0117 migration, repeat migration, 320-page build and compiled denials passed. The additional four test-only Admin methods returned 503 before database access. The network-denied browser companion passed all six Admin views at four widths. The combined local gallery has 112 PNGs across 66 sections, including the earlier Business and Admin captures.

28 isolated cases verified, 22 partial and two outside scope. Review report 29 before continuing. Remaining sign-in, accessibility, provider, feature and individual visual checks are open. All 1,089 app and migration files matched the lab copy. Real providers and outbound deliveries remained off. No shared database, Personal UI, GitHub or Vercel change.

Mobile inspection · The page width check passed but the selected KYC tier label was visibly cut short at 390 pixels. Stacked country and tier on phones, added a minimum control height and added a targeted width assertion for the selected tier at all four sizes. Rebuilding and recapturing the small correction.

Final mobile follow-up · Corrected the tier selector and verified the full selection in the 390-pixel screenshot. The targeted width assertion and six Admin review views passed at all four widths. TypeScript, lint, all 340 unit tests, 320 generated pages and compiled denial checks passed again. No server or database changes since the 221-test database pass. The refreshed combined gallery has 114 captures in 67 sections, including desktop and mobile views of the corrected selector. Its ZIP integrity check passed. Report 29 contains the final source manifest and open scope.

### 28 December 2026 · Business and Admin continuation

Started from `150e6ec`. The 22 partial examples and public invoice and Personal exceptions are being reviewed together. Added an isolated buyer export for issued invoices with wrapped line names, repeated table headings and grouped totals. The Business switcher now previews the destination role and checks current access before a full navigation. Personal eSIM history is opened only after clearing the selected business in this tab. No edits to the Personal application or public routes. Verification pending.

Added versioned test-only NGN order rates for active agents. Verified sales use the rate at order creation, with the existing percentage for other currencies. Added a delayed order, twelve different order amounts, stale review, suspension and immutable history to the lab cases. Migration 0118 is local only.

Fixed the buyer PDF after inspecting three pages. Reduced row spacing and grouped bank instructions with totals. Added search clearing when the Business switcher opens. The Admin audit now shows a masked before-and-after projection from immutable staff events. Acquisition reporting groups by documented channel. Existing users without attribution remain unattributed. Added the source table to the unreleased local migration before a fresh lab run.

### 28 December 2026 · 0118 verification

The local build passed with 320 pages, 341 unit tests, 222 database tests and the populated upgrade through 0118. Browser verification passed after the print and search fixes. The 40-item PDF now fits two pages. The 73-section gallery and archive were checked. Source parity covered 1,090 files. Cases 11, 14, 16 and 38 passed in isolation. 32 of 52 now pass and 20 remain partial, including the Personal eSIM handoff. The detailed open list is in `docs/konek-business/30-business-admin-0118.md`. Priority 3 and 4 remain open. Built-in simulations only. No production change.

### 28 December 2026 · Expense draft and CAC form version

Business Books now saves partially allocated expenses under a draft number. The author can resume or discard them. Submitting the full allocation updates the same record and sends it through existing approval rules. A revision check rejects edits from an older copy. Drafts are excluded from the budget summary and cannot post a payment. References are reserved while a draft is active and become available on discard.

Added database coverage for the V10.3 CAC ownership change. An application keeps its original optional field and price. A new application uses the revised price and rejects submission until the required ownership field is supplied. The isolated TypeScript and database checks passed, including all 222 integration tests. This update applies to Business and Admin only. No provider connection or deployment was made.

The 320-page build, lint and TypeScript passed. Browser checks with synthetic responses passed at widths 320, 390, 820 and 1440. Cases 45 and 49 passed in isolation, bringing the register to 34 passes and 18 partial cases. Preview images are under `outputs/Raviion-expense-draft`. Draft commands are documented in `06-api-documentation.md`. Priorities 3–5 and the remaining V10.3 acceptance work are still open.

### 28 December 2026 · Payroll, Business cards and support review

Payroll now retains the original CSV alongside the corrected submission after a cycle is calculated. Both are encrypted and visible in the isolated workspace to finance roles. Eligibility, pay and test release are based on the corrected roster and existing approval controls.

Business card replacements retain settled purchases and open disputes under the original issue. The old issue stops accepting purchases. Pending authorisations and refunds still block a replacement. Card closure retains its stricter dispute check. Offline browser previews cover the roster comparison, previous issue history and replacement review.

Support FAQ creation now explicitly saves an unpublished draft. Publication requires content review access and a reviewer other than the last editor. The support scenario also exercises the New to Waiting transition and matching report counts. No production data was used.

Payroll, cards and support passed TypeScript, lint and 224 integration tests in 39 files. The final support rerun confirmed the older FAQ table default is overridden by explicit draft creation. Browser checks with synthetic responses passed at 320, 390, 820 and 1440 pixels for Payroll and Business cards. Cases 13, 31 and 40 passed in isolation. The total is 37 of 52 scenarios with 15 still partial. The previews are under `outputs/Raviion-payroll-and-cards`. Priority 3 still needs the payroll review and card issuance exceptions, among other open journeys. Priority 4 still needs reconciliation, recovery and other Admin acceptance. Priority 5 advanced API documentation. Subscriptions, entitlements and provider onboarding remain open.

### 28 December 2026 · GitHub publication and approval exceptions

GitHub rejected updating `codex/business-milestones` because its remote tip `0cb58cb` conflicts with local migrations 0109–0111. Preserved that branch and published tested local checkpoint `93a92dd` to `origin/codex/business-milestones-93a92dd`. The local VS Code branch tracks this new remote branch. The commit was not merged into main.

Migration 0119 adds a review record for additional expense cards. A second card for a holder with an existing card requires a reason and stays pending. Issuance is held before the test issuer receives a decision. The existing fee reserve remains in place until the test outcome settles or releases it. Admin business approvers can approve or decline with a reason. A staff account linked to the requester or cardholder cannot make that decision. The holder and programme must still be eligible at approval. Reconciliation uses the existing simulation and audit history.

Payroll reviewers can record an approval note on the existing independent signoff. The cycle shows the note and flags expired reviewer assignments. The master security control still rejects self-approval. The prototype override and its exact fee-inclusive fixture are still open.

The isolated database applied all 119 migrations and passed 225 integration tests. TypeScript and lint passed. The offline browser captured the payroll review note and the Business card hold at desktop and mobile widths. The V10.3 tally remains 37 isolated passes and 15 partial. Priority 4 gained the Admin issuance queue and audit decision. Priority 5 remains open, including subscriptions, entitlements and provider integrations.

### 28 December 2026 · GitHub main integration

Prepared a merge of Business and Admin checkpoint `0626321` with GitHub main at `c0a1d76`. Preserved the Admin queue fixes, customer and vendor behaviour, and published migration 0091 from main. The candidate removes the restored `init` entry point, its npm hooks, unrelated executable additions to PostCSS and newly introduced imports in the browser check script. Used the previously reviewed build configuration and the existing Vercel skip marker for the GitHub-only publication. The earlier main commit is the rollback reference. No project code from the unreviewed remote checkout was executed. Verification applies to the cleaned merge candidate.

The cleaned merge passed 343 unit tests, 228 database integration tests, TypeScript, lint, the 323-page build and the compiled financial restrictions. The build completed and its route count increased from 320 to 323, so the lab wrapper’s old expected count was updated. The isolated database applied 120 migration files through 0119. The populated upgrade preserved the original contact, invoice and receipt and then replayed without changes. No production migration or deployment was performed.

### 28 December 2026 · Business onboarding and acceptance follow-up

Confirmed that `/business` uses the existing personal login and opens Business setup when there is no workspace. Registered applicants start with their CAC certificate details. Verified individuals can start an unregistered management workspace when Business Books is enabled. The management workspace grants records access, subject to workspace permissions. Financial services require a separate approval. Captured both setup options at 320, 390, 820 and 1440 CSS pixels in the isolated browser. Screenshots are in `outputs/Raviion-business-onboarding`.

Migration 0120 ties new additional-card requests to an active cost centre in the cardholder’s company. Admin review shows the recorded centre. A centre that changes or is archived before the review blocks issuance. Existing requests created before the migration remain reviewable.

Successful staff authenticator enrolment now revokes prior sessions in the same transaction that saves the new factor and starts one fresh session. Existing active factors still prevent use of the enrolment path. The separate process to revoke an old factor and authorise recovery remains open. The staff page uses the same signed-in gate checked in the direct employee access scenario.

The lab applied 121 migration files through 0120 and passed TypeScript, lint and 230 integration tests. Cases 27 and 29 gained isolated acceptance. Case 28 remains partial because an existing active factor still needs independently reviewed recovery. The register now has 39 isolated passes and 13 partial scenarios. Priority 4 remains open and Priority 5 is queued behind it. The signed session and database assertions were run separately from the offline onboarding preview.

### 28 December 2026 · Synchronisation with GitHub main

The requested push of `8ed821d` was rejected because GitHub main had advanced to `3d4687c`. Preserved the two incoming commits. Kept their 0120 staff-data access migration unchanged. Renumbered the unpublished cost-centre migration to 0121. No previously published migration changed. Startup scripts and the reviewed PostCSS configuration stayed unchanged. The first lab run passed 346 unit tests but could not initialise PostgreSQL because the disk was full. Older disposable lab clusters were cleared while their test logs and the recent fixtures were kept.

After cleanup the merged tree passed TypeScript, lint, 346 unit tests and 232 integration tests. It generated all 323 pages and passed the compiled route restrictions. A populated database upgrade through 0121 replayed cleanly. The merge uses the repository’s existing deployment skip marker.

### 28 December 2026 · eSIM renewal and uncertain payout cases

The published merge `cea4a7d` incorporates the incoming GitHub eSIM fix. The Business switcher leads to existing Personal eSIM history. The catalogue looks up the original active plan at today's price. The lookup returns no substitute if the plan is unavailable. The existing history query excludes purchases that belong to a business. The offline handoff preview and exact catalogue lookup use different test fixtures. Preview files are in `outputs/Raviion-personal-esim-handoff`.

Admin risk staff can tie an enquiry to a payout case only after identifying an original transaction with an outstanding result. A case linked to the payout cannot resolve while the original transaction remains uncertain. The built-in test harness supplies synthetic VTpass replies and never reaches a provider. The test reproduces an interrupted purchase and the timeout on a status check, then recovers the original provider reference. The Admin case keeps that reference together with the enquiry evidence. The independent payroll controls are unchanged.

Final targeted pass passed lint, TypeScript and 232 database integration tests. A fresh key returned the original pending purchase without a second debit. The Admin risk case instructions rendered at four widths. Cases 12, 21 and 48 passed in isolation, for 42 verified and 10 partial. Priority 4 remains open. Priority 5 remains the next phase after Priority 4. The post-push risk changes are local and the GitHub checkpoint remains `cea4a7d`.

## 29 December 2026 · Protected Preview, admission controls and Business Books

GitHub main and the local base commit were fc7896e at the last check. The requested c332a06 is deployed separately at https://konekapp-8thrqvdvk-konek.vercel.app. Synthetic Customer, Business owner and Super Admin authentication, role and logout checks passed. No production operations were requested by this verification. The newer product-specific account split belongs to the local base.

Local work added token buckets backed by PostgreSQL, request size limits, sign-in retry guidance and the free owner-granted Books API trial. The lab now contains 125 migrations. TypeScript and lint passed. The first unit pass ran 346 tests. The latest integration run passed 244 tests including competing debits, retries and rollback. No changes to independent payroll approval. See [release evidence](34-release-checks.md), [entry points](32-entry-points.csv) and [developer guide](33-invoice-api.md).

Offline captures include design entries 11, 12, 71, 82, 190 and 206 with fixture responses. The disputed and declined cases cover list status only. Do not count them as completed decision workflows. Retain the earlier 52 isolated case results separately from visual equivalence. Priority 5 is partial. The local trial and key grant do not constitute billing approval. No new code was pushed or promoted after the Preview deployment.

Final local build passed at 360/360 pages with a stale Browserslist warning. Compiled checks denied 51 financial POSTs, four Admin test methods and the new sandbox API. All eight offline browser flows passed on the final bundle. See report 34 for remaining verification.

## 29 December 2026 · Business plans and private disputes

[Report 35](35-hardening-and-plans.md) covers shared OTP and recovery limits, single-use phone codes, sandbox key permissions, distribution validation, the revised OpenAPI contract, independently reviewed test offers, the existing Business profile route, declined quotations and encrypted dispute notes. Additive migrations 0125 and 0126 are local only. The lab used mock adapters. Independent payroll approval remains mandatory.

346 unit and 248 integration tests passed, with 127 migrations, TypeScript, lint, 360 generated pages and six responsive fixture flows. A subsequent SQL guard added database enforcement for plan review and rejected offers. Its 64 Books tests passed, including expiry and grace boundaries. No Vercel promotion. The dependency audit, provider approvals, remaining section 7 evidence, expanded entitlements, billing lifecycle, accessibility and full V10.3 comparison remain open.

## 29 December 2026 · Dependency recovery, plan payments and portal checks

[Report 36](36-framework-and-subscriptions.md) records the local dependency update from 12 audit findings to zero, Next and React migration, service worker change, migrations 0127–0129, mock billing, currency matching, six workspace limits, failed delivery retries, independent approval and rollback. Final local results were 349 unit and 248 integration passes, TypeScript, ESLint, build, route preservation and disabled-path checks. [58 fixture views](36-offline-views.csv) were checked at four widths. The older 52 scenarios are historical evidence. Complete V10.3 parity and Priority 5 are still open.

Continue with role-safe reporting and approval entitlements, scoped API expansion, client asset reduction, accessible keyboard journeys, signed-in portal comparison and load measurements. Do not relax independent payroll approval. Keep unapproved providers and external delivery off. The local lock audit has not been confirmed by remote CI. No hosted database, GitHub or Vercel update was made during this pass.

## Protected Preview and subsequent Business and Admin work

[Report 37](37-preview-and-entitlements.md) records the GitHub merge, verified Preview backup, migrations through 0129 and SSO checks on dc8cd32. The subsequent local changes add optional invoice summaries, currency filters and a stricter document approval policy. The test adapters remain isolated. The screen register now covers 77 fixture views. The credit and reminder workflows include explicit review and edit steps. The offline harness checked submitted values. Review the outstanding work in report 37 before any wider release.

### Admin accessibility follow-up

The protected Preview at 80298a8 passed six unauthenticated SSO checks. The follow-up corrected two unnamed controls in the agent roster. Six more Admin scenarios passed in isolated Chrome. The [updated gallery register](36-offline-views.csv) covers 84 views. [Report 37](37-preview-and-entitlements.md) distinguishes the build checks from the visual coverage and outstanding work.

### Admin catalogue and import

[Report 37](37-preview-and-entitlements.md) covers the protected a296e2e deployment, final mock regression and subsequent catalogue field labels. The 98-view register covers 14 more commercial views and 76 related handoff references. See the outstanding release, design and API items in the report.

## Workspace fixtures and permission checks

[Report 38](38-workspace-fixtures-and-records.md) tracks removal of the product-wide demo launcher, Business task selection, external payment and reversal review, a reusable isolated workspace, and an optional scoped read API. The local implementation uses the existing mock adapters and retains independent payroll approval. No hosted environment or accounts were modified.

The isolated run passed 349 unit tests and 249 database integration tests. The production build lists 443 route entries. Compiled checks verified 51 financial POST denials and disabled Books, registration and sandbox read routes. [The comparison register](38-v10.3-comparison.csv) records 150 gallery views across 127 related design entries, 177 unpaired entries and six exclusions. Keep V10.3 and Priority 5 open pending exact-state review, authenticated role checks, accessibility, performance and approved integration evidence.

## Merge of 0b92ba5 and 0abd77a

Fetched GitHub main before pushing and preserved both changesets. The local lab applied all 131 migrations including the new bucket policy and repeated the migrator without a pending change. 249 integration tests and 349 unit tests passed. Fixed an initial lint finding by scheduling the dashboard filter read through the existing cancellable helper. The build ran the merged icon generator before compiling. Hosted migrations and deployment are outside this revision.

Added owner-only test wallet funding with explicit review and same-reference retry on an interrupted response. The browser fixture verified the same reference and ₦12,500 amount on retry. Vendor payments now require amount and masked recipient review. The history includes a reference and pending guidance. Team invitations display the destination and role before confirmation. Business threshold and Admin staff and card controls have accessible names. The browser fixtures use synthetic responses. Keep payroll approval independent and provider access disabled. Capture results follow in the comparison register.

## 29 December 2026 · Business and Admin V10.3 and Priority 5

Pushed merged checkpoint 6a8eadd to GitHub main and verified the remote ref. It includes the other upstream changes from 0b92ba5 and the earlier local workspace work from 0abd77a. Preserved independent payroll approval. No live payments, provider requests, production migrations, credential changes or deployments.

The follow-up adds per-workspace dashboard preferences, member and Admin configuration reviews, staff distribution validation, expense rejection reasons, quotation revision links, campaign costs, document save notices, locked applicant pricing and private image preview. Business statements read the ledger without provisioning wallets. The endpoint limits roles, dates, currencies and rows. Distributions use safer CSV output. Shared PIN input labelling is conditional on Business account routes. The print styles only apply when a Business statement is present.

The guarded lab applied 131 existing migrations and reran the migrator. The revised suite passed 250 PostgreSQL integration tests and 353 unit tests. The offline browser exercised a retry with identical funding reference and amount, duplicate distribution detection, pending results, memo-gated review, cancellation without a team edit, dashboard reset, clearing a previous currency result and cancelling a service pause. The gallery and browser fixtures are local. Full signed-in and visual acceptance remain separate from this evidence.

See docs/konek-business/39-business-admin-evidence.md and 39-capture-register.csv for the V10.3 work, remaining checks, compatibility limits and rollback. The previous count of 177 missing pairs in report 38 is historical. Keep the two independent release decisions, incident clearance and authorised provider access separate from local test results.

Final local evidence for this revision covered 177 newly paired entries, three refreshed older matches and 124 earlier matches. The verifier checked 608 application PNGs for 304 distinct pairs and found no unpaired in-scope IDs. The gallery includes 608 reference JPGs. Six out-of-scope entries remain excluded. The register measures coverage, not visual acceptance. Gallery search, filtering, width changes and image loading passed. A credits-only print test included the matching journal and excluded the debit and unrelated benefit report. The Business PIN field passed the repeated accessible-name scan. The synthetic private registration image loaded and closed. No PIN was entered.

The optimized build, separate TypeScript and ESLint checks, 353 unit tests, 250 integration tests, compiled route restrictions, route inventory and credential guard passed. Compiled checks included four Admin method denials, 51 financial POST denials, disabled registration, invoice review, Books and sandbox reads. Revised lab source files matched the checkout byte for byte. The images and gallery are local under outputs/Raviion-matched. Use scripts/verify_portal_captures.py to check another local copy. No live integration, hosted role or exact design sign-off is claimed.

### 29 December 2026 · Protected testing on the main hostname

The owner directed a test deployment despite missing independent sign-off. The override does not establish incident clearance, restore testing, or historical key compatibility. Keep original records and production credentials out of the test deployment.

On 66c0264, 16 separate synthetic logins reached the expected dashboards across Customer, Agent, nine Business roles and five Admin roles. Business sign-out uses the Business account endpoint. Finance and super-admin reached executive reporting. The other three staff roles redirected to Admin. The owner registration request returned two services, fixture access and sample-only mode. Temporary Vercel test access was revoked. The first alias check returned HTTP 200 on the login page without Vercel SSO. Restored the previous alias immediately.

Added a separate tester challenge on prelaunch Preview requests. Only a digest of a random Basic header is supplied to the deployment. A missing digest blocks access. After the challenge, normal product login, role checks, MFA and independent payroll approval still apply. Never put the tester password or the account list in source control. Keep provider and global simulation controls disabled. The approved hosted mock paths are assisted registration and eligible signed-in invoice checkout. Guest checkout, production settlement and local-only simulations remain separate. Recheck the final hostname and deployment ID after any subsequent Vercel release.

### 29 December 2026 · Restore normal sign-in and isolate mock payments

The owner requested the original accounts, current UI and mock payments on the main hostname. The HTTP tester password remains limited to prelaunch Preview. The main release uses the original application login, separate Business cookies and normal staff MFA. No passwords, factors, balances or user records were copied from Preview. The original store matched the complete 131-file migration list. Read-only checks found an active password account linked to the Business and an enrolled active staff identity. The private backup covered 261 tables and passed catalogue, full archive read and SHA-256 verification. No schema change required.

The Test payments control uses the existing isolated raviion_demo schema, with personal, agent and business balances keyed by signed-in user and area. The new Business endpoint uses the Business cookie. Test card approval, decline, wallet and pending bank transfer resolution are separate from real orders and settlement. The simulator never pays a payroll batch, approves an application, issues a real card, vends airtime or changes real limits. Product-specific forms and provider-backed workflows retain their existing guards. The test control is a separate checkout, not an assertion that real fulfilment works. Original administration and independent approval rules are unchanged.

251 isolated integration tests passed, including all action groups, concurrent retries, stale revisions, receipt history, failure and transfer resolution checks, and isolation from financial transactions. Rollback for the domain is the protected synthetic Preview dpl_316JVJa7Jet1ygXrcXKD29dGZ9Sc. Reverting to that deployment switches back to test accounts. Never import their authentication or transaction data into the original database.

### 29 December 2026 · Customer checkout on the normal routes

Removed the floating payment launcher. When NEXT_PUBLIC_TEST_CHECKOUT is enabled, the customer shell renders a route-specific simulation instead of a disabled preview on supported payment paths. Home, Wallets and Activity use the same personal simulation account. Existing financial records stay separate and remain accessible from Activity. The customer can review, enter the actual four-digit transaction PIN, and see a simulated result. Staff approvals, financial provider dispatch and actual payroll are separate. Business pages have contextual simulation forms alongside their existing workflows. They do not settle business documents.

Local bank transfers and withdrawals use a bank selector, masked saved accounts, and fictional destinations. The list includes the app's bank catalogue, not a certified live directory. International transfers model USD, GBP and EUR payouts from NGN. USD uses the configured platform rate and spread. GBP and EUR use the existing transfer module's fixed test rates. The server recomputes quotes. Card details are fictional. Issuance, limit changes, spending, freeze and unfreeze change only the simulation. Goal deposits and releases move simulated naira between savings and available balance. No live delivery, travel activation, vendor service, card issuance or real account validation.

Migration 0131 adds an owner-scoped private contact phone table. Changes to contact phone leave credential, recovery and verification phone untouched. The integration suite checks this separation, including readback and cross-user isolation. PIN setup now rejects concurrent replacement. The mock route checks the real PIN and uses the existing lockout controls. Never save a PIN with a receipt. Changing an existing PIN still requires its normal email code.

Offline Chrome exercised Home, Services, Wallets, My cards and Profile, account contact entry, PIN entry and 22 simulated operations. The harness rendered application components with synthetic transports and the simulation logic. It is not evidence of a real signed-in Vercel session. Screenshots are local under outputs/Raviion-customer. Chrome logged a macOS helper error during shutdown. The repeated UI run reached its final assertion. Fixed the card background and reviewed the repeat screenshot. Separate unit and fresh-database integration runs passed 356 and 252 tests. The initial lint issue was resolved by using receipt time after payment. Check final build and rollout notes in the local engineering progress log.

### 29 December 2026 · Customer email verification and bank catalogue

The customer release retains Vercel's configured Resend API key and sender on Production only. Keep live payment credentials empty, global mocks off, route-specific simulation on and cron jobs absent. Profile edits cannot redirect verification codes by replacing the sign-in email. OTP dispatch requires a configured sender and a provider acknowledgement. Existing expiry, purpose, throttling, attempt and one-time checks remain in force. Do not log codes or expose test codes to real users.

Fetched Paystack's Nigerian bank directory on 29 December via GET /bank?country=nigeria&perPage=1000. From 302 returned entries, 277 were active NGN transfer destinations. Grouped shared routing codes into 272 searchable choices with names and aliases. This is a static snapshot. Refresh when routing data changes. The 24 non-transfer entries and one USD entry are excluded from NGN payments.

Local TypeScript, lint, route inventory, credential check, build, compiled programme restrictions, 358 unit tests and 252 integration tests passed. The synthetic Preview store was backed up and migration 0131 applied. Its ledger now matches the original account store at 132 migrations. No original account migration required. Browser and promotion results follow in the local progress log.

### 29 December 2026 · Customer PIN, contact security and simulated NGN deposits

The owner reported an expired sender domain after Resend rejected a simulator request. Email dispatch for PIN changes has been removed. Phone edits and transaction PIN changes now require the authenticated account password and current transaction PIN, with rate limits and credential-version checks. Only customers without a PIN see setup. The contact number is not a login or recovery credential. Email-based signup, password changes and recovery do not bypass verification. Restore a verified sender before relying on those flows.

Wallet and Add Money use the mock checkout directly. Each personal account has a stable ten-digit simulation label. It is never used to route money. A transfer remains pending until confirmed or rejected. The synthetic wallet credits confirmed deposits once and retains the receipt in activity. Do not transfer real money to the displayed digits. Vercel production now has NEXT_PUBLIC_TEST_CHECKOUT=true for future builds. Keep live providers disabled. See the local engineering progress log for validation and deployment evidence.

### Business and unified Admin follow-up · 29 December 2026

Confirmed both BN and LTD are disabled at version 1. Eligible management-only owners can explicitly start and save a paused draft. Seed records without field definitions use the existing form template. No published price, payment, submission or government filing is implied. After pricing changes, submission still requires the current enabled version. Do not remove this check. Existing versions may require cancelling and restarting.

Added inline customer and service creation to the invoice composer alongside existing links. Added salary, employment, monthly payroll and commission exports, separate award and estimate views, campaign totals by currency, Admin finance queue counts, payroll fee breakdowns and card exception search. Independent approval and existing programme restrictions remain. Benefit rows support editing, CSV input and a calendar for the first run. Mock batches are dry runs only. The recurring preview calculates three dates without storing a job or dispatching benefits. Card exception decisions remain isolated to the lab. No customer credentials were changed.

The isolated database suite passed 258 tests including draft save and cancellation with intake paused and the existing enabled CAC lifecycle. Hosted review results are recorded in the local engineering log. Further work includes durable mock benefit schedules, full hosted issuer and settlement exercises and published CAC terms.

## 29 Dec 2026 • Registration pricing, direct invoice entry and payroll
- Admin → CAC registration → Pricing, intake & form manages each service separately. Fees use naira and percentage inputs, with versioned effective dates and an explicit authorisation check. Business owners can refresh published prices. Existing applications retain their version. No fees or live intake enabled by this patch.
- Removed the generic test checkout beneath Business pages. Personal mock balances retain a simulation label. No live payment configuration changes.
- New invoices accept customer details and multiple typed services in one transaction. Saved records remain optional. Added a retry test for direct entry and a customer catalogue assertion for published pricing.
- Added payroll register and invoice commission statements with filters and CSV, keeping approval and settlement restrictions. Admin customer PIN clearing supports an exact email or phone, with permission and confirmation. No account PIN has been changed.
- Release checks pending. Last observed public revision a903519.

## 30 December 2026 • Business navigation and statements
Grouped Business navigation, dashboard shortcuts, invoice steps, settings verification entry, and CAC service chooser. Books has overview, document ledger, sales and purchases. The ledger lists documents, not a double-entry journal. Payroll and commission sample statements are opt-in, labelled, filtered and exported independently of actual records. No sample database writes, PIN changes, live adapters or changes to approval policy. Release checks tracked in the local engineering log.

## 30 December 2026 • Business reference screens
Business-only sidebar accordion and light navigation, quick actions, owner ledger history and currency filters, identity choices, Help & rewards and invoice layout, colour, spacing and font controls. Uses existing personal referrals and personal KYC. No new cooperative service, payout promise, provider, savings or withdrawal adapter. Existing invoice sharing and approval controls remain. New activity query uses authenticated verified owner scope and limits the result to 50 entries. Release results in local engineering log.

## 30 December 2026 • Business redesign and portal separation

Local changes based on 4b2bee0. No remote database changes, real transfers, real payouts or email sends. Business uses a dark navigation rail, task shortcuts and direct entries for customers, inventory, reports, security and billing. New CAC application opens the registration service chooser under existing eligibility and pricing controls.

- Business Help uses its own shell, ticket creation, conversation and reply screens. The proxy selects the portal. Session lookup checks product membership. Ticket list, detail and replies require matching owner and portal. Old Business support URLs redirect to the Business desk.
- Migration 0132 keeps explicit portal assignments. Unassigned owners, active team members and CAC draft owners are mapped to Business and others to Personal. Historical tickets are mapped to the owner's assigned portal because the old records lack origin. Review legacy dual-use identities and tickets before applying this in a shared environment. Preserve the original records and plan separate credentials for people needing both portals. Verify backup and restore first.
- Books derives currency-specific postings from issued documents, collections, credits, returns, inventory movements and refunds. Owner adjustments are immutable. Includes account drilldown, trial balance, income, expense, equity and balance checks. Pasted statement comparisons include opposite signs, mismatched dates, currency, missing references, reversals and duplicates. No bank feed or closed-period snapshots. Review opening inventory, tax and historical balances with an accountant before financial reliance.
- Admin referral settings publish a fixed test commission and payout minimum. Verified owners claim qualified referrals once. Mock wallet transfers use revision checks, two synthetic destinations and isolated balances. No provider settlement or accounting impact.
- Invoices accept encrypted draft attachments and shareable text. Binary files stay private. Named style presets are local to the browser, user and workspace. Direct email sends a private link to the matching saved contact address only when explicitly configured. Delivery stays off for local tests. Verify sender domain, provider policy and delivery separately. No live delivery verified.

### Legacy review before 0132

Run in a restricted database console on a restored copy. This counts groups without exposing account identifiers. Review unassigned users moving to Business, especially users with existing personal history. Review explicit Personal users with company roles for a separate Business identity. Invitations alone do not give Business access.

```sql
WITH roles AS (
 SELECT owner_user_id AS user_id FROM business_accounts
 UNION SELECT user_id FROM business_team_members WHERE status='active'
 UNION SELECT owner_id FROM raviion_personal.cac_drafts
)
SELECT coalesce(p.product,'unassigned') AS current_portal,
       r.user_id IS NOT NULL AS business_history,
       EXISTS(SELECT 1 FROM personal_access a WHERE a.user_id=u.id) AS personal_enrolment,
       count(*) AS accounts,
       sum((SELECT count(*) FROM support_messages m WHERE m.user_id=u.id)) AS tickets
FROM users u LEFT JOIN raviion_personal.portal_accounts p ON p.user_id=u.id
LEFT JOIN roles r ON r.user_id=u.id
GROUP BY 1,2,3 ORDER BY 1,2,3;
```

Lab 02 passed 133 migrations and repeat, 360 unit tests, 259 integration tests, lint, TypeScript and production build. Two Personal test mocks were updated after the build to specify the portal, then all integration tests passed again. No signed-in browser or hosted checks performed. Before release test both login directions, historical ticket access and mobile navigation on a protected copy.

## 30 December 2026 • Existing portal access

Protected preview of bc18afa passed signed-in owner and Admin route checks. Temporary automation access removed. Migration 0133 adds an empty, restricted exception table. An individually approved legacy Business identity can retain Personal sign-in. No automatic grants for new users, shared session cookies or cross-portal tickets. Revocation removes only the exception. Synthetic migration and integration tests cover grant, revocation and unrelated accounts. Main release uses disabled providers and no schedules.

## Business dashboard • Collections and statements

Local follow-up to 900bbba. Business performance now includes issued invoices with an unpaid balance after credits and receipts. The selected branch and currency apply. Due buckets cover all overdue dates, today and the next seven UTC dates regardless of sales comparison period. Each group shows at most five invoices in due order with full totals, a dispute indicator and a filtered register link. Recent invoices and follow-up links resolve by ID within the authorised Books snapshot and match currency and branch. No payment or reminder is triggered.

History now orders by entry timestamp and ID. The wallet statement shortcut preserves the selected currency and the activity list explains the 50-entry cross-currency limit. No schema, payment configuration, Personal access or Admin changes.

Isolated lab passed TypeScript, lint, 259 integration and 364 unit tests. Four new cases cover due boundaries, exclusions, limiting details while preserving totals, and invoice route resolution. Offline Chrome rendered BusinessPerformance with synthetic data and stubbed navigation at 1080, 390 and 320 pixels. Switched all groups and checked generated invoice links. Captures in outputs/business-collections. Signed-in navigation to Books and statement downloads on hosted data remain unverified for this change.
Optimised Next.js build passed in the offline lab. No external release.

## 30 December 2026 • Collections release and Business master pass A–L

Released 3a039a1 to GitHub main and the existing konekapp.vercel.app domain. Backout target 900bbba. Dashboard collections, invoice register links and statement shortcuts are live. Nine signed-out checks passed across the three sign-in pages, protected resources and disabled payment endpoints. No shared migration, account conversion, live provider or scheduled job activation. Signed-in production workflows remain unverified.

The next local changes bind recovery codes to the portal and improve workspace search, invoice selection, customer and inventory filters, wallet statements, journal filters, commission reporting, CAC queues, billing search and Business support. See docs/konek-business/41-master-progress.md for source locations, release IDs and remaining acceptance steps. No further release in this pass.

Lab 02 ran studio-int on an isolated synthetic PostgreSQL cluster with 134 migrations and a repeat pass. 260 integration tests in 45 files passed. Later UI changes were checked with normal-build and offline component tests. The final business-unit60 run passed 371 unit tests in 81 files including scenario 11 for NGN and USD. Neither test run reported failures or skips. The optimised Next.js build preserved the legacy route set. Browser checks in a network-denied Chrome profile used bundled components and synthetic responses at widths 1080, 390 and 320. Captures are in outputs/business-statements and outputs/business-ledger. No hosted sign-in or external delivery is implied by this evidence.

Next run scenario 01 with isolated sign-in sessions, then workspace switching, registration and invoice journeys. Preserve legacy dual access, payroll independence and provider blocks.

Final new-types lab pass completed with no TypeScript or ESLint diagnostics.

## 30 December 2026 • c78d075 live and support follow-up

GitHub main and konekapp.vercel.app were verified on c78d0752b0cd6254d21963d69c36ab1d120f1705. The prior deployment at 3a039a1 is the rollback point. See docs/konek-business/41-master-progress.md for release identifiers, guard checks and scenario evidence. No live payment integration, scheduled job, account conversion or production migration was enabled. Nine signed-out production probes passed. Nine focused authentication cases passed before push in lab 02. No production user credentials or sessions were used.

Local work after release adds origin filtering before pagination in src/lib/support/supportService.ts and src/app/api/admin/support/route.ts, source labels, draft-aware resolution text and larger buttons in src/app/admin/support/SupportConsole.tsx. Regression coverage is in src/lib/auth/release.integration.test.ts. A first TypeScript pass identified a broad string type for the portal filter. Explicit undefined and literal checks fixed it. The synthetic test now covers MFA staff access, ticket replies, shared account isolation, grant withdrawal, workspace selection and CSV access after membership removal.

Lab 02 finished 134 migrations and a repeat pass, 261 integration tests in 46 files and 371 unit tests in 81 files. No skips or failures were reported in the final runs. TypeScript and lint passed. The optimised build passed after the final button changes. Vitest warned about future native loading of vitest.config.ts. A separate lab page smoke run waited for exclusive access to the guard socket, then passed signed-out redirects and signed-in server components for Personal Home, Business layout with Overview, Reports, Admin home and Support. It used synthetic cookies and headers with real session storage. This is separate from browser interaction and hosted user verification.

Offline browser checks at 320, 390 and 1080 passed for the Admin queue, switching portal, clearing the thread, a minimum 44 pixel button height and the draft-dependent Reply and resolve label. Synthetic captures in outputs/admin-queue. Chrome logged a pipe shutdown diagnostic after assertions. Disk free space was approximately 1.2 GiB near build completion. Check space before another fresh lab clone. Continue with the applicant and officer browser flow in scenario 03, followed by invoice scenarios 04 and 05. The new support work is local only.

## 30 December 2026 • ba18ec5 release and scenarios 03–05

GitHub main and konekapp.vercel.app now serve ba18ec5a7f717dd71c663bc1a5ece9f74006e8f8, deployment dpl_75HAXfTkrs1LkUzx3Mzgr4kjjZoN. Rollback is c78d075 at dpl_B8G23E5VsVWDsNB3eqxqXCE4Dh5v. The archive contains the support queue changes. No database or build configuration changes in this revision. Checked the prior backup checksum, account store identity guard, linked project, ignored automatic builds, existing protection and disabled providers. No scheduled jobs.

Initial public TCP timeouts triggered rollback. The old release exhibited the same timeout. All nine public hostname checks passed over the project edge with normal TLS, then the requested build was reassigned. Finally all nine passed again through ordinary DNS and the Vercel alias matched before and after the checks. All three sign-in pages returned 200. Protected demo and payment-test routes returned 401. Wallet funding, Business funding and purchases returned 503 programme_unavailable. No signed-in production account or real payment used.

The next work is local. In the isolated lab, studio-int applied 134 migrations on a synthetic socket and repeated them without changes. 262 integration tests across 47 files including the lab-only page smoke case, 375 unit tests across 82 files, new-types (TypeScript and ESLint) and normal-build (optimised Next.js) passed. No failed or skipped cases reported. Vitest warned about its future native config loader. Offline Chrome checked seven component views at 320, 390 and 1080 pixels. Captures in outputs/business-journeys. The browser logged a shutdown pipe diagnostic after the assertions passed. Component responses and file selections were synthetic. No external delivery, filing, refund or checkout took place.
