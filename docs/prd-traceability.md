# Konek PRD traceability

23 December 2026 · Phase 1 · Candidate cdb45456

Status describes the existing implementation. Each evidence path identifies the relevant source or the closest existing integration point for a missing feature. Acceptance checks are planned unless the progress log records an observed result. Switches are proposed policy keys, default closed. No release is authorized.

The brief retains Next.js, PostgreSQL and the PWA. The proposed Java migration and native rewrite are deliberately deferred. The existing own-bank rule stays separate from the proposed UK family remittance service. Business VTU batches cannot stand in for cash payroll. Preserve technical identifiers while product branding and legal entity are reviewed.

| Section | ID | Status | Source evidence | Planned change | Acceptance check | Proposed switch | Dependency |
|---|---|---|---|---|---|---|---|
| 1 | UX-01 | Partial | `src/app/wallet/withdraw/page.tsx` | Show currency, expiry, fees and net receipt | Expire a quote and require confirmation | quotes | Price schedule |
| 1 | UX-02 | Partial | `src/app/transactions/page.tsx` | Restore pending instructions by reference | Reopen after timeout with one reference | history | Stable status model |
| 1 | UX-03 | Partial | `src/app/layout.tsx` | Audit keyboard, reader, low bandwidth and preview privacy | Complete unverified exploration without a debit or cross-workspace data | navigation | Device and accessibility review |
| 2 | ID-01 | Partial | `src/app/signup/page.tsx` | Add residency, terms version, second factor and consent | Reject duplicates privately and prohibit identity rerouting on decline | identity | Policy and hosted verification |
| 2 | ID-02 | Partial | `src/lib/business/businessService.ts` | Record ownership, authority and product-specific KYB | Expired approval blocks initiation while support and statements remain open | company | Partner KYB rules |
| 2 | ID-03 | Partial | `src/lib/business/teamService.ts` | Bind invites to membership, revoke sessions and approvals | Replay an expired invitation, remove a member, test old sessions and closure with claims | team | Session revocation model |
| 3 | REC-01 | Simulated | `src/lib/dollarAccount/dollarAccountService.ts` | Validate named receiving rights, owner, provider and currency | 500 USD gross less 4 fee gives 496 once. Hold cross-currency and retired-detail events | receiving | Issuer permission and settlement evidence |
| 3 | REC-02 | Missing | `src/app/wallet/page.tsx` | Create scoped, expiring request links with decline | Open, revoke and decline without posting | requests | Approved funding route |
| 4 | PAY-01 | Simulated | `src/lib/payout/provider.ts` | Add UK funding, confirmed quotes, bank delivery and returns | Change destination, drop acknowledgement and assert one payment | remittance | UK and NGN permissions |
| 4 | FX-01 | Partial | `src/lib/dollarAccount/convertUsdToNgn.ts` | Record provider execution separately from ledger conversion | Reject expiry and retain converted NGN after payout failure | fx | Binding quote and treasury agreement |
| 4 | WD-01 | Simulated | `src/lib/withdrawals/withdrawService.ts` | Verify ownership and preserve unknown holds | Block third-party withdrawal and reconcile late success | withdrawal | Approved payout connector |
| 5 | CARD-01 | Simulated | `src/lib/cards/cardService.ts` | Use hosted reveal, holds, clearing, fees and closure states | Replay a purchase, reverse once, block pending reveal and offline loads | virtual-card | Issuer components and fee terms |
| 5 | CARD-02 | Simulated | `src/lib/business/businessCardService.ts` | Scope employee controls and separate physical shipping | Revoke assignee, enforce limits, test replacement and failed issuance | expense-card | Issuer and fulfilment approval |
| 6 | ESIM-01 | Partial | `src/vendors/esim/esimAccess.ts` | Protect activation, requery delayed orders and track cancellation | One delayed QR, usage, recovery, top-up, refund and UK/NG device trials | esim | Supplier approval and actual devices |
| 6 | BILL-01 | Simulated | `src/vendors/registry.ts` | Add approved biller validation, delivery and token recovery | Verify meter, price change, failed delivery and refund | bills | Operator-specific contract |
| 6 | BILL-02 | Partial | `src/lib/marketplace/purchase.ts` | Save favourites by consent and requery pending tokens | Repeat requires confirmation and never resubmits pending order | repeat-purchase | Provider status endpoint |
| 7 | EDU-01 | Missing | `src/app/buy/exam-pin/page.tsx` | Add dated school directory and official routes | Expire stale instructions and enforce exact NGN amount | directory | Institution review |
| 7 | EDU-02 | Missing | `src/app/page.tsx` | Provide scoped sponsor invitations and allocation locks | Revoke access and race two sponsors against remaining amount | sponsors | Consent policy |
| 7 | EDU-03 | Missing | `src/lib/payments/index.ts` | Validate payee, reference, expiry and permitted splits | One payment where mandatory, separate requests where allowed | tuition | School-approved checkout |
| 7 | EDU-04 | Missing | `src/lib/webhooks/webhookFramework.ts` | Store pledge, initiation, receipt, delivery and allocation independently | 3000 plus 2000 GBP pledged leaves zero paid until confirmation | tuition-status | Institution allocation evidence |
| 7 | EDU-05 | Missing | `src/lib/ledger/refund.ts` | Track original-payer returns and confirmed FX differences | Process a partial refund with no duplicate or wrong payer | tuition-refund | School return policy |
| 7 | EDU-06 | Missing | `src/app/page.tsx` | Date calculator content and capture lender-specific consent | Withdraw consent before handoff and ensure no debt is created | lender-referral | Legal and lender approval |
| 7 | FAM-01 | Missing | `src/lib/notifications/send.ts` | Allow decline, blocking and cancellation of family reminders | Expired request cannot send a reminder or debit | family | Sponsor controls |
| 8 | BIZ-01 | Missing | `src/lib/business/businessAccountService.ts` | Add secure guest checkout and receipt export | Verify payee visibility and settle one invoice once | collections | Merchant agreement |
| 8 | BIZ-02 | Missing | `src/lib/business/feeStatementService.ts` | Version invoices and track partial payment, tax and overpayment | Stop reminders on payment or dispute, queue excess | invoice | Invoice model |
| 8 | BIZ-03 | Missing | `src/lib/bulk/bulkBatchService.ts` | Separate cash payroll from VTU and validate CSV rows | Reject duplicates, mixed currencies, missing beneficiaries and insufficient funds | payroll | Approved business payout |
| 8 | BIZ-04 | Missing | `src/lib/business/teamService.ts` | Require independent approval of immutable batch version | 18 successful, one failed, one unknown. Retry only confirmed failure. Block self-approval | batch-approval | Row-level reconciliation |
| 8 | BIZ-05 | Missing | `src/lib/business/teamService.ts` | Scope education agent access to consented invoice status | Deny access to unrelated records after revocation | education-agent | Contracts and demand |
| 9 | ADM-01 | Partial | `src/lib/admin/permissions.ts` | Add staff MFA, masking, sensitive audit and independent release approval | Test role boundaries, data timestamps and missing feeds | admin | Staff identity and audit policy |
| 9 | ADM-02 | Partial | `src/lib/support/supportService.ts` | Track partner deadlines, priority, assignment and evidence | Move a case across all waiting and closure states | cases | Signed service levels |
| 9 | ADM-03 | Partial | `src/lib/ledger/refund.ts` | Split proposal, independent approval, provider repayment and ledger correction | Reject self-approval, excess refund and duplicate replay | refund | Finance approval policy |
| 10 | TECH-01 | Verified | `src/app/layout.tsx` | Retain Next App Router and typed modules, defer Java and native rewrite | Swap a contract fixture while preserving the client response | platform | Gap review overrides proposed rewrite |
| 10 | TECH-02 | Partial | `src/lib/security/mockGuard.ts` | Enforce runtime separation, private configuration and reversible releases | Production-mode missing keys must disable initiation | environment | New capability policy |
| 10 | TECH-03 | Partial | `src/lib/webhooks/webhookFramework.ts` | Use transactionally persisted work, stable keys and protected uploads | Crash after acceptance and resume by original reference | dispatch | Durable worker |
| 11 | DATA-01 | Partial | `src/lib/ledger/types.ts` | Add workspace, currency scale, UTC, owner and precise quote records | Rebuild statements with consistent fees and scope | records | Finance-approved model |
| 11 | DATA-02 | Partial | `src/lib/ledger/postJournal.ts` | Enforce atomic holds and linked balanced corrections | Two 80 USD requests against 100 reserve at most 80. Reconstruct balances and test 100/98/2 | ledger | Database concurrency proof |
| 12 | PAY-02 | Partial | `src/lib/ledger/reservationRecovery.ts` | Track independent funding, FX, payout and return transitions | Late success, unknown, rejection and partial return preserve one outcome | settlement | Provider status evidence |
| 12 | EVT-01 | Partial | `src/lib/webhooks/webhookFramework.ts` | Authenticate, durably deduplicate and sequence events | Reject invalid signatures and replay older callbacks without regression | webhooks | Partner verification contracts |
| 12 | EVT-02 | Partial | `src/lib/payout/notices.ts`, `src/lib/payout/instructions.integration.test.ts` | Adjustment push retries tested in isolation. Extend independent delivery to other receipts and channels | One masked receipt for duplicate events despite email failure | notices | Approved delivery channel |
| 12 | REC-03 | Partial | `scripts/reconcile.mjs` | Match provider and bank reports by reference and currency | Classify missing, late, duplicated and mismatched rows after outage | finance-close | Settlement fixtures |
| 13 | PART-01 | External approval required | `src/vendors/registry.ts` | Track contracting entities, shared dependencies and permissions | Block unsupported residency and shared-bank backup assumptions | permissions | Contracts and counsel |
| 14 | PART-02 | External approval required | `src/lib/config/financialConfig.ts` | Version fee terms and volume scenarios | Prevent publication of unapproved charges | pricing | Written cost examples |
| 14 | PART-03 | Partial | `src/lib/partners/partnerService.ts` | Record route state, sponsor, review expiry and health | Pause unapproved alternatives with next update | routes | Partner escalation owners |
| 15 | FAIL-01 | Partial | `src/lib/marketplace/failover.ts` | Distinguish rejection from unknown, pin issued assets and original orders | Drill outage, late delivery, rejected identity, no blind switch and approved restore | failover | Proof of non-acceptance |
| 16 | SEC-01 | Partial | `src/lib/kyc/documentStorage.ts` | Document data handling, privileged access, retention, restore and incident ownership | Test isolation, upload controls, lost device and restore before reopening | security | Independent review and incident evidence |
| 17 | API contracts | Partial | `src/app/api/v1` | Map existing handlers to versioned OpenAPI and workspace authorization | Verify 202, 403, 409, 422, 503, cursor history and stable IDs | api | Final schemas and error model |
| 18 | API-01 | Missing | `src/lib/payout/provider.ts` | Add GBP funding, server quote and NGN delivery timeline | 500 GBP at 1950 gives 97500000 NGN minor units for zero-fee fixture | send | Remittance permission |
| 18 | API-02 | Partial | `src/lib/idempotency.ts` | Scope request hashes to workspace and retain unknown instructions | Replay same body and return conflict for changed payload | idempotency | Durable operation identity |
| 18 | T01 | Partial | `src/lib/webhooks/webhookFramework.test.ts` | Exercise end-to-end event ordering | Two taps, duplicate callbacks, older event, one transfer and balanced posting | payments | Integrated fixture |
| 18 | T02 | Partial | `src/lib/ledger/reservationRecovery.test.ts` | Recover accepted orders after worker restart | No backup payment, original outcome reconciled | recovery | K-01 and K-02 |
| 18 | T03 | Partial | `src/lib/security/mockGuard.test.ts` | Check every initiating API plus support continuity | Reject hidden service through old client while keeping cases and history | capabilities | K-03 |
| 18 | T04 | Partial | `src/lib/business/teamService.test.ts` | Verify cross-tenant and personal resource scoping | Reject foreign batch read, approval and export | workspace | Membership lifecycle |
| 18 | T05 | Partial | `src/lib/ledger/refund.test.ts` | Trace returns through clearing and delivery failures | Partial refund, chargeback, delayed clearing and failed eSIM settle once | returns | Issuer and provider evidence |
| 19 | Build completeness | Partial | `docs/HANDOVER.md` | Inventory modules, lifecycle, tests, switch and rollback per slice | Fresh and upgrade rehearsals plus outage and restore drills | internal | All module evidence |
| 20 | REL-01 | Partial | `src/lib/config/platformConfig.ts` | Default new services off and enforce route and cohort on server | Require 20 supervised successes, 10 users, seven clean days and failure drill before expansion | release | Two signatories per approved route |
| 4 | K-01 | Simulated | `src/lib/payout/instructions.ts`, migration 0057 | Hold before dispatch, never resubmit, reconcile by reference | `instructions.integration.test.ts` and `browserRequest.test.ts` cover lost acknowledgement, module restart, delayed settlement and retries | withdrawal | Live provider approval, authenticated status adapter and operational reconciliation outstanding |
| 6 | K-02 | Simulated | `src/lib/marketplace/purchase.ts`, migration 0058 | Atomic dispatch identity and hold, original-order recovery | `order.integration.test.ts` proves zero fallback after timeout, late success and unchanged quote | esim | Live provider lookup and independent receipt evidence pending |
| 10 | K-03 | Verified locally | `src/lib/security/programmes.ts`, `next.config.mjs` | Deny unapproved activity, protect simulator calls and preserve support | `production.integration.test.ts` checks 34 route handlers, two schedulers, balances and authenticated support | environment | No live programme approved. Deployment and release evidence outstanding |

## Cross-cutting decisions

- Public pages need country-specific availability, illustrated sample balances, verified listing links, accurate fees, sellable destination counts and explicit QR versus activation states. Review `src/app/{landing,personal,business-solutions,pricing,connectivity}` against the same capability service as checkout. Test each disabled route from an old client.
- Defer voice, betting, gift cards, spin, leaderboards, squads and complex campaigns behind controls. Keep history, refunds and necessary support available. Simple referral qualification needs a verified transaction. Preview routes require review before removal.
- The central decision must cover employee and customer roles, company, product, identity scope, contract, limits, cohort, route and mode. Apply to API, queued work, webhooks and recurring distribution. Separate servicing existing claims from starting a new order.
- Pilot candidates need route-specific legal, operational and commercial evidence. Directory content and travel data precede money routes, cards and bills, education and business expansion. Keep each opening independent. No pilot metrics have been recorded.
- Unresolved assumptions include the approved custodial model, financial rounding and rate sources, beneficiary policy, staff MFA, sender and receiver eligibility, education splits, terms, limits and response deadlines. Product and finance owners must confirm them before activation.

## Observed acceptance evidence and remaining gaps

| IDs | What passed in the lab | Further proof needed |
|---|---|---|
| REC-01, DATA-02, T01 | Duplicate USD credit, synthetic GBP/EUR net credits, wrong-currency and closed details, wrong funding evidence and concurrent signed deliveries tested. | Partner evidence and finance-approved ledger mapping. |
| ESIM-01, K-02 | Delayed delivery, mismatched SKU, concurrent recovery and explicit rejection tested. A thrown error now stops the chain. | Live provider status binding and profile evidence remain outstanding. |
| DATA-02, T02, T05 | Concurrent USD 80 holds against USD 100, late success, linked payout return and reversal, full two-person refund and committed conversion replay tested. | External settlement, partial returns and chargebacks. |
| EVT-01, T01, PART-02 | Encrypted signed delivery, exact duplicate deduplication, invalid signature, replay and late funding evidence tested. | Provider-specific event IDs, retention review, independent messaging and settlement drills. |
| PART-03 | Provider dashboard returned a row with computed metrics and routing per test vendor. | Confirm real programme permissions and independent backup capacity. |
| T03, T04, ID-03 | Closed production routes, support inbox access, revoked batch membership, company wallet isolation, admin role invalidation and refund independence tested. Ambiguous team membership now fails closed. | Workspace selection UX, export permissions, staff MFA and deployment verification. |

The current business roles in `src/lib/business/teamService.ts` allow owners and admins to manage teams. Finance can also manage money. HR joins those three for distributions. Marketing and viewer lack those capabilities. This differs from the proposed preparer, approver and read-only finance model. Preserve existing records and add a reviewed compatibility mapping before enforcement changes.

### Safeguard verification update

| Requirement | Implemented and tested in the lab | Still required |
|---|---|---|
| ADM-01 | src/lib/admin/factor.ts and staff login, encrypted TOTP, concurrent use rejected | Managed enrollment, loss recovery, wider access and masking review |
| ADM-03, T05 | src/lib/ledger/refund.ts and RefundPanel.tsx, partial wallet refunds, evidence match, external returns and chargebacks | Verified partner ingestion, mixed journal handling, delayed card clearing |
| REC-03 | src/lib/ledger/settlementClose.ts, personal virtual account entries, fixture statements and persistent differences | Daily scheduling, approved statement imports, all remaining products and manual close sign-off |
| EVT-01 | src/lib/webhooks/webhookFramework.ts, optional provider identity and conflicting signed delivery test | Confirm identifiers per provider and retention requirements |

### Phase 3 A · eSIM marketplace only

| Scope | Current evidence | Outstanding |
|---|---|---|
| Release service and staff console | src/lib/security/capabilities.ts, src/app/admin/releases, migration 0065. Isolated cohorts, grants, ceilings, pause and emergency tests in src/lib/marketplace/order.integration.test.ts. | Full country pair, business, funding, KYB, contract and two-signatory enablement controls across all products. No live sales. |
| Customer availability | src/app/marketplace/StoreStatus.tsx, catalog filter and checkout enforcement. Guarded server-rendered states. | Mobile and browser journey verification, live supplier credentials, contractual coverage, margin and device evidence. |

### Workspace and distribution checkpoint

| Requirement | Local implementation and evidence | Remaining work |
|---|---|---|
| Phase 3 A | Migration 0067, capabilities.ts, bulkBatchService.ts and recurringDistributions.ts. Blocked amounts, stale grants and paused claims tested. | Independent enablement, live partner reviews, remaining service policies and operations alerts |
| ID-02 | OverviewClient and VerificationStatus show pending, rejected and suspended business states. No false success rate on empty reports. | Approved jurisdiction and activity capture, director and beneficial owner verification, evidence and product-specific review |
| ID-03 | WorkspaceSwitcher, requestTeam.ts, teamService.ts, workspaces.ts, 0066 and workspaces.integration.test.ts. Scoped company, expiry, acceptance, role transition and removal verified. | Mobile, concurrent tabs, upstream identity recovery, complete cross-product session revocation and invitation delivery channels |

### Registration checkpoint

| Requirement | Implemented in the lab | External or incomplete |
|---|---|---|
| ID-02 | Registration.tsx, application.ts, businessService.ts and migrations 0068 and 0069. Nigerian CAC form, encrypted ownership and authority fields, consent, exact expected volume and separate reviews for six product types. | Approved evidence ingestion, jurisdiction expansion, case reference provisioning, retention and consent approval, live decision review and customer notifications |
| ID-03 and release policy | productReview.ts checks current proof and ownership for new applications. Business registration denial added to production.integration.test.ts. | Legacy account re-verification, full mobile and multi-tab review and verified product contracts |

### ID-01 · Personal access checkpoint · 23 December 2026

| Requirement | Implementation and local test | Release gate or gap |
|---|---|---|
| Residence, purpose, age, consent | signup/PersonalAccess.tsx, signup/page.tsx, auth/intake.ts, signup and email code handlers, migration 0070. intake.test.ts and personal.integration.test.ts cover unsupported inputs, outdated versions, adult declaration and independent marketing choice. | Simulation only. NG and three interests are provisional. Confirm exact country/product policy, age assurance, accessible mobile flows and legal copy. |
| Contact and repeat sign-in | New personal accounts require email OTP for signup and password login. emailOtp.ts atomically consumes the latest code. Session creation rechecks the password hash under lock. Existing phone-only sign-in remains for legacy users. | Test delivery via isolated doubles only. Require approved email service, stronger factor enrolment, phone migration and full legacy-session review. |
| Recovery | /recover, api/auth/recover, auth/recovery.ts. Email proof and separate saved key, replacement key, password reset, audit, old session removal and 24-hour hold. Failed notices remain pending. Tests cover concurrent use, key replay and notification failure. | Simulation only. Review duration, verified identity escalation, lost-key support, durable delivery retry, admin sessions and payout denial across every route. |
| Browse before approval | New accounts start at tier zero. checkLimits.ts rejects unverified accounts in covered flows. payout/instructions.ts checks identity and recovery holds before new submissions. | Check all old product paths and jobs. Hosted identity, expiry, decline persistence, per-product controls and mobile regression remain open. |

### ID-01 · Current decisions and renewed evidence · 23 December 2026

| Requirement | Implementation and synthetic evidence | Remaining dependencies |
|---|---|---|
| Negative decision across providers | verificationService.ts rechecks under lock. identity.integration.test.ts reproduces the original bypass and checks another method, a delayed success, rejected staff review and an unconfirmed callback. | Independent appeal process, authoritative provider lookup, binding to a hosted session and adjudication of late negative events |
| Expiry and access | 0071_identity_decisions.sql, tiers.ts, checkLimits.ts, instructions.ts, capabilities.ts and account services. Tests cover method and account deadlines, paused transactions, support and statement endpoints. | Approved deadlines, treatment of undated legacy grants, every outstanding worker and product path, stale-device tests |
| Renewal and explicit consent | /api/kyc/renew, renewal.ts, consent.ts, IdentityCard.tsx. Concurrent starts create one receipt. Old liveness no longer grants tier 2. Stale documents cannot approve a fresh generation. | Legal approval of consent, lost-access escalation, real hosted evidence and customer notices |
| Verification experience | KYC hub, BVN, liveness and status pages. Nine synthetic decision tests cover provider, document, expiry, consent, manual review and concurrency. | Needs-information workflow, name mismatch review, assisted appeal, browser, mobile and accessibility acceptance |

### 24 December 2026 · Local synthetic coverage

| Scope | Current evidence | Open acceptance |
|---|---|---|
| ID-01 and team permissions | Migrations 0072–0073, cases.integration, personal.integration and workspaces.integration cover questions, independent decisions, assisted recovery intake, notice retry and session removal. | Hosted identity, evidence intake, staff enrollment, real notice delivery, lost-key restoration approval, legacy policy, accessibility and browser checks |
| ESIM-01 | OrderDetails and DeliveryAccess, protectedDelivery.integration, esimService tests. Personal owner, PIN, issuing provider and profile status are checked. Usage has a sync time. | Guest permission, stock and repricing consent, terms, activation trigger, top-up compatibility, supplier cancellation and credit, independent repayment, real device and partner acceptance |
| BILL-01 and BILL-02 | Connectivity validation, receiptOutcome, mockVtu contract, reservationLifecycle and protectedDelivery. Pending tokens requery the original reference. Personal prepaid receipt retrieval requires a PIN. | Authoritative subscriber validation, fees, consented favourites, repeat confirmation, durable cross-device handling, staff reconciliation, live and browser evidence |

### 24 December · ESIM-01, BILL-01 and BILL-02 servicing

| Path | Implemented and exercised locally | Remaining evidence |
|---|---|---|
| ESIM-01 checkout | Marketplace catalog and PIN screen include NGN wallet total. Recompute the charge and recheck stock, supplier cost, currency and price before reservation commits. Unknown stock and changed totals fail in service.integration.test.ts. | Real-time contracted wholesale quote, supported network, compatibility, activation and cancellation terms, guest eligibility and verified contact. Older marketplace clients need walletMinor in quote. |
| ESIM-01 cancellation | Migration 0074 associates only new mock orders. Personal owner and PIN, unrevealed unused unexpired issue, one request, cancellation and separate simulated credit. Finance review checks exact evidence, amount, owner, original journal and two different staff. Repeated approvals post once. | Authoritative supplier events, wholesale credit matching and close, exception queue, partial cases, regulator and operations sign-off. |
| ESIM-01 top-ups | Same supplier SKU, NGN fixture, unchanged expiry, current identity, availability, limits and fresh consent. One additional allowance per previous total. Receipt links to a new payment. Concurrent repeats share the same settlement. | Real top-up catalogue, operator compatibility and delayed acknowledgement handling. Local atomic simulation cannot model remote settlement. |
| BILL-01 and BILL-02 | Receipt opt-in, owner-only prefill and removal for personal electricity, airtime, data and cable. No PIN or token stored in favourites. Recheck meter after change, choose amount or package, show recipient and confirm with a fresh PIN. Database tests exercise electricity consent, duplicate save, removal, owner isolation and unchanged wallet. | All four mobile journeys, authoritative biller fee and subscriber checks, consent retention policy, accessibility, offline and cross-device retries. |

### 24 December · Payment recovery and mobile coverage

| Requirement | Current implementation and evidence | Remaining acceptance |
|---|---|---|
| BILL-01 | billLookup.ts, billCheck.ts, /api/verify/meter and the personal payment service. Lab proof required inside the debit transaction. Tests cover unknown subscribers, unavailability, stale amount, wrong account, meter type, cable repricing and proof reuse. | Authoritative biller names, fees, package and verification rules, consent copy and provider authorization. |
| BILL-02 and ESIM-01 | /wallet/recovery and guardPersonalOrder. Two real synthetic session records with separate cookie stores created one order and one hold. A different account could not see it. A repeated payment required confirmation. | Browser and physical devices, connection loss, high-volume pagination and long-running cases. |
| Supplier exceptions | 0075, original-payment lookup, reservationRecovery.ts, /admin/dashboard/finance. Tests cover concurrent claims, a wrong reference, original confirmation after a lost reference, and one settlement. | Provider-backed durable lookup after restart, escalation deadlines, staff operations, independent reconciliation and close. |
| Mobile | RecoveryCards and PaymentRecovery. Six static states at four widths passed component geometry checks. | Real iOS and Android, browser assistive technology, complete PIN flows, PWA upgrade and offline testing. |

### 24 December · Phase 3D · Tested NGN slice at 7286522

WD-01 personal ownership, lost payout acknowledgement, single settlement, rejection and return checks passed in the simulator. Funding covered exact kobo, shared request keys, foreign account denial, signed approval, cancellation and interrupted credit recovery. See ngn.integration.test.ts, instructions.integration.test.ts and financialControls.integration.test.ts. Physical mobile, settlement files, late funding returns, real ownership, live evidence and non-personal transfer routes remain open.

### 24 December · Phase 3D decision at e23d52c

| Release | Implemented and exercised in the lab | External acceptance still required | Launch |
|---|---|---|---|
| REC-01 | Expiring USD, GBP and EUR test details, permitted payers, reverified receipts, net credit and CSV | Named end-user custody, networks, availability, sender classes and actual settlement | Blocked |
| REC-02 | Session-bound simulated checkout, private link, revoke, decline, expiry and one payment | Approved payment acquisition, authentication, guest policy and notifications | Blocked |
| REC-03 | Three-source deposit comparison, finance deadlines and full returns with shortfall review | Signed provider and bank feeds, monitored daily delivery, fee recovery and operational sign-off | Blocked |
| FX-01 | Server terms, PIN, expiry, single reservation, confirmed conversion and release | Approved rate source, price locks, treasury execution, funding and audited costs | Blocked |
| PAY-01 and WD-01 | GB wallet fixture, owner-scoped directory, saved payee consent, changed details, dispatch, receipt, rejection and NGN return | UK onboarding and funding, sponsor authorization, bank confirmation, risk and evidence checks, complaints and real delivery | Blocked |

Evidence is in src/lib/money/money.integration.test.ts, ledger/financialControls.integration.test.ts, settlementClose.test.ts, wallet/ngn.integration.test.ts and payout/instructions.integration.test.ts. The lab uses one action endpoint and one owner snapshot rather than the illustrative provider wire formats. The original USD conversion POST now requires the reviewed quote flow. No direct NGN transfer route was enabled.

### 24 December 2026 · Phase 3E · 7bfaefb

| Release | Implemented | Evidence in konek-lab-01 | External or outstanding | Launch |
| --- | --- | --- | --- | --- |
| CARD-01 personal | Reviewed pricing, reservation, controls, load, spend, reversal, refund, claim and close | Synthetic USD and NGN, duplicate and delayed events, unavailable issuer, expiry, suspension | Approved terms and issuer, verified events, hosted reveal and 3DS, reports, notification delivery and devices | No |
| CARD-02 business | Owner assignment to verified staff, company funding, limits, delivery states and replacement | Synthetic company, holder activation, scope and revoked membership | Issuer programme, address and shipping partner, complete business journey and independent close | No |
| Servicing | Masked history, original order checks, local block and finance queue | Recovery, dispute credit, rejected load, frozen clearing and denied finance access | Positive staff UI acceptance, provider comparisons, unresolved-case ownership, failure drill and signatories | No |

### Phase 3F education · 24 December 2026 · 4e87076

| Release | Implemented | Synthetic evidence | Outstanding | Approved for launch |
| --- | --- | --- | --- | --- |
| EDU-01 directory and tools | Five purposes, two UK fixtures, source dates, expiry and budgets | Expired and unknown instructions rejected, calculator bounds and zero interest | Reviewed destinations, official links, legal sign-off and device tests | No |
| EDU-02 and FAM-01 | Limited invitation, pledge, decline, block, revoke, daily in-app reminders and cancellation | Two payers, expiry, retries, concurrency, block and reminder deduplication | Interactive account and link tests, notification delivery, approved family uses beyond school invoices | No |
| EDU-03 and EDU-04 | Exact NGN quotes, external checkout simulation, separate provider and school evidence | One-payer restrictions, original request scope, conflicting and duplicate events, school allocation | Institution and payment contracts, authenticated partner reports and independent close | No |
| EDU-05 | Payer-only review and cumulative partial or full returns with FX differences | Wrong payer, duplicate and excess return checks | School approval workflow, real return evidence and complaint owner | No |
| EDU-06 | Calculator, revocable consent, independently disabled simulated referral | Refuses missing consent and approvals, withdrawal closes local referral | Named lender, consent text and legal, privacy and partner review | No |

### Business and operations · 24 December 2026 · 83c4775 and 7ad9537

| Release | Implemented | Tested in konek-lab-01 | Outstanding or external dependency | Launch |
| --- | --- | --- | --- | --- |
| BIZ-01/02 | USD invoice lines, discount, merchant tax, expiry, private links, partial payments, overpayment review, receipt and settlement CSV, returns | Immutable issue, token rotation, duplicate payments, partial and final returns | Approved checkout, authenticated callbacks, delivered reminders, provider close and interactive receipt export | No |
| BIZ-03/04 | Separate NGN cash and contractor batches, owner limit, immutable file, row-level holds and reports | 20 rows, one safe retry, late confirmation, invalid files, changed account, revoked reviewer, insufficient funds | Live beneficiary and transfer contracts, document viewing, individual payment policy, devices and independent reports | No |
| BIZ-05 | Owner requests allocation status. Student approves or revokes per obligation. Access expires after seven days | Denied by default, consent, limited status and revocation | Contract, customer demand, secure sending and actual school route | No |
| Business API | Explicit sandbox key grant for invoice lookup only | Closed switch, other key denied, granted read and subsequent revocation | Approved external scope, partner security and limits | No |
| ADM-01 | Existing second factor, permission checks, redacted access history, dashboard timestamps and filtered finance export | Finance and support separation, immutable new audit trail | Complete legacy access review, device accessibility, legal retention, independent review | No |
| ADM-02 | Five queues, masked lookup, assignment, urgent escalation, inbox reissue, deadlines, evidence and versioned transitions | Stale decision and premature close rejected, waiting, closure and inbox deduplication tested | Partner SLA sign-off, escalation and communication delivery, full risk and route feeds | No |
| ADM-03 | Original invoice receipt, return ceiling, evidence, separate checker, balanced USD posting and bounded payroll fee correction | Self and support denied, replay, partial and excess requests, full refund and concurrent fee correction | Original-source external proof, wider manual corrections, independent close and live support exercise | No |

## Phase 4 · 24 December 2026 · `e355b16`

BIZ-01–05 and ADM-01–03 remain partially accepted. See the commerce, governance and restart integration tests for scope. Report cost matching relies on synthetic entries. Route requests have no financial effect.

| Test | Observed evidence | Remaining acceptance |
|---|---|---|
| T01 | One GBP 500 quote received simultaneous taps, a changed-body conflict, duplicate simulated dispatch confirmations and a delayed earlier rejection. One balanced reservation, conversion and settlement remained | Repeat at the signed partner webhook boundary when available |
| T02 | In a fresh database one process recorded synthetic provider acceptance, lost the response and ended. A different process looked up that exact reference, raced two recovery calls and made zero sends. One reservation and one settlement remained | Repeat with contracted provider and abrupt interruption before local result persistence |
| T03 | Production-mode denials, restricted payroll, readable workspace history and original payout recovery | Verify each older client, receipt and case journey during a pause |
| T04 | A second synthetic company denied an unrelated approver access to the desk, memo, approval and export. Revoked membership and changed fees prevented release. A forged statement owner in the URL still returned the signed-in account’s CSV | Exercise actual CSV downloads, founder statements and account switching in separate browser sessions |
| T05 | Separate simulated invoice refunds, card events and eSIM failures with posting and evidence checks | Obtain independent chargeback, clearing and supplier files and reconcile the whole chain |

| Release | Implemented and exercised with synthetic data | Evidence still required | Launch |
|---|---|---|---|
| Travel and tools | Directory, calculators, eSIM delivery and return cases | Content owner review, real installation, cancellation, refund and margin | Closed |
| Send and receive | Quotes, receiving, withdrawals, lookup after lost acknowledgement | UK to Nigeria transfer and USD accounts require separate signed terms, settlement files and supervised pilots | Closed |
| Spending | Card servicing, bill and airtime controls | Issuer, 3DS, operator and delivery tests for each product | Closed |
| Education | Pledges, allocation, refunds and referrals | Institution approval, settlement evidence and independent lender consent review | Closed |
| Business | Invoice, receipt, batch, API scope, agent consent and staff decisions | Approved rails, signed limits, independent close, evidence intake and company device sessions | Closed |
| Shared operations | Controlled holds, policy reviews, route telemetry and corrections | Legacy coverage, accessibility, retention, privacy and incident response sign-off | Closed |

## 24 December 2026 · Phase 4 build and recovery · `aa4f86f`

| Scope | Evidence | Remaining |
|---|---|---|
| T01 and T02 | Duplicate GBP transfer signals, delayed rejection and separate payout recovery process passed again | Independently signed provider callbacks and abrupt crash at the provider boundary |
| T03 | Disabled provider and revoked programme both hid checkout, denied a fresh payment and new reminder, preserved receipt replay, business history, support case and opt-out. Reopening and a separately approved refund were verified | Extend to other legacy clients and actual offline sessions |
| T04 | Signed-in CSV owner and wrong-company checks passed. Five client tests verify the workspace header and discard pending exports on user, workspace, remount or sign-out changes | Separate browser profiles, real downloads, revocation mid-session and screen readers |
| T05 | Partial refund, chargeback, delayed clearing, failed eSIM and return evidence suites passed | Independent settlement evidence and contracted provider exercises |

Coverage is synthetic. See the engineering log for files, commands and remaining dependencies. All release switches remain closed for launch.

## 24 December 2026 · Phase 4 isolated Chrome · `c4b8b2b`

| Journey | Browser evidence | Outstanding |
|---|---|---|
| T01 retry | Dropped confirmation, same request key and amount on keyboard retry. Refreshing the partially paid invoice sent only a view request | Real checkout interruption and partner callbacks |
| T03 closed | Late view and payment results ignored after fragment change. Paused, expired and returned states remove the payment form | Live session revocation and all legacy clients |
| T04 scope | Two Chrome contexts showed distinct invoices and isolated local and session storage. Actual export helper dropped switched company, different user and revoked permission responses. Authorized CSV matched expected data | Authenticated staff sessions, real role transitions, founder statement and complete payroll exports through middleware |
| T05 returns | Refunded amount and net paid visible. Prior ledger and card tests remain separate | Independent supplier and settlement evidence |
| Accessibility | Accessibility tree exposed labeled amount, submit button and status. Tab and Enter exercised reminder opt-in, opt-out and retry. Touch emulation activated a reminder. Verified 2x visual viewport scale, 44px controls and no horizontal scroll | Screen reader announcements, desktop 200% text reflow, physical iOS and Android |

T02 remains covered by the earlier separate-process drill. No additional provider or launch approval.
