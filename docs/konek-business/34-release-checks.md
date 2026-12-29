# Release checks · 29 December 2026

## 1. Scope and evidence

Local main advanced from 2b0cff1 to fc7896e without overwriting local edits. GitHub's fc7896e adds separate account sign-in and migration 0122. The requested [protected Preview](https://konekapp-8thrqvdvk-konek.vercel.app) remains pinned to c332a06 with synthetic accounts, no schedules and disabled external providers. The 122-file Preview schema is appropriate for that earlier revision. Never apply new migrations to this Preview to test another branch implicitly.

A synthetic customer, Business owner and Super Admin each authenticated, loaded their dashboard and logged out. The owner matched the active workspace, the administrator reached the finance dashboard and unauthenticated requests redirected to Vercel on six routes. The temporary automation grant was revoked and the remaining grant count verified as zero. These were HTTPS checks. Browser captures use local fixture data. No production requests, charges, filings, messages or deployment.

The application uses Next.js 14.2.35 App Router, React 18, npm, node-postgres, PostgreSQL transactions, session cookies, staff factors, scheduled routes and a push service worker. The [entry inventory](32-entry-points.csv) records 524 route-method and worker observations. It is a source index. The extracted signals cannot verify transitive checks or execution. No use-server directive was found. Separate origins, object storage configuration and external workers remain unverified.

## 2. Authority and tenancy

| Path | Authority | Boundary and effect | Remaining check |
|---|---|---|---|
| Customer and Business sign-in | Password, product membership and email challenge where enrolled | Product-specific server session on main | Hosted main account split |
| Staff sign-in | Staff credentials and existing factor | Staff session, recovery keeps separate reviewer | Hosted recovery and suspension |
| Books owner | Active verified owner and workspace | Locked configuration, immutable trial version, same-transaction audit | Fresh verification for sensitive grants |
| API client | Active sandbox key, current owner, approved workspace and grant | Only six invoice fields, 25 per page | Additional scopes and negative tenant tests |
| Payroll | Existing independent approver and policy | No override added | Operational review and provider proof |
| Public buyer | Opaque invoice or quotation link | Bounded POST, existing token validation, no browser settlement | Link leakage and scanning review |

## 3–4. Money and providers

Provider adapters in these tests are local. The mock payout supports a stable reference and status lookup. Real provider key lifetimes, signature rules, retry contracts and settlement finality remain unverified. No provider sandbox credentials were used. A timeout keeps the original reference open. Never submit an ambiguous instruction to a second adapter.

| Feature | Live release verdict | Next owner action |
|---|---|---|
| NGN funding, withdrawal, internal and international transfer | BLOCKED | Treasury and engineering verify callbacks, settlement and recovery with approved partner |
| FX and cards | BLOCKED | Issuer and finance verify quote expiry, capture, reversal and clearing |
| Books collections, refunds and commissions | BLOCKED | Finance verify external settlement and reconciliation distinct from manual records |
| Payroll, bulk and supplier payments | BLOCKED | Payroll owner and finance review approved files and provider evidence |
| Airtime, data, bills, eSIM and education | BLOCKED | Operations verify fulfilment lookup and safe reversal |
| CAC fees and filing | BLOCKED | Registration owner verify filing and fee evidence independently |
| Subscription charges | BLOCKED | Commercial owner approve catalogue, terms and billing. Trial is free and local only |

## 5. Availability and response

| Control | Verdict | Evidence or next action |
|---|---|---|
| Edge and direct origin | PENDING HOST CONFIGURATION | Platform team verify plan, WAF scope, deployment aliases, origin restrictions and alerts |
| Shared limits on changed paths | VERIFIED IN TEST | PostgreSQL token bucket, digest keys, bounded cleanup, database clock, lock and statement deadlines |
| Resource budgets | UNVERIFIED | Pool cap 10 per instance and 2.5 s acquisition deadline. Reserve headroom before setting replica count. No load test or queue saturation measurement |
| Financial continuity | UNVERIFIED | Individual rollback, retry and recovery tests are not a combined outage drill |
| Alerts and recovery | UNVERIFIED | Instrumentation, escalation, backup retention, encryption and restore drill outstanding |

Proposed host rules apply first to protected test deployments. Observe for seven days where logging is available. Review legitimate peaks before enforcement. Keep provider callbacks out of consumer challenges. No live changes were made.

| Order | Match | Action |
|---|---|---|
| 1 | /api/webhooks/paystack, /api/webhooks/monnify, /api/webhooks/kyc, /api/webhooks/dollar-account | Separate ingress budgets by provider, validate signature and durable inbox before acknowledging |
| 2 | /api/cron/tick and /api/keepalive | Restrict to authorised jobs. Verify overlap protection |
| 3 | POST /api/admin/login and /api/auth/login | Limit network bursts to 15 and 30 respectively over 15 minutes. Preserve account controls |
| 4 | POST /api/review-invoice and /api/review-quote | Combined 30/min network budget and 60/min per link, 512 bytes |
| 5 | GET /api/v1/business/books/invoices | 120/min network, 60/min key and 300/min tenant. No challenge page |
| 6 | /api/business/books | Service 1200/min and 120 reads or 60 writes/min per actor. Bound write bodies to 2.9 MB |
| 7 | Remaining dynamic paths, excluding static assets and earlier rules | Observe first. Classify costs before enforcing a default. Protect payment status independently |

The rates are illustrative refill settings. A full bucket admits its capacity as a burst. The network key uses x-real-ip only when the Vercel runtime marker is present. Other hosts share a fallback bucket. Verify ingress header handling and shared-network fairness before rollout. Counters expire by cleanup on successful requests. There is no absolute store ceiling yet.

Operations should page Finance immediately for a duplicate effect, unbalanced journal or unresolved settlement mismatch. Proposed warning thresholds are 503 above 1% or 429 above 5% over five minutes, a queue age above two minutes, or a pending hold older than its provider SLA. Track p95/p99, pool wait, CPU, memory, cache failures, callback age, failed jobs, privileged changes and spend per adapter with bounded labels. These are proposals. No production measurements were collected.

During an incident, the authorised operator records scope, reason, expiry and rollback owner. Pause new affected instructions and optional exports first. Preserve callbacks, status reads and reconciliation. Never release funds solely on timeout. Reconcile original references and journal totals with Finance, drain queues, validate a synthetic transaction, then restore new requests gradually. Revert only the offending WAF rule if it blocks verified callbacks. Keep an audit trail.

## 6–8. Delivery boundaries

The existing 52-case register records isolated evidence. Further visual checks cover Business sign-in, OTP, lost connectivity, Admin failure, Admin retry countdown, owner settings, disputed invoice and declined quotation. These are rendered states with fixture responses, not proof of all 310 handoff states. Personal redesign remains excluded. Keep the handoff's Ravion Business naming and independent payroll approval.

The [invoice API](33-invoice-api.md) uses a trial grant separate from existing Books access. Remaining Priority 5 work includes configurable paid plans, upgrade and downgrade rules, grace periods, usage and billing history, wider API scopes, webhook subscriptions and delivery logs, approved provider sandboxes, accessibility and capacity validation. See the business brief sections 27 and 30.

ASVS 5.0.0 review areas include V2 validation, V4 API limits, V6 authentication, V7 sessions, V8 authorisation and V16 logging. These are partial mappings only. CI checks inventory changes, scans selected credential markers without printing matches and proposes a locked-dependency audit. Hosted CI has not run.

References used for review include [ASVS](https://owasp.org/www-project-application-security-verification-standard/), [Next.js 14 route handlers](https://nextjs.org/docs/14/app/building-your-application/routing/route-handlers), [PostgreSQL client pool](https://node-postgres.com/apis/pool), [Vercel DDoS mitigation](https://vercel.com/docs/vercel-firewall/ddos-mitigation) and [WAF limits](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting).

Rollback uses the prior application revision and leaves the additive tables intact. Migrations 0123 and 0124 ran only in a fresh socket-only fixture. Verify a backup and role grants before any hosted upgrade. Restore the prior release only against a compatible schema. Keep the approved Preview pinned. Retain all audit records. The production key compatibility and independent incident checks remain unresolved in this work.

### Verification log

From the approved workstation directory, the commands below invoke the existing macOS network-deny guards. The harness uses PostgreSQL 16, a new data directory, the synthetic database, a restricted fixture user and no TCP listener. Build and unit processes use the lab's installed Node binary. The editing shell reported Node 24.16.0 and npm 11.13.0.

| Command or suite | Outcome |
|---|---|
| python3 -I -S work/test-fc.py | 125 migrations including local 0123–0124, no new work on repeat, 244 tests across 41 files |
| python3 -I -S work/release02/canary.py business-types | TypeScript and Next lint passed |
| python3 -I -S work/release02/canary.py business-unit60 | 346 unit tests in 71 files during the first pass |
| python3 -I -S work/fc-preview.py render | Offline fixture browser at 320, 390, 820, 1440 pixels. No horizontal document overflow on sampled states |
| python3 -I -S scripts/coverage.py --check and python3 -I -S scripts/credential_guard.py inside the repository | Inventory consistent and no common markers in tracked files. This excludes untracked changes from the credential check |

The original lab runner expected a previous page count. Its assertion failed after Next generated 360 pages. The replacement check requires 360 pages and still checks the compiled build ID, success message and registration routes. Browserslist printed a stale data warning. No dependency replacement was attempted inside the offline lab.

### Financial test results

- A failed counterparty insert after the debit produced a foreign key violation, no persisted test journal and the original ₦100,000 balance.
- Two concurrent ₦80,000 requests against that balance produced one delivered payout, one mock provider call and ₦20,000 remaining.
- Twenty identical ₦5,000 requests produced a single transaction ID, one provider call, one reservation, one settlement and a ₦15,000 balance. Changing the same key to ₦6,000 conflicted.
- The guest invoice simulator received ₦700,000 and ₦300,000 against ₦1 million, then replayed the same reversal concurrently. ₦300,000 reopened, with no real paid amount or receipts. The separate manual ledger test verifies receivables, ageing and reversal.
- Shared token bucket test admitted three of six concurrent callers, returned 429 for the rest, tested partial-claim rollback and refill, and returned a capacity error with the signing secret absent. A missing secret is not a network outage test.
- Existing suites exercised payroll split outcomes, instruction changes, approval separation, delayed payouts, role revocation, account separation, mock vending, education, eSIM and assisted filing. The full section 7 evidence matrix for every feature, paired browser and ledger proof, hosted MFA recovery, provider throttling, combined saturation, backup restore, and measured capacity remain open.

### Final build and compiled checks

The isolated runner executed python3 -I -S work/release02/canary.py fc-build and produced 360/360 static pages with exit code zero. The fc-compiled runner confirmed denial of 51 financial POST operations, four Admin test methods, the new sandbox invoice API, disabled Books GET/POST, buyer invoice review and both registration handlers in the production-shaped local build. This does not verify any hosted production setting. The final fc-pack and offline Chrome rerun passed all eight sampled flows. Chrome logged a DevTools pipe error on shutdown after assertions passed. Node in the lab was 24.14.0.
