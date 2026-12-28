# Business and Admin review through 0117

28 December 2026 · Local VS Code checkout · `codex/business-milestones`

[Checkpoint 28](28-business-admin-acceptance.md) covers payroll, approvals, inventory, reporting, customer follow-up, staff access and registration through `9b4d155`. Commit `401e729` contains commission review, identity checklist history and content revisions. This report adds the next Admin tests and supersedes the count of six pending scenarios in checkpoint 28. Read [the scenario register](26-review-cases.csv) for the exact examples and [the design register](26-handoff-coverage.csv) for the supplied screen identifiers.

## Scope and safety

The changes extend existing Business and Admin tools. No Personal portal, public-facing page or customer login was redesigned. The test payment adapters remain in use. All transactions, funding, documents, notices and review cases described here are synthetic. There was no deployment, GitHub push, real email, charge, transfer or production migration. The built-in test adapters cannot certify provider settlement or issuer support.

### Agent network and commissions

Use Admin → Agents → Review accruals. The roster labels its summary as NGN. The detailed review keeps each currency separate and groups accrued commissions by Lagos month. A suspended agent retains existing earnings. Changing the source accruals after preview requires a new review. A duplicate release cannot pay the same rows again.

The test priced a ₦1,000 order at 3% and preserved the resulting ₦30 after the rate changed. Twelve December orders of ₦1,000 at 3.5% then earned ₦420. The fixture began with ₦60,000 in agent float, retained that balance during review and reached ₦60,420 after one simulated payout. The earlier ₦30 was recorded as already paid. Submitting the same source twice, changing a reviewed set, attempting to accrue while pending or suspended, and replaying the release were checked. The underlying product still uses a percentage. A versioned flat fee per eligible order, as described in the design example, remains different.

### Identity and address evidence

Use Admin → KYC configuration → Compare checklists. The new history keeps each active country and tier rule with its method groups. A new review case records the applicable version for each tier, using the global rule where no specific active rule exists. Staff can compare the number of open cases per version. In the test the Nigerian tier 2 rule changed from v4 to v5. A case that opened earlier retained v4. A stale edit failed. Earlier cases whose original checklist was never recorded are excluded from the history figures. These snapshots document the Admin review process. They do not change the Personal eligibility engine.

Use Admin → Agents → Request address proof. Staff can request a new proof for an active, verified applicant with pending membership. The request posts an in-app message. Only an existing verified result created after that request for the same user and identity generation can be attached. Staff cannot paste an arbitrary document key or mark their own proof verified. The applicant remains pending until a separate membership decision. An expired or replaced proof blocks activation via either Admin endpoint. No applicant upload screen or external identity provider was added.

### Content management

Use Admin → Public pages → Preview changes or choose an earlier revision. The editor previews text, section order and publication status. Saving an earlier version makes a new version on the server. It does not change an old row. In the isolated case, two saves based on v13 produced one v14 and one conflict. Restoring v13 produced v15 with the original publication status. The staff editor requires marketing permission for both reads and changes. This extends the About editor that exists in the repository. The public marketing homepage remains outside the design scope.

### Test campaign

Use Admin → Notifications → Returning customers in a simulation-enabled environment. The test counts one active customer with at least two delivered purchases as a returning customer. It requires an email address, recorded email verification and marketing consent. An email opt-out excludes the customer. The reviewed audience is compared again when scheduling and when simulating delivery. The audience key and the budget are checked on the server.

With 800 additional returning customers, 50 excluded and ₦20 per address, the 750 recipients used the full ₦15,000 limit. A one-kobo shortfall blocked scheduling. Cancellation before dispatch prevented simulation. A later opt-out invalidated an existing review. Simulation must be triggered by a staff member at or after the scheduled time. The test schedule is separate from the normal campaign worker. It creates no outbound campaign, email or customer notice.

### Referral review

Use Admin → Referrals → Preview refund on an eligible paid test conversion. A preview needs the original inviter and buyer, the exact credited amount, an explicit qualifying sale in the reward evidence, and a confirmed full refund in the same currency for the same buyer. This is an Admin rehearsal. It records a shared adjustment reference on both test histories and preserves the original reward, transactions and wallet balances.

The existing reward programme totals eligible spend and does not always identify a single qualifying sale. No sale is inferred from dates or amounts. Such a credit cannot be processed by this rehearsal. The synthetic case explicitly supplies that link. An actual clawback, financial journal and retroactive assignment of past sales are outside this change.

## Migration and recovery

| Migration | Purpose | Recovery boundary |
| --- | --- | --- |
| `0116_admin_review_history.sql` | Saves the current content and KYC rows as revision one. Keeps new revisions and case checklists append-only. | Preserve the tables and triggers. A content correction is another revision. Earlier unknown history cannot be reconstructed. |
| `0117_admin_follow_up.sql` | Adds the isolated campaign schedule, address request links and a check before agent activation. | Cancel outstanding simulations through the Admin tool. Keep proof records, notices and audit history. The database rule protects both approval paths. |

No shared database change is authorised by these tests. Retain the verified pre-change backup, confirm encrypted-record access, review the candidate independently and follow the existing incident clearance process before a shared rollout. A code rollback must preserve the new records and account for older clients without a revision or review key.

## Priority 3 and 4 handoff

The earlier [people and payments report](27-people-payments-reporting.md) and [checkpoint 28](28-business-admin-acceptance.md) describe the Business implementation and tests. Use the following list to continue without repeating the verified examples.

| Master document | Evidence available in this checkout | Unfinished work or independent dependency |
| --- | --- | --- |
| 17–18, employees and payroll | Effective compensation, roster errors, encrypted import, December rollover, independent release, mixed results and claim reservation | Employee self-service, reviewed statutory inputs, overpayment recovery and end-to-end signed-in payroll acceptance |
| 19, commissions | Collection-based splits, existing agent rates, paid history and separate currency journals | Fixed-fee programme versions, cross-period targets and recovery of amounts already paid |
| 20–22, accounts, bulk payments and cards | Synthetic beneficiaries, approvals, recovery of uncertain results, limits, masking, frozen-card history | International settlement evidence, issuer approval, protected card reveal and remaining merchant, time period and replacement controls |
| 23–24, business structure and approvals | Branch preferences, departmental allocation, conditional approvals and payment profiles | More granular cross-workspace and warehouse permissions. Preserve the independent reviewer when the design suggests a single-person override. |
| 25–26, reporting and reconciliation | Branch-filtered exports, partial dispatch, statement evidence, unknown deductions and FX, bank matching | Historical multi-currency close, provider evidence and complete verification of all report filters. Slides and documents are offline HTML. Spreadsheet output is Excel XML or CSV. |
| 28, notifications | In-app reminders, per-member read history, duplicate controls and campaign simulation | Outbound channels, retry history, consent across every pre-existing sender, approved templates and delivery evidence |
| 29, administration | Staff suspension, limited queues, identity versions, catalogue changes, closure checks and test reviews | The remaining partial examples in the register, signed-in journeys and wider staff accessibility testing |

Section 27, subscriptions, is listed under Priority 5 in the master order. No subscription charges were introduced.

## Verification

| Check | Observed result |
| --- | --- |
| Local parity | 1,089 source and migration files matched the lab copy. The sorted name and digest manifest has SHA-256 `9f7c09127fb7ada65265c47e9dbaae0793325f6fe8d7913d1100b83c1a9e6db5`. The three checkpoints since `9892e1e` changed 66 distinct application, test and migration files. |
| Quality | TypeScript passed without incremental compilation. Next lint reported no errors or warnings. 340 unit tests in 68 files and 221 database tests in 39 files passed. Counts exclude earlier runs of the same tests. |
| Migration | Empty database installation, immediate repeat and upgrade of a populated 0090 fixture to 0117 passed. Verified a preserved contact, invoice, monthly cycle, receipt and replay. The database was disposable PostgreSQL on a private socket. |
| Production-mode build | 320 of 320 static pages generated. The 51 existing financial route checks passed. The two new campaign methods, address request and referral simulation all returned an unavailable response with no-store headers before database access. Disabled Books, registration and public review checks also passed. |
| Portal bundle | All 53 Business and Admin page entries were present. None of 21 review-only markers appeared in 124 TSX files and 70 compiled assets. This is limited to the searched markers. |
| Browser | The six Admin views in this follow-up passed at 320, 390, 820 and 1440 CSS pixels. Tested over-budget disabling, denied membership approval with a pending proof, opening and closing commissions, switching between draft and earlier content, referral preview and checklist comparison. No page-level overflow occurred. The roster filters were corrected after an earlier 320-pixel failure. |
| Local previews | The combined `outputs/Raviion-V10.3-Business-Admin-117/index.html` gallery includes the 39 previously checked views and the six additional Admin views. Its archive passed the integrity check for 114 PNGs and the index, grouped into 67 sections. The campaign capture shows the simulation component in the Admin shell. Browser responses were synthetic and separate from the PostgreSQL tests. |

### Handoff status

Of 52 examples, **28 passed an isolated scenario, 22 retain partial evidence, and two are excluded**. Cases 38 and 48 are outside the requested portal scope. The pending column has no untouched example left. The 22 partial cases still need work. Start with cases 7, 10–14, 16–18, 20–21 and 24 for staff workflows, then 27–31, 40, 42, 45, 49 and 50 for the remaining access, card and Business examples. See the evidence and gaps in [the case register](26-review-cases.csv).

The [310-entry register](26-handoff-coverage.csv) now records 65 related captures, 24 Admin shell and route checks, 11 shell-only checks, 196 entries still needing individual review, ten excluded destinations and four review aids. A related capture is not full visual acceptance. The initial mobile tier selector shortened the selected label. It now stacks below the country input on phones. A targeted control-width check passed at all four widths and the corrected 390-pixel screenshot shows the full selection. TypeScript, lint, the unit suite, production build, compiled route checks and six Admin browser views were rerun after this layout-only correction. The database suite covered the identical server and migration files.

Priority 3, Priority 4 and V10.3 remain open. The lab checks do not establish a signed-in browser session against the database, physical-device usability, external financial acceptance or approval to release.
