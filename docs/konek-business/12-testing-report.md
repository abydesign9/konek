# Verification report

Local tests used synthetic accounts, Next.js 14.2.35 and disposable PostgreSQL. No production service or third-party settlement was used. The starting checkout included previously staged registration work.

|Check|Starting point|Review branch|
|---|---|---|
|TypeScript and Next lint|Pass|Pass, no lint warnings|
|Unit tests|286 passed|288 passed in 57 files|
|Database integration|139 passed|146 passed in 33 files|
|Production-mode build|Pass|Pass with BUSINESS_BOOKS enabled and payment providers disabled|
|Personal route inventory|Existing script|71 route checks at 390 and 1440 px. 68 successful page responses. Two nonexistent resource IDs and disabled mock checkout returned expected 404s.|
|Business registration|Carried work|Synthetic applicant accepted for pending review after draft and handoff steps|
|Business books|Absent|Mobile customer, service, quotation, separate buyer acceptance, conversion, 70% payment, numbered receipt, desktop PDF and statement after reload|
|Staff|Existing services|Synthetic operator enrollment required approval, rejected premature verification, accepted the valid factor, opened Sales overview, paused a test business and rejected self-restoration|

## Reproduction and limits

Run npm run check for type checks, lint and non-integration Vitest cases. In an isolated cluster run the migration runner and execute Vitest with file parallelism disabled for integration files. Use only the konek_synthetic database and konek_fixture user. The environment did not provide Unix sockets. For the full run temporary test copies replaced the socket-only network check with a loopback check constrained to 127.0.0.1, port 5759 and a loopback-only listener, retaining user and database guards. The lab configured education, invoices and payroll as internal only in the disposable cluster. No production controls or existing repository guard conditions were changed for the harness. The separate browser server used ENABLE_MOCKS=false, KONEK_PROVIDER_DISABLED=true and KONEK_PROGRAMME_REVOKED=true. The staff review used a second disposable database.

Run scripts/check_business_registration.py on an eligible synthetic account without a company. Use scripts/check_business_books.py with an empty verified business, default numbering and one owner. Run scripts/check_customer_v7.py against a separate synthetic account. Each script uses localhost with V7_PORT, V7_TEST_EMAIL, V7_TEST_PASSWORD and V7_CHROMIUM. No credentials are included. Staff testing used an ephemeral local fixture for the operator decision, not Supabase staff access.

The nine focused cases are in src/lib/books/math.test.ts and books.integration.test.ts. They cover money rounding, deposit and payroll validation, conversion, replay, reversal, ageing, historical receipt balances, stock costing, project contribution, service cycles, inactive employees, access controls, private quotation decisions and organisation isolation. They are included in the totals above.

No unresolved baseline or new failures in these suites. This does not establish production interoperability. PDF generation and visibility were exercised, without an exhaustive visual comparison of every template. No live browser comparison of deployed customer or staff data, formal accessibility audit, stress test, bank reconciliation or complete walkthrough of all ten workflows was performed.

## 27 December · continuation from cb7b56a in konek-lab-02

|Stage|Observed results|
|---|---|
|Environment|Network and out-of-lab file probes denied. Isolated Unix socket only. Database konek_synthetic, user konek_fixture, no superuser or database creation privilege. 740 applicable archives verified. No production credentials loaded.|
|Before editing|The first harness incorrectly disabled test simulations. 44 unit cases failed. Restoring the normal Vitest defaults produced 288 passes. 146 integration cases, 90 migrations and no-op replay, TypeScript, Next lint and Next production build passed.|
|Workspace and public page|298 unit cases passed. Build completed with 313 pages. Separate lint caught one unused argument after an error message stopped echoing phone numbers. The subsequent lint run passed after the fix.|
|Contacts|301 unit cases passed in 59 files. TypeScript emitted no errors and Next lint passed. Migration 0091 applied on a fresh database and the second run was a no-op. All 10 Books integration cases passed. Overall 148 of 149 integration cases passed. The existing 20-row commerce retry scenario exceeded 5 seconds under heavy load. It passed at baseline. Its assertions and timeout are unchanged.|
|Quotation revision and final checks|Two additional tests cover competing revisions and a buyer response racing a revision. They still need execution. The build had started before the last quotation changes were copied. It stalled under extreme host load and was stopped. A queued retry was stopped before execution. No final green build, full-suite pass or browser pass is claimed for the latest tree.|

The machine reported a one-minute load above 500. Avoid concurrent tasks. First recheck host health. With normal load, sync the changed source into the approved lab, verify the canary and run the isolated integration suite and unit, type, lint and production checks in sequence. Run offline browser checks separately when a clean build is available. Test the actual sales ticket, reauthentication, invitation, CSV, quote and device flows before release. Earlier browser evidence in this report applies to earlier sources only.

## Latest verified local checkpoint · 27 December 2026 · supersedes stopped build

|Check|Result|
|---|---|
|Source verification|36 changed and new source, test, style and migration paths matched the isolated copy byte for byte. SHA-256 of the sorted change manifest is 5d7418d976db0a7cac4943d01a404a76b874e0653272b622ca9f6a306c6f0ac7. This is a working tree fingerprint, not a Git commit.|
|Prior failures|The 20-row retry test passed in 1.718 seconds under its unchanged 5-second timeout. The follow-up full integration suite passed. A quotation prefill initializer failed TypeScript during a subsequent build. Its explicit return type fixed TS2345.|
|Integration|155 passed across 33 files on an isolated Unix socket with the original repository guard conditions. Includes 16 Books tests, quotation decision versus revision, duplicate conversion, 70/30 service invoices, payment reversal, recurrence, customer edits, imports and access. No database code changed after this run.|
|Unit, type, lint and build|304 passed in 61 files. TypeScript noEmit and Next lint passed. The final production-mode Next build with BUSINESS_BOOKS enabled and external providers disabled generated all 313 static pages. Lint ran separately.|
|Database|93 migrations on a fresh fixture, then a no-op repeat. A separate synthetic fixture started at 0090 with one owner, company, customer, active monthly invoice and receipt for a 70% payment. Applied 0091–0093 and compared the selected original fields byte for byte. New contact revision was 1, nullable metadata remained empty and migration replay was a no-op. This was not a production backup restoration.|
|Sandbox|Canaries denied external and loopback TCP, external Unix sockets, database configuration and external documents. PostgreSQL used konek_synthetic and an unprivileged konek_fixture role without TCP listeners. The fixture cluster stopped after testing.|
|Compiled release check|All 51 financial POST handlers from the current production gate list denied actions with the expected 404 or 503. Business registration is separately covered in the integration test. Disabled Business Books GET and POST returned 404 with no-store. The first external checker omitted await for the async Books module. The corrected checker passed without application changes.|
|Browser|Offline Chrome 159 component harness with a fresh profile, synthetic fetch responses and navigation stand-ins. Retry, prefilled edit, actor and membership changes, sign-in recovery, stage command and 14-day schedule payloads were exercised. No page overflow at 320, 390, 768 or 1440 pixels. The first screenshots showed line amounts breaking at small widths. After the CSS change, rate and amount cells passed single-line checks at 320 and 390. The post-fix browser, unit, type, lint and build checks passed.|
|Limits|The browser harness did not connect to a live Next server or database. No new authenticated end-to-end run for Personal, admin, support message delivery or a separate buyer browser. No real transaction, live provider validation, external message, Vercel deployment or production database change.|

The integration and browser tests verify separate layers. Do not carry forward older whole-app browser results as evidence for this revision.

## 27 December · 0094 through 0098

- The approved offline harness denied TCP, external sockets and access to protected host files. Fresh socket-only konek_synthetic under konek_fixture applied all 98 migrations and a repeat did nothing. Separate populated 0090 to 0098 upgrade compared the original contact, invoice, receipt and monthly cycle before and after. Same rows and successful replay.
- 306 unit cases passed in 62 files. The registration model checks both cost policies, discount limits, conditional answers, declarations and ownership totals. 163 integration cases passed in 34 files. Books accounts for 22 and the two assisted registration scenarios cover unregistered and registered-business paths. Personal authentication, profile, existing application, workspace, admin operations, governance, enrolment, ledger controls and production guard suites passed. No tests were skipped to obtain these counts.
- An earlier test helper inferred a UUID template literal and rejected a string at type check. Explicit actor types fixed it. Standalone TypeScript and lint checks passed. The earlier through-0097 production-mode build generated 319 pages.
- The offline Chrome companion used synthetic fetch responses with no database or network. It verified workspace retry and expiry, revoked access, customer form payload, quotations, recurring billing, the credit-adjusted balance, reminder payload and private-link payload. The registration centre, form, staff queue, builder and guest invoice rendered without horizontal overflow at 320, 390, 768 and 1440 px. Captures include both desktop and mobile customer profiles. The 34 PNG dimensions and the 35-entry preview archive were checked. After the last assertions, the sandbox blocked a GoogleUpdater Mach service during browser shutdown. The browser test process returned zero. No sandbox policy was relaxed.
- This companion does not test a signed-in browser connected to a real API, payment settlement, banking approval or a genuine CAC decision. Receipt print output, adverse document content and the full officer permission matrix require additional acceptance testing.

### 0098 final build result · passed

The first build of the final tree was stopped during memory pressure. Its incomplete output was rejected. The 1152 MiB retry ended with kill EPERM when the service-worker minifier tried to terminate a worker. No access was widened. The final run in konek-lab-02 limited automatic worker sizing to two CPUs, Node old space to 1392 MiB and UV_THREADPOOL_SIZE to two. It used the same application source, production-mode Next build and type checks. The build exited zero, produced a nonempty BUILD_ID and generated 319 of 319 pages. The separate lint command passed. Compiled handlers returned the expected denials for 51 financial POSTs, disabled Books GET and POST, guest invoice review and both registration handlers. The final build and denial checks both returned zero. Evidence in work/konek-lab-02/tmp/business-limited.log. The lab-only resource controls are outside the application checkout.

### 27 December · Authenticated registration handlers after 88ed0e8

The new registrationRoutes.integration.test.ts suite invokes both POST handlers using synthetic users, PostgreSQL, customer password verification, staff authenticator challenges and signed sessions. An in-memory cookie jar replaces the Next.js cookie transport. No network, external identity check, payment processor or real filing is involved.

- A non-member workspace request and staff access to an unsubmitted case were denied. After a manager changed the assigned officer, the previous officer lost case visibility, document access and the ability to reply. The replacement could retrieve the file and the internal note. Customer history excluded the note.
- A confirmed case kept its original fee and requirements after a new price was published. A refund before a request, an unauthorised manager, a duplicate request and a mismatched amount were rejected. Two simultaneous finance decisions on the same revision returned one 200 and one 409. The customer history contained one confirmation and one matching refund. A new case required the new version. Revoked customer and finance sessions returned 401.
- Both scenarios passed on their first run. A separate 20-row payroll test exceeded five seconds and the following wallet test observed a difference of 15,000 minor units, the amount of one row. The tests share a wallet, so unfinished asynchronous work could affect the later balance. Only the payroll test deadline changed to 30 seconds. All settlement, retry, correction and balance assertions remain intact.

#### Follow-up verification result

- The fresh focused rerun passed 35/35 across five files. The payroll case finished in 10.533 seconds, followed by a successful unchanged-balance check.
- Under high host load, the first complete integration rerun reported 151 passes and 14 five-second timeouts. The unit run reported 304 passes, a five-second PIN lockout timeout and a failure attributed to the next test with a stack in the preceding fifth-attempt assertion. These attempts failed. Standalone TypeScript and Next lint passed.
- The final isolated run used Vitest with one thread worker, no file parallelism and 60-second test and hook deadlines in the lab only. All 306 unit tests across 62 files and 165 integration tests across 35 files passed, with no skips. All four PIN tests passed. The 20-row payroll test took 1.518 seconds and the subsequent balance check passed. The focused 35 are included in the 165.
- A new socket-only synthetic database applied all 98 migrations. Replay reported migrations up to date. External TCP, loopback TCP and the outside Unix socket were blocked. PostgreSQL stopped at completion. No application, release configuration, PIN policy or migration changes followed the 319-page build at the implementation checkpoint.

## 27 December 2026 · 0099

The first 36 focused cases and static checks passed. The populated migration test incorrectly copied 0099 into the 0090 baseline and stopped before loading fixtures. Correcting the excluded versions restored the intended baseline. The subsequent 37 focused cases, populated upgrade through 0099 and replay passed. Final offline run passed 309 unit tests in 63 files, 167 integration tests in 35 files, standalone TypeScript, lint, the 319-page build, all 51 compiled financial denials and disabled Books, registration and invoice handlers. Focused cases are part of the total.

The offline browser’s obsolete external-file probe was replaced with the current brief. It verified denied access before running. Chrome 159 exercised the customer, workspace, credit and schedule interactions and rendered registration, checkout, queue, builder and invoice views. All 38 images passed width and file checks. The sandbox blocked a Chrome updater Mach service during shutdown after the assertions. Browser components used controlled responses. Database and authenticated handler tests were separate. No end-to-end signed-in Vercel browser session was verified.

The Neon test store was backed up across 197 tables. Migration 0099 verified original rows in the transaction, preserved 16 synthetic users and five staff factors, and verified the restricted role cannot edit schema history or tester grants. No claim of a production migration or full backup restore.


## Billing through 0101 · 27 December 2026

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

## 27 December 2026 · Billing and development checkout through 0104

The final network-denied lab run passed all 311 unit tests in 63 files and 182 PostgreSQL integration tests in 36 files, for 493 total. The 52 focused tests are included in that total. Standalone TypeScript, lint, the 319-page production build and all six final runner stages passed. With features off, both Books methods, invoice review and both registration handlers rejected access. All 51 compiled financial POST routes returned their expected denial. The tested database was a disposable Unix-socket-only fixture. Migration history reached 104 and replay made no changes. A separate populated 0090 upgrade retained existing samples through 0104.

The Chrome companion exercised the components with controlled responses at 320, 390, 768 and 1440 pixels. It checked the corrected invoice payload, selected refund receipt, file sharing checkbox, normalised logo, delayed reminder history, attachment visibility, card decline, transfer confirmation, test reversal and print isolation. All 110 gallery captures loaded offline. Each of three branded sample PDFs contained the expected 50 items in order on five A4 pages, repeated headers, final terms and totals. All 15 pages were inspected. See report 23 for scope and limitations.

## 28 December 2026 · Billing and sales orders through 0106

The full database sweep passed 192 cases in 36 suites. The unit sweep passed 314 cases in 63 suites. Total 506 without double-counting narrower reruns. The test harness used one worker, offline package resolution and disposable synthetic data. The populated migration exercise starts at 0090 with an existing customer, invoice, monthly cycle and payment, runs through 0106 and verifies replay. No shared migration was attempted.

Business coverage includes Books commands, signed session routes, workspace membership, assisted registration, stale revisions, receipt invalidation, scoped guest history, ineligible operations and concurrent fulfilment. Personal regression includes authentication, wallet, ledger and payout controls. Admin regression includes operations, enrolment and governance. Remaining browser scope and release limits are in [report 24](24-orders-and-invoice-lifecycle.md).

The final isolated run passed TypeScript, lint with zero warnings, all 319 production build pages and all 51 compiled financial denials. The compiled registration, invoice review and Books endpoints stayed closed with their features off. All seven lab steps exited successfully after the final edits. The populated migration rehearsal and repeat run passed through 0106. No production endpoint was exercised.

Offline Chrome exercised the Books, registration and buyer views with synthetic responses. Both blocked and permitted duplicate review, selected salesperson, expense association and completed-order profitability passed. The final gallery has 35 views and 178 captures. All files decoded in a second offline browser run. See [24](24-orders-and-invoice-lifecycle.md) for test boundaries and remaining dependencies.

## 28 December 2026 · Local regression through 0108

The final database and non-database suites pass 514 automated tests, comprising 314 in 63 unit files and 200 in 36 database files. This includes all 53 Books service tests. Do not add focused repeats or browser checks to that count. TypeScript and the separate lint pass are clean. The lab used an isolated socket, a synthetic database and a disposable identity. Its network, outside-file and protected configuration probes denied access. Database checks reported zero currency mismatches, unbalanced groups, negative wallets, cache discrepancies and duplicate settlements. These counts describe fixtures only.

- **Personal.** Automated coverage includes sessions, profiles, wallet funding, identity, purchases, cards, eSIM and education. No hosted account or customer record was used.
- **Business.** Covered workspace membership and revocation, historical documents, order quantities, stock reservations and transfers, budgets, supplier returns before and after billing, independently reviewed reimbursements, encrypted evidence, settled card verification, mixed payroll outcomes and offboarding. The private read for a preparer returned no salary documents, profiles, compensation or cycles.
- **Admin.** Operations, governance, enrolment, registration routing and provider review suites passed. Hosted sign-in and full operator acceptance remain separate.
- **Failure history.** The first focused 0107 run hit a role variable error that cascaded through fixtures. Fixed the workspace read and repeated the tests from fresh records. No failing automated cases remained in the final run.

See [report 25](25-operations-and-payroll.md) for the build, browser verification and limitations.

The populated upgrade drill carried a contact, invoice, monthly cycle and receipt from 0090 through 0108 and passed replay. The final application build generated all 319 pages. All 51 compiled financial POST denials passed alongside the disabled Books, registration and guest invoice checks. The final extra hospitality test changed only the integration test file. It was included in the 200-test database run. No live integration was used.

## 28 December 2026 · Portal design checkpoint

The isolated run passed 316 unit and 201 PostgreSQL tests, TypeScript, lint, a 319-page build and 51 compiled financial denials. The offline browser covered 24 views at four widths. See [verification and limitations](26-raviion-portals.md#verification-on-28-december-2026).
