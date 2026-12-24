# Provider readiness · Phase 2

| Route | Implementation and evidence | Release status | Outstanding controls |
|---|---|---|---|
| NGN bank account resolution | Local simulator checks bank and account format only | Test or development only | Approved ownership verification and privacy review |
| Personal bank withdrawal | Local payout simulator, K-01 synthetic hold and recovery tests | Blocked in production | Signed provider agreement, approved limits, authoritative lookup and callback verification |
| Business vendor payment | Same simulator, separate business wallet and transfer history | Blocked in production | Workspace authorization review, recipient verification and provider settlement reports |
| Status requery | Optional lookupPayout adapter, exercised by a test double only | No live adapter | Prove original reference and all matching fields, reconcile independent reports, test stale and conflicting events |
| Supplier ordering | K-02 synthetic delivery and rejection evidence | Closed | Approved order lookup, vendor binding, independent profile verification |
| Funding and incoming transfers | Mock checkout and test inflows return 404. New funding closed. Existing Paystack and Monnify verification retained with configured credentials. | Closed for new initiations | Provider approval, independent statements and reconciliation |
| Card issuing, authorization and reveal | Simulated issuer guarded at both entry and adapter | Closed | Approved issuer components, programme and dispute drills |
| Dollar and naira account creation, FX | Simulated accounts and internal conversions denied | Closed | Currency-specific posting, real FX execution and receiving permissions |
| KYC and meter checks | Simulated decisions and placeholder lookups denied | Closed | Approved verification and authoritative callback requery |
| Purchases, business API, recurring and bulk jobs | New requests refused and scheduled dispatch stays idle | Closed | Per-product approval, tenant checks, financial controls and release evidence |
| Agent commissions and reward spin | Payment and reward initiation blocked | Closed | Approval and reconciliation |

This is an incremental matrix. Other services remain subject to separate review. A configured credential, local success or simulator response cannot authorize a release.

## Phase 2 financial checkpoint · 23 December 2026

| Flow | Evidence verified in the lab | Still required for release |
|---|---|---|
| Personal USD, GBP and EUR receiving | Existing USD credit test, GBP and EUR net receipts with a fee, wrong currency and closed details held for finance review | Contracted account ownership, receipt schema, fee mapping and settlement reports |
| NGN receiving and wallet funding | Synthetic signed Paystack callbacks, invalid signature rejection, mismatches, duplicate deliveries and late confirmation | Confirm Monnify transaction reference, amount and currency fields and Paystack transaction evidence in approved contract fixtures |
| Internal conversion | One stored rate snapshot, decimal arithmetic, linked balanced currency legs and replay after losing cached response | No external FX execution or combined FX and payout product is enabled |
| Returns and reversals | Test adapter supplied matched original evidence, wrong owners were rejected and concurrent workers posted one correction | Approved adjustment lookup, statement matching and independent notification retries |
| Business distribution | Synthetic company debit isolated from personal funds. Revoked membership and competing workers tested | Production programme, approval limits, immutable batch approval, partial outcome reporting and servicing drills |
| Refunds | Authorized maker and distinct approver, stale authority rejection and one full reversal | Provider-side acknowledgement, partial refunds and chargeback workflows |

### Release controls checkpoint

The eSIM marketplace tests use synthetic suppliers and local eligibility records. No new supplier is approved. Legacy and corporate eSIM instructions remain closed. External refunds and chargebacks use fixture confirmations only. The personal receiving close compares posted funding entries to synthetic statement lines. Live import formats, verified event identifiers, settlement schedules and contracts remain unconfirmed.

Workspace checkpoint. Business distributions are closed by default. Eligibility and role tests use synthetic companies and mock suppliers. The workspace invitation is in-app only. No identity provider, distribution contract or live message channel was enabled.

Registration checkpoint. No authority or product verification vendor is connected. References are unverified customer input. The test suite supplies separate synthetic decisions directly to the isolated database. Real proof collection, review and expiry feeds remain blocked.

### Personal access · 23 December 2026

Signup, new-account email challenges and recovery use the existing email interface. Synthetic tests replace delivery and never contact a vendor. An email code proves contact control only. No hosted identity or live delivery approval exists. Recovery attempts a notice to the existing email and stores pending status on failure. A retry worker, verified destination history and delivery reconciliation remain outstanding. No secrets, real addresses or documents are needed for this checkpoint.

### Identity decision checkpoint · internal only

Only simulated method adapters may run. The liveness screen uses a synthetic reference and never captures a face. No hosted identity service is approved. A positive webhook cannot grant a tier, including with the old override. Do not switch providers on a decline. A live integration needs a named contracted programme, verified session creation and subject binding, supported status and expiry semantics, signed callbacks with authoritative requery, replay and stale-decision handling, consent/retention review, resolution for mismatches and tested appeals. The lab's 90-day deadline is a fixture policy only.

### 24 December · Isolated review and delivery

Recovery notice retries are bound to the original contact digest. Delivery and independent recovery evidence remain unverified outside the lab. Two identity reviewers can authorize another verification attempt only. The staff policy is provisional.

Only mock VTU and mock eSIM fixtures were exercised for delivery. Unknown references remain pending. A missing provider cannot manufacture an activation code. No supplier or biller is cleared for live use. Obtain programme approval, supplier-specific stock, usage, installation, cancellation, refund and top-up contracts and independent reconciliation evidence. Confirm meter or customer names with the approved operator before payment. Keep issued assets with the original provider.

### 24 December · Restrictions on simulated eSIM servicing

Only newly created mock_vtu and mock_vtu_2 marketplace profile records qualify. No historical or real supplier profiles are enrolled. The local rule treats successful installation-detail reveal as ending automatic cancellation eligibility. This is a conservative fixture assumption, not evidence of installation or a live refund policy. Two worker passes simulate cancellation and credit against the original order. The simulated credit is a reference for the refund case and does not constitute a supplier cash posting. A finance requester and a different current finance approver must act before the wallet receives funds.

An active or depleted mock profile can add an in-stock identical NGN package with unchanged expiry, subject to release checks. This is an atomic laboratory transaction. No external supplier call occurs. Before live use require supplier-specific compatibility and cost evidence, durable instructions before dispatch, requery after uncertainty, downstream reconciliation, support ownership and real device testing. No biller or guest checkout has been activated.

### 24 December · Phase 3D · Lab follow-up at 7286522

Only the synthetic Paystack-style checkout and mock payout directory passed here. The directory allocates an account per synthetic owner. A typed number, a resolved name or a historical verified flag alone cannot enable withdrawals. No provider readiness is implied. New production instructions remain denied. Real pricing, route approval, bank ownership evidence, settlement and returns require independent clearance.

### 24 December · Phase 3D decision at e23d52c

| Release | Implemented and exercised in the lab | External acceptance still required | Launch |
|---|---|---|---|
| REC-01 | Expiring USD, GBP and EUR test details, permitted payers, reverified receipts, net credit and CSV | Named end-user custody, networks, availability, sender classes and actual settlement | Blocked |
| REC-02 | Session-bound simulated checkout, private link, revoke, decline, expiry and one payment | Approved payment acquisition, authentication, guest policy and notifications | Blocked |
| REC-03 | Three-source deposit comparison, finance deadlines and full returns with shortfall review | Signed provider and bank feeds, monitored daily delivery, fee recovery and operational sign-off | Blocked |
| FX-01 | Server terms, PIN, expiry, single reservation, confirmed conversion and release | Approved rate source, price locks, treasury execution, funding and audited costs | Blocked |
| PAY-01 and WD-01 | GB wallet fixture, owner-scoped directory, saved payee consent, changed details, dispatch, receipt, rejection and NGN return | UK onboarding and funding, sponsor authorization, bank confirmation, risk and evidence checks, complaints and real delivery | Blocked |

No candidate was contacted or approved. The Konek Lab rates, fee, recipient directory, outcome rows and settlement batches are fixtures. The simulator accepts wallet funding only for the UK route. It does not connect UK bank collection, public UK onboarding or retail checkout to remittance. Current Nigerian registration rules are unchanged. Keep prior candidate alternatives unapproved until their individual product scopes, permissions and settlement evidence are recorded.

### Card programmes · 24 December · 7bfaefb

Personal and business virtual and physical programmes are simulation only. The catalogue can further restrict currency and form. Issuance, fee, load, delivery, clearing and dispute evidence comes from local fixtures. No live issuer, shipping service or failover is approved. Test minimums, replacement charges, zero maintenance and disabled ATM access are illustrative. Never substitute domestic pricing for USD. Require separate signed rates, hosted details, 3DS, event authentication, settlement reports, dispute terms, delivery proof, support ownership and approval for each programme.

### Phase 3F · 4e87076

School payments use a local synthetic invoice registry and internal report fixtures. No live Flywire, Convera, Radius, school portal or lender integration is approved. Both sample institutions, all rates, sources, instructions and approvals are fictional. Never treat a fixture name, receipt or school reference as independent evidence. Require a school-listed route, current official source and reviewer, signed payer and split rules, exact NGN instructions and expiry, authenticated payment and allocation reports, refund evidence and finance close. Do not switch a payee or lender automatically. No personal data leaves Konek for referrals.

### Business and staff · 7ad9537

USD checkout uses a synthetic clearing account. NGN contractor and payroll processing uses internal fixture reports against existing vendor IDs. Company identity and product approval are mandatory. API reads require an active scoped sandbox key. Education agents require a separate internal programme, test contract and demand flags, and unexpired student consent. No live external route, candidate backup, bank, sponsor, payroll provider or messaging service is approved. Missing cost, loss and liquidity reports prevent contribution and settlement sign-off. Never move an unknown row to another provider.

## Phase 4 · 24 December 2026

Internal USD invoice and NGN payroll routes use simulated decisions only. The default payroll fee is fixture data. No commercial terms are implied. Match report amount, currency, route and transaction before using cost evidence. Missing or mismatched values stay unknown. Route requests do not authorize fallback. Obtain signed report formats, dispute and response deadlines, permitted cohorts, pricing, limits, support contacts and test credentials through approved channels before integration. No provider is newly approved.

## 24 December 2026 · Phase 4 build and recovery · `aa4f86f`

The disabled-provider exercise used local flags and a synthetic receipt. Verified denial of new charges while keeping prior receipt recovery and support available. No new provider, commercial authorization, signed callback, production settlement report or launch approval was added.

## 24 December 2026 · Phase 4 isolated Chrome · `c4b8b2b`

Browser tests used local fixture responses only. No live partner route, contract or evidence status changed. Receipt recovery and CSV checks have no settlement or approval effect.
