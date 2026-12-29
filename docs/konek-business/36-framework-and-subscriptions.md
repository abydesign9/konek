# 29 December 2026 · Framework recovery and test subscriptions

## Release boundary

Local main began at d118d6d. These changes are for the isolated lab. No hosted database was selected, no real payment or notification was sent and no release was authorised in this pass. The previously recorded hosted Preview and production status are historical observations. Independent payroll approval remains in force.

## Dependency audit

The previous CI report identified 12 package findings. The public npm registry returned zero for the new candidate and then for the repository lock using `npm audit --ignore-scripts --package-lock-only --registry=https://registry.npmjs.org`. This is a dependency advisory check. It cannot establish application safety or an independent security review. The old GitHub run still describes the old commit.

The dependency change is substantial. Next moved from 14.2.35 to 16.5.3 and React and React DOM moved from 18 to 19.3.1. The lint configuration now uses the standalone ESLint CLI and flat configuration with the Next core web vitals and TypeScript rules. ESLint 9.39.5 emitted an end-of-support warning. Vite also warns that the current test configuration will need adjustment before a future native loader becomes the default. Engineering should validate the next ESLint major and Vite configuration in a separate update. See the official [Next 15 migration guide](https://nextjs.org/docs/app/guides/upgrading/version-15) and [Next 16 migration guide](https://nextjs.org/docs/app/guides/upgrading/version-16).

The package resolver ran outside application source with scripts disabled. For the approved Intel macOS profile, 483 archives were verified against the lock and the isolated fixture installed 494 packages offline without lifecycle scripts. Tests used the lab dependency directory. The VS Code checkout has the new manifest and lock. Its pre-existing node_modules was not used for verification.

## Execution paths

| Paths | Effect | Limits of verification |
|---|---|---|
| src/proxy.ts, session libraries and dynamic routes | Await request headers, cookies and route parameters. Preserve separate Personal and Business cookies, origin checks, staff-session publication after commit and CSP. | Re-test hosted cookie and proxy behaviour before promotion. |
| public/sw.js and InstallPrompt | Replace next-pwa and its Workbox build chain. Keep static icons, bounded static asset caching, push display and same-origin notification clicks. Leave account, navigation, API and authenticated fetches to the browser. | No offline account access. The former automatic build precache is replaced by icon preloading and on-demand static caching. Existing installed-device update, push permissions and background delivery remain unverified. |
| Books, API and Admin | Add optional test plan limits, usage, test payments and history. Approval terms still need two different eligible staff. Only an active, verified workspace owner can change a test subscription. | Admin selects NGN, USD, EUR or GBP. Existing terms default to NGN. Prices are synthetic. No live subscriptions, settlement, automatic collection or external webhooks. |
| Business settings and Admin approvals | Add service unavailability details with activity and support links. Render existing scoped review data in a separately testable queue. | No new authority or applicant records. Actual evidence and decisions remain behind the existing route checks. |
| Shared and Personal components | React 19 request, ref, data loading, link and expiry handling changes only. | Personal was outside the design handoff. Recheck Personal in a full signed-in browser before release. |

## How to rehearse billing

1. Follow [the plan approval procedure](35-hardening-and-plans.md). Optional limits apply to active customers, active products and services, branches, active employees, users including the owner, and invoices created since period start. Blank means unlimited. Administrators see the proposed limits before deciding. Existing workspaces remain unchanged until they opt in. Caps never delete records.
2. In Business Books preferences, the owner chooses an approved version and active sandbox key. A trial remains available once per workspace. For a 30-day or 365-day period review the test amount and choose a test card approval, test card decline or test wallet. A renewed or changed plan starts immediately. Confirm replacement of unused requests before proceeding. No automatic renewal, real debit, refund or proration.
3. The server reads the price from the approved terms. The reviewer sees currency and price before approval. Billing uses two decimal places for each supported currency. The Admin form takes whole units. Invoice history reads the currency from the immutable offer revision. No foreign exchange or ledger operation occurs. A mismatched currency, stale price, stale version or stale credential cannot start a new period. A failed card simulation records a failed test invoice and leaves prior access intact. A successful simulation records its approved revision, period, amount in minor units, method and result. The owner can inspect the latest 24 test invoices and the latest 24 periods. Cancellation ends API access. Historical Books documents remain accessible under existing permissions.
4. Subscribe to test payment results before simulating a new invoice. Open delivery history. The owner can simulate delivery or failure, then retry one failed delivery. Pausing invalidates old pending actions. The 30 most recent entries include queued, failed and received states. Delivery and payment outcomes are separate.

## Internal delivery contract

The Books POST command uses the session, active workspace and one Idempotency-Key per instruction. Reuse an identical request only for an uncertain retry. A new action or changed payload requires a new key. A testSubscription action takes the last observed integer version and a boolean enabled. A testDelivery action takes version, event UUID, observed attempt and scenario receive or fail. The server rechecks authorisation before replay. The subscription version and workspace constrain the event. The test receiver checks HMAC-SHA256 over the millisecond timestamp, a dot, and the exact event bytes with a five-minute clock tolerance. The lab uses a transient key and no network transport. Delivery attempts are append-only. A unique index permits one receipt per workspace event. This exercises an internal simulator. No external destination can be configured. Production needs reviewed destination controls, key management, asynchronous dispatch, backoff, observability and recovery.

## Database and rollback

| File | Scope |
|---|---|
| 0127_plan_rehearsals.sql | Immutable simulated invoices with period and request references |
| 0128_trial_limits.sql | Functions and triggers for explicit test-plan usage on six record types. The guard requires the synthetic database, fixture role and socket-only PostgreSQL. |
| 0129_plan_delivery.sql | Test subscriptions and append-only delivery history |

The starting point for code rollback is d118d6d. Revert the manifest, lock, request APIs, service worker and proxy together. That historical dependency tree has known findings and is unsuitable for promotion. Retain append-only records. For disposable local reset create a fresh synthetic database. Do not run a destructive down migration. Any future hosted migration needs the separate backup, restore, grant, secret compatibility and release checks. If a bad worker is installed, update the same /sw.js path and verify cache retirement and push behaviour before reopening access.

## Open work

Use [the release matrix](34-release-checks.md) for per-feature release decisions. Keep money movement blocked. The owner of dependency updates is Engineering. Operations owns hosted limits, capacity evidence, recovery drills and alerts. Security owns independent review and incident closure. Product owns approved plan pricing and provider scope. Missing work includes approval and reporting entitlements beyond current role permissions, larger versioned API coverage, external delivery and provider evidence, complete signed-in comparisons, assistive technology testing and measured performance under load.

## Local verification completed on 29 December

The final candidate passed 349 unit and 248 integration tests, including 64 Books cases. The isolated installation applied 130 migrations to konek_synthetic using konek_fixture. The first type check caught an unknown action in the Books UI. The corrected source passed TypeScript, ESLint, Next webpack production compilation, static generation and compiled checks. All 441 earlier app manifest paths were retained, plus the framework global error entry. With features disabled the checks covered 51 financial POST denials, four Admin test method denials, invoice API, Books read/write, registration and invoice review. These negative checks do not demonstrate a successful hosted checkout.

Payment tests included stale totals, wrong currency, unsupported offer currency, trial reuse, concurrent activation, replay after decline, wallet renewal, preservation of invoice records, grace boundaries, all six limit types and competing customer creation. The delivery tests covered altered bytes, invalid timestamps, duplicate receipt attempts, manual failure, retry and pause. The currency case used USD, including a simulated wallet result. No wallet was debited. There was no live provider connection.

[Offline observations](36-offline-views.csv) cover 58 distinct synthetic views at widths 320, 390, 820 and 1440, with 116 captures at the two presentation widths. The browser checked page width and accessible names for buttons, links, textboxes, comboboxes, spinbuttons, checkboxes, radio buttons and switches in the accessibility tree. The quotation rejection receipt intentionally has no interactive controls. Admin keyboard focus moved from plan to currency and the intercepted USD proposal submitted 2500 and 25000 minor units for 25 and 250 whole units. The component harness uses synthetic responses, local styles, navigation substitutes and blocked networking. Screens were collected in batches. Unrelated views were retained from the earlier batches. The contact importer, movement date and verified workspace fixture were corrected after three blank views. All three passed the rerun. Chrome emitted pipe shutdown diagnostics and one onboarding run logged a macOS rendezvous failure after assertions. The PNG dimensions, end markers and checksums passed. Repeat on a clean browser host before sign-off.

## Client asset comparison

Run `python3 -I -S scripts/portal_assets.py OLD_BUILD/.next NEW_BUILD/.next` against retained local webpack builds. This sums unique root and route client JS and CSS references compressed separately at gzip level 6. Shared files count once per route. The result estimates available asset weight and includes files a browser may defer. It cannot predict first paint, actual transfer or request latency. Both manifests were read as data.

| Route | Earlier KiB | Current KiB | Change |
|---|---:|---:|---:|
| /business | 184.7 | 224.0 | +21.3% |
| /business/books | 256.7 | 294.3 | +14.6% |
| /business/registration | 202.9 | 241.6 | +19.1% |
| /business/cards | 193.2 | 232.4 | +20.3% |
| /business/employees | 191.0 | 230.2 | +20.5% |
| /admin/dashboard | 176.1 | 216.5 | +22.9% |
| /admin/approvals | 176.1 | 216.5 | +22.9% |
| /admin/login | 180.9 | 221.3 | +22.3% |

All samples grew. Keep the dependency fixes. Compare shared runtime and feature chunks before moving infrequent import, export and document tools behind lazy boundaries. Measure cold and warm navigation and rerun the browser checks after splitting. No production capacity claim follows from this sample.
