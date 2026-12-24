# Local verification and release controls

## K-01 · no release authorized

1. Verify the approved archive, lab restrictions and synthetic database identity before running any code. Stop if new suspicious content appears. Repeat human security review before execution resumes.
2. In the reviewed network-denied lab only, apply migrations to the synthetic database. Confirm version 0057, an isolated Unix socket, and no production data or credentials. Run unit and serial integration tests separately, TypeScript, lint and the production build. Record results and warnings in engineering-progress.md.
3. Confirm one held debit after a lost acknowledgement. Requery using the original reference. Conflicting provider, amount, owner, destination, currency or reference must leave the hold unresolved. Verify one settlement after duplicate success, one release after a confirmed decline and no second submission.
4. For an unresolved attempt, review the instruction, original hold journal and independent provider evidence. Do not infer rejection from age or missing lookup support. Monitor overdue attempts independently of alerts. Do not manually edit a posted journal. Escalate discrepancies to finance. No live provider or real-data checks are authorized in this lab.
5. On a duplicate, unexplained balance or incident, block new payouts, pause automated resolution and preserve evidence. Leave 0057 in place. Restore only a compatible reviewed revision, keeping unresolved holds intact until reconciled.

Before any future release obtain independent approvals, supported route and provider evidence, authenticated callback and lookup tests, settlement and return drills, rollback and restore evidence, mobile regression results, named operational owners and explicit release authorization. The current checkpoint does not meet these conditions.

## K-02 and K-03 · closed production routes

- Keep the approved archive and source manifest separate from generated output. Verify the recovery fingerprint and isolation controls first. Use only the cleared synthetic lab and the guarded scripts documented in the progress log.
- Apply 0058 before deploying compatible code. Do not create historical supplier acknowledgements. Preserve existing attempt rows and holds. On rollback stop new orders and workers, retain the new columns and indexes and reconcile unresolved instructions before enabling any route. Do not send a second order to check an order status.
- Development simulations require local development mode and ENABLE_MOCKS=true. Tests use the isolated test mode. Never configure this flag on a deployment. No new production programme is approved. An attempted KONEK_LIVE_ROUTES activation or a production mock override must fail startup. Provider disablement and programme revocation take precedence over new orders. Cancellation, support, transaction history, disputes, refunds and legitimate verification remain separate.
- Validate with the production integration suite and direct compiled handler checks. Review the provider matrix before changing the deny policy. No credential alone enables a route. Verify per-product readiness and independent signatories before adding a live programme.
- Before any GitHub push, reconcile the recovered source with a trusted remote base, verify the deployment linkage and branch protections, and confirm that a push cannot trigger an unreviewed deployment. Require owner evidence for external containment, credentials and session recovery, a clean build, migration restore rehearsal and signed release gates. Do not send a ZIP containing local caches, environment files or database records.

## Financial controls checkpoint · 0059 through 0061

1. Keep the existing security gate. Verify the reviewed source hash and the cleared lab profile. Do not run the original ZIP. Archive the previous checkpoint and private storage metadata. All financial release switches stay closed.
2. Rehearse migrations on synthetic data first. Version 0059 enforces account currency on new ledger entries, creates finance review records, refund requests and adjustment evidence. The new foreign key is NOT VALID for historical data. Inspect historical mismatches separately before validation. Never edit a posted journal to repair a discrepancy.
3. Version 0060 adds server-side admin sessions and business funding receipts. Existing admin cookies lack the new identifier, so admins must sign in again after a future approved rollout. Role, active-state and email changes revoke current grants. Confirm independent staff access before changing a deployment. Verify the exact browser origin at the intended reverse proxy.
4. Version 0061 adds delivery keys and processing timestamps. Signed bodies require the existing private encryption key, which must be provisioned by the authorized operator. Never put that key in source, logs or this document. Verify rotation and recovery separately. Do not attempt to decrypt historical plaintext as a new encrypted envelope.
5. Match journal totals per currency, wallet balances and cached sums, original payout references, adjustment receipts and open review cases. Compare against independent provider and bank evidence. Fee clearing is provisional and requires finance confirmation. An unresolved review or unexplained difference prevents rollout.
6. Stop new instructions before rollback. Preserve all three additive migrations, order and payout references, encrypted evidence, approvals and corrective journals. Do not roll back to a build that accepts stale admin cookies, charges personal wallets for a business batch, interprets a late event as a second order or lacks encrypted replay support. Use a compatible reviewed forward fix. Keep legitimate history, disputes and servicing available.

### Adjustment delivery · migration 0062

Apply before enabling the updated adjustment reconciler. Verify pending, sending, suppressed, accepted and review counts and oldest due time in adjustment_notices. Investigate cron response adjustmentNotices.unavailable, overdue jobs and adjustment_push_unconfirmed cases. Each invocation handles up to 25 claims, including review and suppression. The existing daily schedule is insufficient for minute-level delivery. Agree on an isolated notification schedule and an alert owner before activation. Do not accelerate unrelated recurring payment jobs to improve push latency.

For rollback pause dispatch, preserve jobs, receipt IDs, reviews and posted adjustments and keep queue insertion active. Check evidence before any manual resend after an ambiguous acknowledgement. Never repeat the payout, FX or credit to trigger a receipt. Do not replay historical adjustments on migration.

### Refunds and staff access

Apply 0063 and 0064 in order in the synthetic lab. Never reuse a posted refund case or clear an unmatched confirmation to make a close pass. Stop approvals for discrepancies. Keep the complete case, audit and journal history. Partial cases leave the original delivered status until the remaining amount reaches zero. External evidence is reconciliation-only and requires authorized ingestion, independent accounting review and an authenticated source before rollout.

Staff sign-in requires an individually provisioned factor. Before any rollout verify the administrator identity out of band, provision a unique authenticator with the authorized operator, test two independent staff accounts and rehearse loss and rotation. Seeds use the existing PII envelope, bound to staff-factor plus the admin ID. A disabled factor prevents further session use. No public enrollment, default code or recovery bypass is available. Keep all existing factors, role grants and audit records on rollback. Pause privileged writes if enrollment or key recovery fails. Never downgrade to password-only access.

### Marketplace release controls

Apply 0065 with the service off. Test eligibility is limited to isolated fixtures. The production environment guard always wins. Never use the test suite to configure a deployment. Role release.pause permits viewing and pausing only. The staff route is /admin/releases. Verify the version, audit row and disabled direct request after a pause. Continue outstanding order lookup, activation, support and reconciliation. Never reopen by rolling back to clients or workers that skip eligibility checks. Retain all policy, cohort and approval records. No capability to lift an emergency or enable live sales is included.

### Workspace and team access

Apply 0066 and 0067 in order with business distributions off. Old active team rows are preserved. New invitations and role proposals expire in 48 hours, pending product approval. A role change interrupts access and invalidates existing distribution permissions and unclaimed batches. Never reactivate a revoked batch, schedule or grant during rollback. Reauthorize each proposed instruction separately. Preserve access to history, support and submitted items. Keep workspace-aware API checks even if a client is rolled back. Verify two tabs, removed users, expired invitations, exports and account changes on the cleared browser and mobile test matrix before release. The pause control cannot enable live distribution.

### Business registration

Apply 0068 and 0069 after 0067. Verify encryption key recovery before taking applications. The closed production route must return 503. Do not use sample evidence, manually approve partner products or grant authority based solely on a reference. A migration does not validate any existing account. Preserve original records and pending reviews during rollback. Pause writes and keep previously submitted applications and history available. A compatible forward fix must retain encrypted reads, consent and approval checks. Independent authorized proof and product decision imports remain required.

### Personal access · migration 0070 · internal tests only

Verify the source and guard manifests before execution. In the approved lab confirm network denial, socket-only synthetic PostgreSQL and the restricted fixture role. Apply 0070 additively, test a second run and compare a fresh install and logical restore. Run personal.integration.test.ts with fake mail, then the full suite. Check rejection before signup, consent persistence, two concurrent OTP submissions, exhausted codes, a password login without a second proof, session revocation, key rotation and the hold. Never record codes or recovery keys in logs or previews.

Keep live registration and recovery closed. Before any expansion approve territory, eligibility, consent, factor strength and risk policy. Require independent verification of sensitive changes, retryable notices to established contacts, no payout bypass, tested lost-key handling and a mobile review. Preserve access to support and existing obligations. For rollback, disable new enrollment and recovery and keep 0070. Preserve proofs, pending notices and active holds. Do not downgrade to a password-only handler for enrolled users or restore revoked sessions.

### Identity decisions · migration 0071 · no release

Verify the guarded source checkpoint and restricted synthetic role. Apply 0071 additively. Test the original cross-provider rejection scenario, a delayed result racing a rejection, expiry at the method and account levels, staff decisions, stale document approval, duplicate evidence, simultaneous renewal and a fresh tier 1 without inherited liveness. Confirm read-only statements and support after expiry. Repeat migrations, restore into a separate empty cluster and compare ledger checks. Do not use real identity numbers, documents or biometric input.

If rollback is needed, pause new checks, staff grants and affected new financial actions. Keep generation, renewal, review and expiry records. Maintain statements and support. Do not restore the former tier-only queries, automatically remove a rejection or reinstate previous evidence. Resume only on a compatible reviewed revision with the denial tests passing.

### 24 December · Cases and private delivery · no release

Use only the approved isolated lab with synthetic fixtures. Check the guard fingerprint, blocked egress, restricted database account and file manifest. Apply 0072 and 0073 in order and verify repeat application and restore. Exercise two distinct active identity reviewers, no grant from an appeal, failed recovery delivery, removal with multiple sessions and an unaffected owner. Test unknown supplier references before confirmation, settlement once, private owner retrieval, postpaid and company exclusions, wrong PIN, expiry, revocation and throttling. An unauthenticated GET must never return activation material. Verify browser cache, PWA offline behaviour, backgrounding, QR handling and mobile installation before release.

For rollback pause new submissions and case decisions, retain both migrations and preserve review history, session revocations, holds and notices. Keep existing reconciliation, refunds, support and receipt history available. Maintain the activation GET denial and credential redaction even on rollback. Do not redeploy the old unprotected receipt, treat an unknown as a failure or generate a replacement order. Coordinate older clients before changing any deployed protocol.

### 24 December · Migration 0074 · lab servicing only

Verify the isolated profile and synthetic role before execution. Apply 0074 before switching code. No historical enrollment or customer backfill. Test the owner and PIN, unrevealed cancellation, blocked activation, two separate worker passes, finance evidence validation, self-approval refusal and concurrent independent approvals. Verify one wallet credit. Exercise changed total, unknown stock, maintenance, repeated top-up, unchanged expiry, and consent before saving a recipient. Recheck denial under production settings. Review the OpenAPI examples in personal-delivery.openapi.json. Older marketplace callers must refresh and confirm a quote with walletMinor.

If rollback is needed, pause new actions first. Keep the schema, finance validation, cancellation checks at activation, evidence and previously posted journals. Keep servicing open cases on a compatible reviewed revision. Do not restore a handler that ignores pending cancellations, erase saved consent without an approved process, reissue an asset, or post manual duplicate credits. Escalate mismatched references for reconciliation. Test browser and PWA caching of account-specific responses before rollout.

### Payment recovery · 0075

Keep activation and purchase gates closed. Apply the additive migration before changing the checkout client. Validate personal and finance sessions independently. Test two sessions with distinct payment keys, a changed or expired verification, an unavailable biller, a price change, repeated supplier evidence and two staff claiming the same case. Compare the original debit, hold and journal counts. Timeouts alone never justify a release. Use the current approved refund process for customer repayment. Do not mark a supplier credit as a customer refund.

Rollback by disabling new purchases and retaining compatible recovery and case reads. Preserve all original transactions, holds, consent, ownership history, verification associations and audit events. Do not reinstate checkout without verification, cached account responses or a client that silently generates another order. Before release run a signed-in mobile test across two accounts and devices, switch offline, check back navigation, switch users, install the replacement worker and verify that no old balance, order or credential can be replayed. Check public asset and push behaviour after upgrade.

### Personal NGN checkpoint · 7286522

Keep new funding, linking, mock completion and payout initiation off in production. If servicing is uncertain stop new orders first. Preserve 0076 and every intent, proof, original key, hold, receipt, adjustment and review. Compare original provider evidence with the exact reference, amount, currency, owner and ledger posting. Do not resubmit an ambiguous payment or release funds based only on age. Keep an unpaid or mismatched item in review. Use forward corrections and an audited reconciliation. Never restore an earlier permissive mock checkout or roll back by dropping the tables. Repeat the lab guards, database, build, production denial, cache and restore checks before any further release decision.

### Personal international money · e23d52c

1. Retain the original isolation and recovery gates. Confirm source hashes, named lab, blocked network and alternate database sockets, synthetic-only role and reviewed migration history. Never transfer the run permission to a new workstation.
2. Preserve 0077 and 0078 and all original references. Disable new instructions first. Never restore the unquoted conversion endpoint as rollback. Quarantine uncertain receipts, requests, conversions, payouts and shortfalls with the finance team. Retain the existing one-day deadline and independently review missing evidence.
3. Reconcile the exact original event, immutable terms, provider reference, owner, currency, fee, amount, recipient version and journal. A reserved source may be released only on definitive failure. If FX stands and bank payout fails, retain NGN. Do not repeat FX, reissue a provider instruction, or silently clear an exception. Only explicitly confirmed full returns including the fee reversal are modeled here.
4. The authenticated tick reads synthetic receipt, decision and report records only for these new workflows. Inspect late or absent inputs separately. A missing daily feed is not proof of settlement. Require independent reports, operator review, approved safeguards and fresh browser/device, denial and restore evidence before any release review. No launch authority is granted.

### Phase 3E card servicing · 7bfaefb

1. Only use the approved isolated lab. Apply additive 0079 after 0078. Maintain the existing wallet and card IDs. Serve reviewed clients and server together. Old issue requests lacking a current price, request key and fresh PIN must refresh. Never roll back to a direct detail response.
2. Stop new orders by product or set the applicable switch, for example KONEK_CARD_BUSINESS_PHYSICAL_USD_DISABLED=true. Use PERSONAL or BUSINESS, VIRTUAL or PHYSICAL and NGN or USD. Verify the catalogue, direct order, load and spending decisions. Confirm local freeze, loss, history and dispute access in the lab. Treat local blocking and issuer confirmation separately.
3. Preserve the servicing worker, lookup references, balances, pending refunds, card claims and immutable journals. Compare every original instruction, amount, currency and generation to independent evidence. Never generate a second order to resolve a timeout. Escalate any difference and suspend rollout. Keep outstanding customer funds reserved until a verified outcome.
4. Roll forward with a compatible servicing build. Do not drop 0079 or rewind posted entries. Rehearse restore in a separate synthetic database. Production remains closed. Require the provider matrix evidence, independent finance close, complaint owner, approved limits, device and browser acceptance and two signatories before any release decision.

### Phase 3F · 4e87076

1. Keep production closed. Apply 0080 and 0081 in order on the approved synthetic lab only. The tuition policy starts internal only on the named synthetic database, fixture role and local socket. Referral policy starts off. Mock overrides cannot enable production. Keep KONEK_EDUCATION_LEGAL_FIXTURE and KONEK_EDUCATION_PARTNER_FIXTURE unset outside controlled tests.
2. Pause education or education_referrals separately in Admin Releases. KONEK_EDUCATION_DISABLED=true stops new education activity across both. Retest invitation, quote and initiation denial. Preserve revocation, withdrawal, cancellation, refund review and evidence handling. Do not reopen a paused policy without independent review.
3. In Finance, compare request, payer, amount, payee, reference and exact payment evidence against the provider. Require separate school confirmation before allocation. Keep uncertain payments pending. Never create a second payment to resolve a timeout. Accept only original-payer, original-request cumulative returns and confirmed FX differences. Escalate differences to finance and the institution.
4. Roll forward with compatible readers. Preserve both migrations, event history and pending obligations. Restore only to a separate synthetic database. Before release require an approved school, verified directory and checkout, event and refund drills, independent close, device and accessibility checks, consent review, complaint owner and two signatories.

### Business and operations · 7ad9537

1. Keep external routes off. Only the named synthetic laboratory role on the local socket receives internal invoice and payroll policies through 0082. Apply 0083 and 0084 before serving the console. Never copy synthetic settings into a live environment. Existing distribution controls remain separate. Check the original paid attempt and recorded fee before any correction. The second reviewer must verify the evidence and company, and retry only the same correction ID. No arbitrary journal or customer destination is accepted.
2. Pause invoices, payroll, invoice_api or education_agents independently in Admin Releases. Preserve receipt history and reconciliation. Do not release reserves after a timeout. Check the exact attempt, company, currency, reference, amount and vendor before accepting a report. Only confirmed rejection permits a new attempt. Require a fresh approval for changed files. Never reset a prior journal.
3. Review invoice exceptions and unknown payroll attempts before close. Check original USD receipt, previous confirmed returns, company funds, destination and two current finance grants. Preserve pending disputes and honour existing reservations during rollback. Use a compatible forward servicing build and restore only into a separate synthetic database.
4. For every release require current legal entity, audience, authorised limits, independent reports, complaint owner, drill results, monitoring, rollback owner and two signatories. No access expansion or live payout through this implementation.

**Data handling.** Private invoice links use a fragment and a hashed database verifier. Guest checkout only returns invoice scope. Vendor account details remain in existing encrypted storage. Batch rows persist masked details, identifiers, references, amounts and a binding digest. Staff see only queues permitted by their active grant. Cases and reports store evidence references, no raw documents. Finance exports contain sensitive identifiers and require private handling. Audit records are append-only for the new actions. Retention, erasure, encryption and sharing terms need jurisdiction-specific review before real use.

### Business and operations data map · 24 December 2026

Scope is the reviewed synthetic lab. No outbound integrations are enabled. Retention periods and deletion rights require jurisdiction-specific review before onboarding a real company. Do not apply a blanket purge to settled transactions or audit records.

| Data and purpose | Storage and read scope | Sharing and removal |
| --- | --- | --- |
| USD invoice, merchant reference, tax and due date | commerce_invoices. Verified company finance roles can review immutable terms. The fragment bearer receives a limited payee and totals view. | Link verifier stored as a hash. Rotate before replacing a lost link. Cancel unpaid invoices. Keep the financial trail after a return. |
| Payer settlement and returned amounts | commerce_receipts and ops_returns. Invoice workspace and independent finance reviewers. No payment credentials. | Only the original source is eligible. Review evidence before release. Record corrections separately. |
| Payroll and contractor instructions | commerce_runs, commerce_rows and commerce_attempts. Vendor ID, masked ending, binding digest, row amount and evidence reference. | No original CSV upload storage or personal account number export. Supplied references must be non-sensitive. Keep unknown attempts reserved pending independent evidence. |
| School allocation consent | commerce_agent_access. Owner requests access to one obligation. Only the student controls approval. | Limited allocation flag and a fixed in-app path. Seven-day expiry. Revoke from My fees. No automatic forwarding or student details. |
| Staff cases and queries | ops_cases, ops_history and audit_log. Staff grants checked against active records. | Record evidence IDs and approved reason codes only. No raw files or sensitive free text. No deletion of operations history through the app. |
| Finance report download | Local JSON snapshot with references, audit and exception records. Restricted to authorised finance users. | Keep reports in controlled storage, log each export, and apply the organisation’s approved disposal policy. No onward sharing in the lab. |

### Acceptance still requiring a browser or device

1. With two separate accounts, verify private invoice rotation in an already-open guest tab, refresh after partial payment, expiry at confirmation and keyboard-only receipt review.
2. Confirm that changing workspaces clears prepared files and PIN inputs. Retry a connection loss without replacing the original key. Do not approve a batch containing a changed payee.
3. Check long invoice and vendor names, screen reader status announcements, form error focus, 200% zoom, touch targets and offline private-cache behaviour on actual devices.
4. Verify refund and correction approvals using two enrolled staff accounts, then revoke the first grant before the second decision. Compare exported timestamps with the original report and inspect for sensitive fields.
5. Reconcile unresolved invoice disputes and rejected return requests with finance. A rejected proposal leaves the disputed invoice paused until review. No automatic release of the disputed invoice is implemented.

## Phase 4 drill · 24 December 2026 · `e355b16`

All 273 unit tests and 127 PostgreSQL tests passed. TypeScript and lint passed. The offline build generated 300 pages with 3 cache warnings and 4 invalid localhost revalidation errors. Private cache rules and 52 compiled handler denials passed. The lab upgraded through migration 0085, installed all 85 on an empty database and reapplied them without changes. A separate restore matched 184 comparisons. Five ledger checks found no differences or violations across 4,874 synthetic journals. All 13 business and governance audit queries returned zero exceptions. Seven sets of component previews passed 168 checks across 320, 360, 390 and 430 pixels. Browser and physical device acceptance remain open.

1. On a duplicate, unexplained balance, loss of permission or incident, pause new activity. Preserve original reference lookup, support, history and authorized returns. Escalate to finance and engineering. Never switch an uncertain payout.
2. Preserve migration 0085 and immutable financial history. Keep new writes off during rollback. An older build may bypass holds or ignore review evidence. Use it only for isolated read-only diagnosis. Reconcile any older submitted run against its original attempts before any further action.
3. Restore into a separate empty isolated database. Compare every table fingerprint, balances, currencies, settlements and outstanding references before considering a cutover. Keep the original intact.
4. Require independent security, finance and operations review. Record owner, entity, limits, service hours, expiry and rollback owner per route. No launch authorization exists.

| Release | Implemented and exercised with synthetic data | Evidence still required | Launch |
|---|---|---|---|
| Travel and tools | Directory, calculators, eSIM delivery and return cases | Content owner review, real installation, cancellation, refund and margin | Closed |
| Send and receive | Quotes, receiving, withdrawals, lookup after lost acknowledgement | UK to Nigeria transfer and USD accounts require separate signed terms, settlement files and supervised pilots | Closed |
| Spending | Card servicing, bill and airtime controls | Issuer, 3DS, operator and delivery tests for each product | Closed |
| Education | Pledges, allocation, refunds and referrals | Institution approval, settlement evidence and independent lender consent review | Closed |
| Business | Invoice, receipt, batch, API scope, agent consent and staff decisions | Approved rails, signed limits, independent close, evidence intake and company device sessions | Closed |
| Shared operations | Controlled holds, policy reviews, route telemetry and corrections | Legacy coverage, accessibility, retention, privacy and incident response sign-off | Closed |

## 24 December 2026 · Phase 4 build and recovery · `aa4f86f`

Only execute in the approved isolated lab after reviewing the guard and source hashes. Use the guarded build-phase4 runner in place of build-real for threaded builds. It sets KONEK_BUILD_THREADS=1 and runs `node --require ./scripts/thread-cache.cjs node_modules/next/dist/bin/next build` inside the existing isolation boundary. The preload removes only the two literal undefined IPC values together on worker threads. It preserves configured pairs and partial settings. Webpack uses memory for this restricted build because filesystem snapshots cannot traverse host directories. Runtime response caching, CSP and the production programme gate remain intact. Ordinary builds outside this lab were not exercised.

If the build regresses, preserve the failing logs and stop promotion. Compare with d1aa0be in a separate isolated copy. Do not remove sandbox restrictions, enable live routes or restore the older export behaviour on a shared system. Pause new orders, keep support and receipts available and retain migration 0085. Reconcile open items before any rollback decision.

All 278 unit tests and 128 PostgreSQL tests passed. TypeScript and lint passed. The offline build generated 300 pages with 0 cache warnings and 0 invalid localhost revalidation errors. Private cache rules and 52 compiled handler denials passed. The lab upgraded through migration 0085, installed all 85 on an empty database and reapplied them without changes. A separate restore matched 184 comparisons. Five ledger checks found no differences or violations across 5,066 synthetic journals. All 13 business and governance audit queries returned zero exceptions. Eight sets of component previews passed 192 checks across 320, 360, 390 and 430 pixels. Browser and physical device acceptance remain open. All 369 comparable route paths and rendering modes matched the previous build. Verified generated robots exclusions, favicon and 20 public sitemap entries offline.

Next exercise a report download while switching workspaces, revoking membership and signing out in separate sessions. Test paused checkout on an already open guest tab. Require actual keyboard, zoom, screen reader and device evidence before sign-off.

## 24 December 2026 · Phase 4 isolated Chrome · `c4b8b2b`

The owner approved the offline companion after a blank DOM probe. Rechecked the private brief hash and all 990 source hashes against the original guarded lab. The installed Chrome application passed deep Google signature verification. Strict verification rejected extra Finder or resource-fork metadata. Chrome uses a new temporary profile, mock keychain, a private debugging pipe and a separate macOS sandbox. Chrome’s nested sandbox is disabled in this approved fixture only because macOS denied nested initialization. Do not reuse this configuration for browsing sites. Network probes rejected IPv4, IPv6, localhost and an outside socket. File probes rejected the original guard, database files and external document. The browser receives selected UI modules, local React, compiled CSS, local fonts and synthetic responses. It has no production or database connection.

Use only the reviewed parent workspace runners, after verifying clearance and hashes. The restricted browser is an offline component harness. It does not start a web server or authenticate a real session. Never expose its debug pipe or attach a normal browser profile.

1. Check `work/review/verify.py` with isolated Python. Confirm the reviewed browser policy, Chrome signature, temporary directories and denied access probes before any new run.
2. The lab canary ran `regress-phase4`, then `build-phase4` separately and `browser-pack` against the final build. Keep the pack offline. Review `work/review/browser/run.py`, `browser.sb` and `start.js` before running `work/review/browser/retry.sh`. The guard permits temporary Chrome staging filenames and quarantine checks. Stop on unexpected access. Never disable the outer sandbox.
3. Verify the completed download and exact bytes, all 16 layout assertions and both browser contexts in the local check log. The screenshot gallery comes from `work/review/browser/publish.py`. Runners, temporary profiles and raw logs stay outside the source ZIP. Do not reuse any temporary profile.
4. For a regression compare the two UI files with a824e28 in a separate isolated copy. Preserve scope checks, settlement records and existing holds. No migration or data rollback is required. Keep all releases closed.
