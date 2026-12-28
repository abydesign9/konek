# Business and Admin acceptance through migration 0115

28 December 2026 · Local branch `codex/business-milestones` · Previous checkpoint `9892e1e`

## Scope and release state

This pass extends the existing Raviion Business and Admin portals. The customer and Personal screens, public invoice and quote pages, payment provider endpoints, deployment settings, secrets and production data were outside scope. The test card, simulated bank transfer and wallet adapters remain in use. No external money movement, messages, filings or deployment ran. The owner notice in the closure test is an in-app row in a disposable database.

Continue from this checkout and the [implementation log](19-implementation-progress.md). [Report 27](27-people-payments-reporting.md) covers the earlier baseline. [The scenario list](26-review-cases.csv) records what happened in each of the 52 supplied examples. [The screen register](26-handoff-coverage.csv) preserves all 310 design identifiers. A screenshot of a related screen does not certify every state in that screen.

## Priority 3

| Area | What changed | Where to check |
| --- | --- | --- |
| Staff and payroll, sections 17–18 | Calculate from a reviewed roster or select existing employees manually. Only active employees with effective compensation in the correct currency and approved synthetic beneficiaries qualify. The server checks each included row against the employee and payment records. Accepted roster text is stored encrypted. | Business → People → Payroll → Calculate a payroll cycle → Import employee roster. Use `staffId,workEmail,beneficiary`. Only simple CSV up to 100 data rows and 30 KB is supported. |
| Month rollover | The month shortcut computes calendar boundaries in UTC and does not copy an existing approval or payment reference. December stays completed while the January cycle starts in draft. | The browser uses December 2026 to January 2027. The settled database example uses an earlier December and January so the due date is safely in the past. |
| Payroll and bulk release | A new attempt rechecks the internal service state, test programme, business restrictions, independent reviewers and current test beneficiary. Payroll also rechecks the cycle’s available amount and current compensation. A pending transfer can only be reconciled. Reapproval no longer resets completed, failed or pending rows. | `src/lib/books/workforce.ts`, `settlements.ts` and `books.integration.test.ts`. Pause the synthetic service, verify zero attempts, resume, then change policy after the first mixed result. |
| Approval routing, sections 19, 21 and 24 | The owner can combine amount, currency, transaction category, method, department and branch with required reviewers. Multiple rules combine. Missing dimensions retain stricter matching. Payroll derives employment details from the saved staff profile. The preparer cannot sign. | Business → Bulk payments → Approval limits. The limit and conditions share one version. A policy change requires fresh review. |
| Member permissions | Owners create named profiles that narrow an existing finance or approver role for ten Books actions. These cover preparation, review and execution of payroll and batches, commissions and beneficiary decisions. A profile cannot elevate the underlying role. Changes preserve prior decisions and invalidate the member’s earlier signature. Restoring access requires a fresh signature. | Business → Organisation → Team payment permissions. A read-only member cannot assign access. The owner records a reason. Old profile decisions remain in review history. |
| Reimbursements and cards | Rechecked multi-claim reimbursement, duplicate reservations, mixed test payments, holder isolation, permission changes and frozen-card history with the existing regression suite. | No new card number, issuer capability or live funding pathway was created. |

### Boundaries that still matter

The submitted valid roster is recoverable. Invalid input stays in the current form for correction. The member-created staff code is an import label, not a verified identity or a bank account. The payroll source amount is a simulation input. The custom profiles limit the listed Books actions and do not implement a platform-wide role designer. The existing separate manual payroll records, statutory inputs and per-invoice commissions remain. Cross-period targets, recovery after an overpayment, employee self-service and provider-specific daily, weekly, merchant and replacement-card controls remain open. A direct staff override in design case 7 conflicts with independent approval and remains disabled.

## Priority 4 and related acceptance work

| Area | Implemented behaviour and evidence |
| --- | --- |
| Stock and sales | Ten kits at ₦95,000 each reserved with zero recognised revenue. Three dispatched recognised ₦285,000. The stock count moved from 44 on hand and 10 held to 41 on hand and 7 held. Cancelling the remainder released only seven, rejected a stale count and a second cancellation, kept ₦285,000 recognised and created no cash receipt. The original invoice remains intact. Handle any price credit separately. |
| Customer follow-up and notifications | An internal dated reminder is linked to the invoice. Each member’s read history is persisted using server-generated notification titles. Unsettled invoices, disputes and incomplete follow-ups block customer archival. Branch preferences are isolated per member, including an approvals-only grid. No email or SMS dispatch was added. |
| Reporting | The selected branch, visible records, amounts and dates feed the CSV, Excel XML workbook, HTML document, HTML slides and print view. HTML output escapes cell content and blocks scripts and remote connections. The offline browser checked one included and one excluded invoice across formats. Slides and documents are offline web files. No native PPTX, DOCX or XLSX writer was installed. |
| Finance | Finance officers can enter verified synthetic cost and refund values and see gross and net product totals. Incomplete deductions keep fee results unavailable. The ₦1,200 charge less ₦250 provider cost, ₦100 tax and ₦50 pass-through gave ₦800 net. The distinct product test yielded ₦28,000 gross and ₦26,000 net after a ₦2,000 refund. A failed ₦5,000 bill did not enter sales. |
| Settlement | Assignment alone leaves the exposure open. An independently entered, exact transaction, currency and amount match is required. The file and row pair, transaction and case cannot be reused. Opening and resolving a ₦7,000 exception left ₦170,000 transaction value, ₦800 net fees and ₦20,000 product sales unchanged. Matching does not create a ledger posting. |
| Acquisition | Finance receives monthly Lagos-time aggregates for groups of ten or more. Of 100 signups, 42 purchased in the signup month and 21 of those returned the next month. Conversion was 42% and retention 50%. The report has no customer names or contact fields. It is not attributed to a particular campaign. |
| Catalogue | Admin → Rates → Import price sheet. A 50-row file produced 12 additions and 37 reviewed updates. Duplicate row 28 remained visible. The importer rejected an unreviewed duplicate and a stale replay. The mobile preview uses separate price cards. An unauthorised officer could not import prices. |
| Staff access | Suspension requires a listed reason and a current admin management grant. Self-suspension was denied. Two sessions were revoked, three open applications were returned for reassignment and the immutable decision retained the previous scope. The test used three different businesses to respect the one-active-application rule. |
| Registration | The business owner’s consent is bound to the current content revision, service version, encrypted answers and file references. Corrections preserve earlier submissions. A processor could not approve or reassign a case. Official certificate v2 required independent approval. The superseded copy was denied. A single-use pass expires after two minutes. Access is audited. The certificate alone did not enable banking. |

## Database and recovery notes

Apply migrations only in the authorised environment. Use the project migration runner, in order, and retain the pre-change backup before any later shared environment upgrade.

| File | Data affected |
| --- | --- |
| `0112_business_review.sql` | Scope conditions, batch branch and department, encrypted payroll input, dispatch closure, invoice follow-up and member read history. |
| `0113_finance_evidence.sql` | Optional tax, pass-through, refund and rate evidence on report lines. Existing unknown amounts stay null. Immutable bank evidence and matches. |
| `0114_application_authority.sql` | Separate CAC content version, consent records and expiring official document access. Existing submissions are preserved. Historical consent is never fabricated. |
| `0115_payment_profiles.sql` | Owner-defined payment profiles, append-only membership decisions and the profile version on reviews. Existing signatures start at revision zero. The review key now retains decisions across profile revisions. |

Do not delete earlier decisions, releases or columns to roll back. For a shared environment rehearse the backup restore and review the changed review key before release. The populated upgrade test starts from 0090, checks contacts, invoices, a monthly cycle and a receipt, and replays the original action. It cannot certify uninspected production records. Earlier incident clearance, verification of access to existing encrypted data and the independent release decisions remain separate from this local development work.

## Quality check log

| Check | Result on the local candidate |
| --- | --- |
| Source parity | All 1,081 files under `src` and `db/migrations` matched the isolated copy byte for byte. The change covers 44 application, test and migration files. SHA-256 of the sorted path and file digest list is `5ad52832f7bb937216cb76cc9be1089aca44dae6083a2f2e3cf1d73969adf2e5`. |
| Boundaries | The lab denied the network probes, the unrelated socket and reads outside the work area. The isolated database was `konek_synthetic`. No customer records or live provider credentials were supplied. |
| Static checks | TypeScript with incremental compilation disabled passed. Next lint reported no errors or warnings. |
| Unit and database checks | 340 unit tests in 68 files and 215 PostgreSQL integration tests in 37 files passed. The earlier focused runs overlap the full suite and are excluded from the totals. |
| Upgrade | The populated 0090 fixture upgraded to 0115. Earlier records and the original replay result were retained. The later Admin closure fix changes no migrations. |
| Compiled application | The production-mode build generated 319 pages. With providers and programmes disabled, 51 financial POST routes refused requests before database access. The Books GET and POST, registration and invoice review checks also passed with those features disabled. |
| Navigation | All 53 portal pages appeared in the build. A static scan of 123 Business and Admin TSX files and 70 JavaScript assets checked 21 handoff-specific strings, including the preview role selector, case picker and sample unlock code. None were present. This check complements mobile drawer, Escape and staff access tests. It cannot establish that all possible sensitive data is absent. |
| Browser | The offline companion ran 15 focused and 24 regression views at widths of 320, 390, 820 and 1440 CSS pixels. No page exceeded the viewport. Tested selected interactions, including report filters and downloads, reviewed imports, navigation and permission states. The gallery contains 100 PNG captures grouped into 60 sections. The ZIP passed its integrity check. |

The first run with the closure change passed 214 of 215 database tests. A money quote validation test exceeded its 60-second limit during a long pause. The fresh full run passed with the same time limit and application code. The initial staff reassignment fixture also exposed the one-active-application constraint. It now uses three distinct businesses. The constraint remains intact.

### Account closure and funds

Two Admin closure attempts against an owner with a ₦12,000 unsettled business balance left the owner active, preserved the credit and generated one in-app explanation. Closing after settlement preserved the five wallet entries. The service checks linked balances, active restrictions, unresolved attempts, disputes and pending settlements in a transaction. Blocked requests return HTTP 409. The test called the Admin service directly. It did not simulate a customer initiating the request in the Personal portal.

### What remains open

**25 of the 50 in-scope examples passed their isolated scenarios.** Nineteen have partial evidence and six are pending. Cases 38 and 48 concern public or Personal experiences and were excluded. Evidence is recorded separately from design coverage in [the scenario register](26-review-cases.csv).

| Cases | Remaining verification or implementation |
| --- | --- |
| 11, 19, 20, 23, 24, 25 | Test agent accrual across suspension, earlier KYC checklist preservation, a single linked referral reversal, campaign opt-outs and budget, restoration by a new content revision, and the address-proof request on an existing membership application. |
| 7, 10, 12–14, 16–18, 21 | Resolve the proposed staff override without weakening independent review. Complete the identification, transaction investigation, support, acquisition, audit, pricing, deposit and provider scenarios. |
| 27–31, 40, 42, 45, 49, 50 | Verify the remaining card, recovery, search, currency, employee, approval, registration service, expense allocation and workspace switch details against their exact examples. |

[The design register](26-handoff-coverage.csv) has 310 entries. There are 59 related captures across checkpoints, 30 Admin shell and route checks, 11 Admin shell-only reviews, 196 still requiring individual review, ten outside this UI scope and four review aids. These figures count destinations, not distinct browser pages.

Browser evidence used the compiled portal components with synthetic session and network responses. Database evidence used a separate local process. Signed-in end-to-end browser journeys, physical devices, accessibility review, full visual parity, provider acceptance and independent release clearance remain open. Keep the payment adapters in test mode. The local gallery is in `outputs/Raviion-V10.3-Business-Admin-115/index.html` alongside the checkout. Test fixtures and screenshots were kept out of Git.
