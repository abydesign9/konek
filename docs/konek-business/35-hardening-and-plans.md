# 29 December 2026 · Security and Business plans

## Release boundary

GitHub main accepted 8a3e10f. GitHub reported that both Vercel projects cancelled their builds at the ignored build step. This is intentional. Do not treat main and the c332a06 Preview as the same build. The Preview still predates product-specific sessions, the shared budgets and these migrations. There was no production probe, database mutation, provider request or deployment in this pass.

## Evidence by control

| Area | Scope | Test or remaining dependency |
|---|---|---|
| Authentication | Email OTP request, login delivery, phone login, password recovery and assisted recovery share PostgreSQL destination buckets. SMS and email each have a separate aggregate bucket. Digest identities are server generated. | A synthetic concurrent SMS pair invoked the adapter once, with one refusal. Missing server secret returned 503 without another invocation. Actual SMS delivery remains unavailable. |
| Phone verification | One atomic update consumes the newest login challenge, even under contention. Other purposes are excluded. Five attempts per challenge plus a phone budget. | Tested parallel consumption, older code suppression and purpose isolation. |
| Availability | Test token capacities are 1/min, 3/15 min and 10/day for delivery with continuous refill. Network entry budget is 20/15 min on challenge routes. Channel capacity is 100/min. | These are burst and refill values, not strict rolling-window maxima. Production calibration, hosted traffic policy, aggregate daily spend ceilings and full store-outage drills are pending. |
| Developer tools | Only active verified business owners or administrators can see keys and request logs. Mutations recheck the manager under a database lock. Creation and revocation commit together with the audit record. Only sandbox credentials may be created. | Tested denial for a viewer, approver, wrong business and live mode. The browser conceals a returned key on blur, page exit or one minute. Fresh reauthentication for key administration remains open. |
| Distribution API | A sandbox credential can validate at most 500 rows in a 128,000-byte request. Unknown fields, invalid phones and unsafe integers are refused. No dispatch or wallet implementation is imported by this route. | Verified a valid synthetic row, invalid row, fractional amount, unexpected workspace and unchanged wallet. |
| Invoice API | One approved owner key. A per-period counter is incremented atomically in the same transaction as the invoice query. Cancellation removes access. Revocation, expired grants and restrictions still apply. | Trial approval, independent review, one-use trial, contention for the final request and annual re-enrolment covered in PostgreSQL. PostgreSQL transaction time verified grace at expiry and one second before the cutoff, then denial at the cutoff. Direct self-review and enrolment on rejected terms failed at database level. |

## Operating the trial

1. In the isolated workspace open Admin → Business review → Check business books access. An independent administrator with both Books management and Business approval permissions can propose Free, Starter, Growth, Business or Enterprise terms. Test prices are NGN. The form accepts whole naira and stores integer kobo. Free requires zero prices.
2. A different eligible administrator reviews the pending version and records a reason. Pending or rejected prices do not alter the active terms. Staff linked to the company cannot decide for it.
3. The verified owner creates a sandbox key in Developer tools. Under Business Books → Preferences the owner compares approved offers and selects a key and a period. The introductory period may be used once per company. Monthly and annual simulations run 30 or 365 days. Grace keeps the existing quota available until expiry. No automatic renewal or debit occurs.
4. Cancel and choose another approved version to switch. Retain the original version and activity in history. Existing Books access and historical documents remain readable. Workspaces without approved offers retain the original sandbox grant behaviour. No trial controls are available against hosted data.

## V10.3 scope

The existing-profile link directs existing Business users and invitees through normal Business sign-in. Personal credentials do not silently create Business access. The quotation decline view appears only after a confirmed response. Invoice dispute and resolution notes are restricted to owner and finance and encrypted in the database. The evidence field is a reference, not an upload. Existing disputed invoices remain reviewable without retroactively inventing notes. Do not infer completion of the full 310-state comparison from these screens.

## Dependency recovery

The original GitHub audit for 8a3e10f reported 30 findings including three critical. The compatible lockfile repair reported 12 remaining, including one critical and ten high. The remaining dependency groups include Next.js 14.2.35, its embedded PostCSS, glob and minimatch tooling, brace expansion and the next-pwa build chain. See [Next.js support](https://nextjs.org/support-policy) and the [npm audit reference](https://docs.npmjs.com/cli/v11/commands/npm-audit). No automatic forced framework replacement was applied. The Windows, Linux and other optional native packages were not executed on this Mac.

The lockfile was resolved separately using npm audit fix --package-lock-only --ignore-scripts. The lab verified 738 package archives and installed offline with npm ci --offline --ignore-scripts --no-audit --no-fund. It used Node 24.14.0 and npm 11.9.0. The local VS Code dependency directory outside the lab was left alone.

## Rollback and next actions

Revert the application to its previous compatible revision. Keep additive tables and immutable rows. Migration 0125 creates proposals, decisions, periods and usage. Migration 0126 stores encrypted invoice case notes. Neither migration was authorised against a hosted database in this pass. Validate grants, key compatibility and a restore rehearsal before any hosted upgrade.

The release remains blocked. Next steps include supported framework and PWA upgrades, CI verification, broad plan limits beyond invoice API requests, full billing lifecycle, signed outbound webhook subscriptions, wider scoped API coverage, the unsampled visual states, assistive technology testing, real provider sandbox approvals, capacity tests and the outstanding controls in report 34. No change to independent payroll approval.

## Verification record

The commands below use local isolation wrappers stored outside the repository. The browser uses a disposable profile with macOS network and file restrictions. The fixtures contain no customer records. No test credentials are included here.

| Command | Result |
|---|---|
| python3 -I -S work/release02/canary.py updated-install | Offline install completed with lifecycle scripts disabled |
| sh work/lab-fc.sh business-unit60 integration business-types fc-build fc-compiled plan-pack | 346 unit tests, 247 initial integration tests, TypeScript and lint passed. Next generated 360 of 360 pages. Compiled checks denied 51 financial POST operations, four Admin test methods, the invoice API and disabled Books, registration and buyer routes. |
| sh work/plan-final.sh | 127 migrations applied to an empty isolated PostgreSQL database, repeat had no work. 248 tests passed in 42 files, including private dispute notes. TypeScript and lint passed. |
| python3 -I -S work/proof-plans.py render | Plan selection, independent review, keys, existing profile, declined quotation and dispute preview passed at 320, 390, 820 and 1440 pixels. Saved 12 mobile and desktop images in the local Raviion-plans gallery. Chrome logged a DevTools pipe message on shutdown. |
| python3 -I -S scripts/coverage.py --check and python3 -I -S scripts/credential_guard.py | Entry inventory matched and no common credential markers were detected in tracked files. |

The API contract now includes distribution validation and the period limit response. The release decisions, ownership and incident procedure in [report 34](34-release-checks.md) remain in force. Engineering owns dependency updates. Operations owns hosted limits and recovery rehearsal. Neither the build nor local approval tests replace independent release review.

### Additional database and accessibility checks

After the build, the remaining changes were SQL, tests and documentation. The command sh work/lab-fc.sh integration business-types reran the fresh and repeated migration checks with the final 0125 constraints. All 248 integration tests passed across 42 files. PostgreSQL rejected a self-review with 23514 and a period referencing rejected terms with 23503. Access and history agreed at the grace boundaries. No hosted data was used.

The first browser accessibility assertion expected interactive controls on the terminal decline receipt. That page is static. The revised python3 -I -S work/ax-proof.py render check required the named heading and a status region there and required named controls on the other five screens. Across the four widths there were 354 control observations including repeats. This sample covered links, buttons, text fields, selectors, numeric inputs, checkboxes, radio buttons and switches exposed in the Chrome accessibility tree. It did not verify screen reader speech, keyboard order, contrast or whole-portal conformance. Inventory rows 10, 71 and 82 now distinguish these offline observations from signed-in route evidence.
