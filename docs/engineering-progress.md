# Konek engineering progress

**Current checkpoint · Phase 4 · 24 December 2026**

Read [START-HERE.md](../START-HERE.md) and the Phase 4 checkpoint at the end. Earlier entries are historical. No product is cleared for launch.

## 23 December 2026 · Phase 0 checkpoint

**Status**  
Static repair packaged for the supplied ZIP. No execution clearance. The separate local Git checkout disappeared from its observed path before a repair copy could be exported.

**Authoritative inputs**  
Read all 463 lines of `Konek_Codex_Master_Prompt.txt`, including the PRD, worked acceptance tests and static gap review. Brief SHA-256 `794774a7031668fe5ccd07dc7641e9712ae1e2d3bd7ccfc94382adeb4b7d49b4`. Review target is the attached ZIP whose comment identifies `bbf67dfffb334ed25472a5970d50181c4bf6b3fe`. The separate local `main` was observed at `747d04edd048210005589dbcf7af30c1b26dffee`. Never conflate these sources.

**Completed work**

- Recorded revision, staged and tracked changes, original hashes and affected paths. Preserved the attachment outside the repair copy.
- Inspected startup and build config, prior incident note, lockfile, cron and deployment configuration, worker, repository automation paths, and script effects with static tools.
- Removed `init`, severed its three launch references and reconstructed the Tailwind-only PostCSS configuration in the ZIP repair copy. No app, provider, asset, SQL, lockfile or data change.
- Added `docs/recovery-review.md` and this progress document. The external static checker ships beside the review archive.
- Verified the intended file set against the attachment, the startup config against explicit expectations and the archive with the independent checker. See the review for limits and owner checkpoints.

**Tools and skipped execution**  
Trusted Git object/index queries (`rev-parse`, `ls-tree`, `ls-files --stage`, `cat-file`, `log`, `diff-tree`, static `grep`), read-only searches, SHA-256 hashing and externally authored Python using only the standard library. The managed sandbox denied socket probes. The optional additional macOS sandbox profile was unavailable, so static inspection relied on the managed boundary, credential-free environment and isolated source copy. No package manager, code execution, build, migration, tests, integration, deployment, external containment or live action in this phase.

**Rollback**  
Discard the candidate and reconstruct from a separately trusted source if review fails. Keep the original as evidence. Do not use the compromised ZIP or observed HEAD as an execution rollback.

**Resume point**  
Keep Phase 1 closed until the independent reviewer records the exact permitted ZIP SHA-256 or reviewed commit and clears the named isolated test environment. The candidate digest is published with the delivery and must be verified separately before use. If local HEAD is the intended target, obtain its read-only path and finish a separate static repair first. An independent clean baseline and external containment evidence are outstanding.

After clearance, the first Phase 1 work is the reviewed dependency-only installation with lifecycle scripts disabled, in the approved fresh environment. Record the results without touching shared data. Build `docs/prd-traceability.md` against the full brief, then separately record type checking, lint, unit tests, build and integration tests against synthetic PostgreSQL. Phase 2 starts with K-01 unknown payout outcomes, then K-02 unknown supplier outcomes and K-03 production isolation, as ordered in the brief. Later product phases and all live releases remain pending.

## 23 December 2026 · Environment prepared, awaiting approval

The owner approved candidate `cdb454566ca26ac80b538ce331cc51eab2e0a3fc2930c1b80902402dd0f3b282`. The separate environment `konek-lab-01` passed the trusted-tool checks recorded in environment-clearance.md. Profile manifest SHA-256 `4089c749ff461f77e20fc658abcedca2e54137bc47ad9fb5e4180e814fc09750`. The database is stopped. This entry updates the external log only so the approved ZIP retains its digest.

The environment uses a local macOS sandbox and a socket-only synthetic PostgreSQL cluster. Verify host trust, launch through the reviewed profiles and keep real credentials out. Await express human environment clearance. After clearance, verify the controls and reviewed offline dependency source before starting the lifecycle-disabled Phase 1 installation. No Phase 1 checks have run.

## Phase 1 · 23 December 2026 · Clearance received

The owner explicitly approved konek-lab-01 for isolated Phase 1 testing. The approved candidate and lab configuration fingerprints were rechecked. Use the guarded shell for all application actions. Keep lifecycle scripts disabled and prepare only hash-verified packages in a fresh offline cache.

### Isolation and static inventory

The canary rerun denied external TCP, IPv4 and IPv6 loopback, a separate listening Unix socket, outside-file access, cluster-file reads and sandbox policy writes. A restricted SQL query returned two reserved-domain fixture rows. The administrative connection was rejected and the server stopped. All 794 original candidate files matched on extraction.

The source inventory lists 126 page files, 210 handlers with declared methods, 56 migrations and 44 original suites, including six integration files. The traceability matrix covers 20 sections, 48 named PRD requirements, T01–T05, K-01–K-03 and two section-level records. Existing failover tests expect another supplier on transport exceptions. Preserve this historical result and revise the unsafe expectation together with K-02 after the baseline.

### Dependency preparation

All 738 distinct tarballs applicable to macOS x64 were retrieved by a separate credential-free helper from the HTTPS registry URLs in the reviewed lockfile. Three downloads needed longer timeouts. Verified the integrity digests and inspected manifest lifecycle declarations. Two platform-relevant postinstall declarations were found, for the embedded PostgreSQL binary and unrs-resolver. No lifecycle exception was granted. The dedicated offline cache held 737 verified tarballs at install time, with the optional embedded database archive still in transit. The separate lab database uses installed PostgreSQL 16.14.

The initial npm invocation rejected duplicate empty configuration paths. A separate empty global config resolved this without changing the approved profiles. Offline npm ci with ignore-scripts, no-audit and no-fund installed 787 packages. npm reported deprecated dependencies including ESLint, glob and Workbox packages. No network vulnerability audit was performed. TypeScript 5.9.3, Next 14.2.35, Vitest 4.1.10 and pg 8.22.0 are pinned in this baseline.

### Baseline observations

Type checking passed. Next lint attempted to read a parent manifest outside the lab and was blocked. Retrying with only the supplied ESLint configuration. Vitest's default forks hit an EPERM on worker termination, so the complete suites were rerun using threads within the same policy. 233 tests passed in 38 unit files. All 56 migrations applied to the socket-only synthetic database. A second migration run reported up to date, then all 16 integration tests passed in six serial suites. The restricted database reported konek_fixture on konek_synthetic with a Unix socket. The database stopped normally. No assertions were removed.

### Characterization and lint remediation

- The explicit project-only lint pass found three pre-existing unused-variable errors. Set the ESLint configuration root to this project so ancestor manifests cannot override project settings. Prefixed the two unused SMS stub arguments with underscores and removed a redundant normalization call in the support response function. The SMS stub still rejects sending. No live service was enabled.
- Added two characterization checks in `src/lib/phaseOne.characterization.test.ts`. One connects supplier selection to the pending order result and checks the retained reference. The other tests a balanced gross/net/fee split and a cross-currency mismatch. The full threaded unit run passed 235 tests in 39 files.
- The unmodified build attempted to fetch Inter and Sora during compilation. Blocked DNS access prevented both requests. The diagnostic build uses Next’s test-only mocked font responses with the bundled Noto Sans asset. The fixture is external to the project. Do not deploy its output or treat it as proof of visual equivalence.

### Final source validation

| Independent check | Result |
|---|---|
| TypeScript with no emit and incremental compilation off | Passed |
| Next lint | Passed with zero warnings or errors |
| Unit tests using threads, integration files excluded | Passed, 235 tests across 39 suites |
| Restricted PostgreSQL migrations and repeat | Passed, all 56 recorded once |
| Database tests using threads and serial files | Passed again after edits, 16 tests across six suites. Database stopped |
| Standard Next production build | Failed during the external Google Fonts requests under the approved network block |
| Diagnostic build with local font fixture | Reached Webpack, which requested an ancestor manifest outside the project. The sandbox denied access |

The second diagnostic run also models the inaccessible host manifest as absent. The helper runs only in the approved sandbox and returns a missing-file result for that path. No host configuration was imported. The offline font fixture and diagnostic helper stay outside the source archive.

### Reproduction and change boundaries

The guarded lab launchers are under work/konek-lab-01. Run all project operations with its guard wrapper. The checks used the package-local TypeScript, Next and Vitest CLIs. The characterization launcher runs unit suites with two threads, then TypeScript and Next lint. The independent work/phase1/database.py helper starts the lab cluster, uses the application profile to run the migrations and serial integration suite, and stops the server on exit. The isolated environment is a process sandbox. Host trust and deployment history are still owner review items.

The original Phase 0 digest remains the source reference. Phase 1 changes are confined to the ESLint root, two unused-argument or variable fixes, the characterization test, inventory, traceability matrix and progress log. Generated workers, dependency directories, temporary logs, external helpers and database files are excluded. No SQL history or product journeys changed. To roll back these edits, use the preserved approved Phase 0 ZIP in the cleared environment. Keep production, vendor operations and deployment disabled.

### Remaining work

No real device, live supplier, banking, recovery drill, production service, browser journey or launch approval is covered by these results. User-facing font rendering needs a separate build with reviewed real font assets. The historical startup compromise still requires independent source and exposure review. Existing financial tests cannot certify recovery from unknown payouts or orders.

### Phase 1 restart point

The diagnostic Webpack run compiled successfully with the local font fixture and ancestor boundary. Its process worker stalled at the type-check stage. The build trace showed completion of the type-check span, and the idle child was stopped after checking its identity. This diagnostic exited with SIGTERM and did not establish a successful build or page generation. A subsequent independent TypeScript run including the generated Next route types passed with zero diagnostics. The standalone lint run is authoritative because the existing Next config skips lint during builds.

The Phase 1 archive includes 797 reviewed-source and documentation files. The test count is 251 across 45 files. Start any subsequent work from this source checkpoint, with all lab controls intact. Reproduce the standard build using reviewed offline Sora and Inter assets and a project root isolated from the host manifest. Investigate thread-based Next workers for the restricted process environment. Verify page generation, PWA output and visual fidelity before calling the build green. The next financial task is K-01, beginning with a synthetic lost acknowledgement, process restart and late-success regression. Keep the original hold, prove one debit and requery by the original instruction reference before allowing any new submission.

## Build recovery and Phase 2 · 23 December 2026

The owner requested the build fixes followed by K-01. Verified the Phase 1 archive digest, all 797 source files and the approved lab profile manifest. Retrieved only static Latin variable fonts and OFL licenses after checking npm archive integrity. Inter 5.3.2 and Sora 5.3.1 from Fontsource replace the external Google Fonts fetch. Their respective WOFF2 SHA-256 digests are 7607354f1c7c3affaa83d5efbc70b35528d5f4a9d2976f5537c21a5ffc9caa90 and fa26406eeda9a3c6ec3d9ea8813c3045d6dc755e30c716d5c094e8ef43be5a7f. The lab opts into thread workers and isolates the inaccessible host manifest. No font fixture is used.

### Build checkpoint

The guarded Next production build exited 0 with 273/273 static pages. The build used the local fonts, KONEK_BUILD_THREADS=1, and the lab-only ancestor boundary. Webpack logged cache snapshot warnings and Next logged four invalid cache revalidation URLs with an undefined local IPC port during static generation. No external URL was enabled. The preview was extracted from the generated public HTML with scripts and external links removed. The raw build and preview are excluded from the source ZIP.

### K-01 scope

Both withdrawal and business vendor transfer handlers released funds on a thrown provider error. Both clients generated a new key per submit. Work covers durable instruction identity, the existing separate ledgers, pending/unknown outcomes, original-reference lookup and duplicate-safe resolution. K-02 and K-03 remain separate. No provider approval or live payout is inferred.

### K-01 implementation and evidence

Migration 0057 adds payout_attempts. The original transaction or business transfer, hold journal, reservation where applicable and unique instruction commit together before sending. Only the insert winner submits. A lost acknowledgement, malformed response or failure to commit resolution leaves the original hold intact. A definitive decline releases it. A row lock serializes settlement and release, and the journal, outcome and audit record commit together. Account resolution during settlement uses the same transaction client. Generic purchase recovery excludes withdrawals.

The cron tick checks up to 100 unresolved attempts older than five minutes by original reference. Verified lookup answers must match provider, reference, kind, owner, destination, amount, currency and any recorded provider reference. Unconfirmed attempts rotate through the queue with a one-time escalation marker. This marker records the alert attempt, not delivery. Operator review remains necessary if the alert channel fails. Never replay the send to clear an unresolved hold. Existing historical rows remain readable. Review older pending instructions lacking a 0057 record separately against independent provider evidence.

Both API routes return 202 for pending and 409 for changed details under one key. The clients keep an opaque request key in session storage under a digest of the route, destination ID and amount. They retain it on network failures, unreadable replies and pending outcomes. The PIN and bank details are not stored. A new tab, cleared storage or a new key cannot establish that two requests represent the same intent. Check history before starting another payment. No browser interaction with a live service took place.

Two synthetic integration runs passed all 19 tests including concurrent retries, lost acknowledgement, mismatched currency, escalation, reloading the worker module with the database intact, competing recoveries, one late settlement, definitive decline and business recovery. The restart test reloads modules in-process. It does not kill an OS worker. The second run confirmed 57 migrations and stopped PostgreSQL. Before the production simulator guard, 236 unit tests, type checking and lint passed. The payout simulator is now restricted to development/test and refused on production deployments. The original adapter had no real transfer or status implementation. A key alone cannot make it ready.

Rollback requires disabling payout entry and pausing the reconciliation job first. Preserve 0057 and all holds, request keys, journals and audit history. Reconcile unresolved instructions before re-enabling any compatible version. Do not restore the unsafe timeout-release handler or reverse a journal solely because a lookup failed. No deployment, remote migration, push, external payment or provider activation took place.

### Final verification and handoff

The final guarded run passed 238 unit tests in 41 files, tsc --noEmit --incremental false, and next lint with no warnings or errors. After the simulator guard, a third isolated database run passed 19 integration tests in seven files. The migration check returned 57 and confirmed the synthetic database identity and local socket. PostgreSQL stopped cleanly. The preliminary archive passed startup configuration, lifecycle and lockfile checks plus the credential pattern scan. These are bounded checks, not independent certification.

Changed files relative to Phase 1
- Build and fonts — next.config.mjs, src/app/layout.tsx, src/app/fonts/{inter,sora}.woff2 and corresponding licenses.
- Persistence — db/migrations/0057_payout_attempts.sql, src/lib/ledger/{accounts,reservations,reservationRecovery}.ts.
- Payout handling — src/lib/payout/{instructions,provider,browserRequest}.ts, src/lib/withdrawals/withdrawService.ts and src/lib/business/businessVendorService.ts.
- Routes and screens — src/app/api/{withdrawals,business/vendors/transfers,cron/tick}/route.ts, src/app/wallet/withdraw/page.tsx and src/app/business/vendors/VendorsClient.tsx.
- Tests — src/lib/payout/{browserRequest.test,provider.test,instructions.integration.test}.ts.
- Documentation — docs/{engineering-progress,prd-traceability,provider-matrix,release-runbook}.md.

Lab commands were the guarded characterize and build-real wrappers, plus work/phase1/database.py for the guarded migration and serial integration tests. The build uses the lab-only ancestor manifest boundary. The offline homepage snapshot is a visual reference with scripts, navigation and form submissions disabled. It retains the existing Raviion branding. No interactive mobile, independent provider statement, actual process-kill, restore drill or live callback test was performed in this slice.

Continue with K-02 in src/lib/marketplace/purchase.ts. Start with a synthetic delayed eSIM order and assert zero fallback orders after ambiguous acceptance. Then address K-03. Remaining Phase 2 work includes returns and reversals, provider authentication, cross-currency correctness and production isolation for other modules. Keep release switches off. The approved archive lineage is local and is not a verified current GitHub checkout.

Final K-01 build exited 0 and generated 273/273 static pages. Three webpack cache snapshot warnings and four local cache revalidation URL warnings persist under the guarded thread-worker build. Lint ran separately. The regenerated offline preview contains nine images, two stylesheets, zero script tags and zero external src or href attributes. The preview and final digest are kept alongside the checkpoint, outside the source archive.

## K-02 · supplier order safety · 23 December 2026

Verified the K-01 SHA-256 c271465274231d1b26f48b85c55068a024e00a127673092c414b6579714f12dc, all 809 source files and the lab profile manifest. The purchase handler, failover helper and HTTP retry policy could continue after an ambiguous dispatch. Migration 0058 adds unique instruction, receipt and active attempt constraints without altering historical evidence. Marketplace checkout now commits the transaction, wallet hold, reservation, supplier, SKU and first attempt together. Explicit non-acceptance or an absent adapter permits the next eligible listing after rechecking the same product, operator, allowance, validity and price. A transport exception or ambiguous response cannot advance the chain. Purchase POST retries are off. The browser retains the key while unresolved, sends the displayed quote and uses the current transaction state on replay.

A separate cron reconciler checks the original reference, supplier, SKU, currency, amount and any recorded provider reference. It never orders. One transaction posts settlement, profile and audit after matched delivery. Generic reservation recovery skips these attempts. The optional lookup contract is tested with a synthetic supplier. The live adapter has no independently verified original-reference lookup, so unresolved live attempts require review. Do not enable the route.

The guarded upgrade confirmed 58 migrations over a synthetic Unix socket, 22 integration tests passed including delayed success, wrong SKU, competing workers, no fallback after a timeout, confirmed non-acceptance and stale quote refusal. PostgreSQL stopped. 238 unit tests and type checking passed. Lint identified one unused catch binding after retaining accepted order numbers. Removed the binding and queued a repeat check. Rollback requires stopping new orders and recovery, retaining 0058 and the held funds and reconciling by original reference. Never revert to timeout failover.

### K-03 investigation

The production mock flag could override production mode. Multiple provider selectors and services defaulted to simulators. No signed release approvals are evidenced. Keep new unapproved actions disabled while retaining support, history and verified reconciliation. The owner authorized a push and deployment only after all checks pass. That condition remains unmet.

### K-03 implementation and verification

The K-02 archive passed the static checker at 811 files with SHA-256 52f83b7d6462cbbb46c12bd5289ba79a134d56664de8cca14d051bf69c9340a8. It is an intermediate checkpoint. Use the later K-03 archive for continuation. See docs/k02-k03-changes.md for the cumulative file list relative to K-01. The approved source is an archive without Git metadata or a verified Vercel project link.

Production has no approved new programmes in this revision. The shared policy in src/lib/security/programmes.ts denies all new operations covered by its 30 initiating POST handlers before authentication, database calls or submission. This includes the business API, agency commission payments, white-label purchases and corporate travel. Direct service checks protect financial operations and both scheduled dispatchers return zero without claiming work. Four synthetic endpoints return 404. Mock adapter methods and registries are protected. No production override via ENABLE_MOCKS or the synthetic KYC approval flag is allowed. The test-only checkout, fake receiving accounts, placeholder meter results, test receipts, simulated card authorization and shared test email sender are restricted. Development simulation requires local mode and explicit opt-in. Existing verified payment callbacks remain separate from new funding. A fake Fincra webhook cannot credit a production account. Support, history, disputes, refunds and cancellations were not placed behind the new-order check.

Guarded startup-check imported the reviewed Next configuration with production mode, accepted a closed configuration and rejected both a forced simulator flag and an attempted simulated live route. The final synthetic PostgreSQL run through work/phase1/database.py passed 30 tests in nine files, version 58 over a local socket. The database stopped normally. The K-03 matrix invokes the route functions with synthetic request contexts and a synthetic authenticated session. It checks 30 unavailable responses and four hidden simulator endpoints under missing credentials, provider disabled, programme revoked and forced mocks. It verifies unchanged NGN balance and total journal count, zero recurring dispatch and successful support inbox access. Independent switch tests cover revocation and disablement in simulation. This demonstrates the closed state only. There is no approved live route to test for positive availability or selective revocation. Compiled-check exercises the actual Next production POST exports directly without starting a network listener. It does not exercise HTTP middleware, mobile layouts, deployed caches or provider systems.

During verification the first route harness lacked the Next dynamic route context. Added a synthetic params object. A type check found an omitted simulationAllowed import in the NGN selector. Added the import, strengthened assertions to check specific refusal messages and the KYC error class, then reran all database tests. An extra K-02 regression now confirms that a generic failed response keeps the debit held until a matched original-reference rejection releases it exactly once under competing recovery workers. No second order was sent.

### Release decision

The owner authorized GitHub push and deployment conditional on all checks and approvals passing. No push, live connection, deployment, production change, purchase, credential action or external containment claim has been made. Build checks alone cannot satisfy the condition. A verified remote base and deployment project, external recovery evidence, independent provider and route approvals, two release signatories and the release drills are absent. The current production policy intentionally leaves these services unavailable. Keep those gates closed. No secrets belong in the archive or progress document.

Rollback must preserve 0058, the original references, order outcomes and held funds. Keep the new-order block active while reconciling. Do not restore the previous production mock override. See docs/release-runbook.md and docs/provider-matrix.md. Next engineering work is the remaining Phase 2 controls, including GBP/EUR accounting, reversals and returns, authoritative provider reconciliation, tenant and approval checks, and restore and mobile verification. Do not move directly to live enablement.

Final guarded characterize exited 0. All 238 unit tests in 41 files passed, TypeScript with no emit and incremental compilation disabled passed, and Next lint returned no warnings or errors. The corrected suite also verified the expected KYC refusal type. The lab startup and compiled-handler checks are external verification harnesses, excluded from the application ZIP. These checks use no live provider accounts or production database.

Final build-real exited 0 with 273/273 pages on the corrected source. Three cache snapshot warnings and four localhost revalidation URL errors with an undefined worker port remain in the restricted build. Normal hosted runtime and cache behaviour are unverified. The final compiled-check passed all 34 POST handlers with no database connection or listener. The source archive check accounted for 82 changes since K-01 across 814 files, with the prior migrations, package manifests, Vercel configuration and lab controls unchanged. The SHA-256 digest is stored beside the archive.

## Phase 2 financial controls · 23 December 2026

Validated K-03 against SHA-256 3245a4a0f70ad6dd92e597dc32e98f114d03c7a8ca8a1f0f07efae043d371fd8, all 814 source files, security profiles and static policy. Work remains confined to konek-lab-01. Added migration 0059 for account currency enforcement on new entries, review cases, refund requests and payout adjustments. Replaced separate receiving paths with a single verified credit transaction, guarded wallet funding and introduced two-person refund review. Added synthetic financial regressions. No production route enabled.

The first integration run passed 35 tests on 0059. Two inflow unit fixtures needed adjustment after account lookup moved inside the posting transaction and unknown provider receipts became retryable. Updated the transaction mock and explicitly asserted the retry error and no credit. The next run passed 239 unit and 38 database tests, including competing returns, reversal, mismatched owner and a revoked distributor. A new admin session lookup exposed an outdated KYC configuration type. Updated the type to use the resolved session. Added migration 0060 and further session, FX and private storage checks. The earlier counts do not include these later changes.

### Financial checkpoint · implementation record

- Receiving and funding. The shared verified inflow path locks an original reference, resolves across both personal and business account tables, checks active status, provider, currency and safe amounts, and credits only one wallet. Unknown, mismatched or closed account details create review cases. Confirmed fees are segregated in fee clearing pending finance approval. Paystack confirmation checks the original funding instruction and verified reference, amount, currency and status. Journal, transaction, timeline and audit updates share one database transaction. A pending result remains retryable. A late failure cannot undo a delivered credit.
- FX and ledger. Safe integer checks and exact integer accumulation protect journal balance. Decimal rate arithmetic rounds only at the minor-unit boundary. Internal USD to NGN uses one rate snapshot and replays the recorded result even if its response cache was lost. An adjustment does not call FX. There is no external FX execution or new remittance product here. Wallet overdrafts use the database guard. Transaction-scoped account creation rechecks the account under a lock.
- Payouts and refunds. The cron worker can ask the original provider for verified return or reversal evidence. The test double implements this contract. Real connectors remain unavailable. Owner, route, amount, currency, destination, provider reference and wallet must match. A corrective journal links to the original attempt without modifying the posted settlement. The original paid attempt remains historical and the adjustment records its subsequent outcome. Corrections trigger a best-effort notice. Refund requests require a different finance approver with a current grant and matching original debit, currency, amount and journal. The direct legacy helper is test-only. The admin console now asks for explicit approval. Fraud flags cannot assert a bank rejection.
- Business operations. The former bulk path paid from the owner's personal wallet. It now uses the recorded business wallet, checks the submitter at creation, claim and debit, and separates pending items from declines. Competing batch claims cannot both dispatch. Sandbox business API keys remain validation-only and live keys cannot initiate spend. Recurring top-ups claim their run before dispatch. This does not implement the later payroll product or its file-version approvals.
- Access and storage. Admin sessions are checked against database grants and user status, with server-side revocation on role, email or active-state changes. Converted 122 admin consumers to await those checks. Customer logout invalidates the stored session. Cookie API writes now run the origin check with exact protocol, host and port. Private KYC storage rejects configured public and build roots and mismatched owner keys. Upload audit and metadata commit together. Admin document access is audited. New signed webhook bodies use the existing encrypted envelope. Invalid deliveries do not store raw payloads or signature headers. Exact signed bodies are deduplicated per provider and stale processing is eligible for replay. Older records retain compatible reads. Finance cases default to a provisional one-day due time, subject to operations approval.

### Verification record

Guarded migration and serial integration command via work/phase1/database.py confirmed konek_synthetic, konek_fixture, Unix socket, 61 migrations and 41 passing tests in ten files. No production data was used. The final checks include a signed callback reporting 1 minor unit with mocked server verification reporting 10000, invalid signature, duplicate valid callbacks with private evidence, provider verification, EUR and GBP 500 gross less 4 fee, closed details, rejected ledger currency substitution, lost FX response cache, deactivated requester, competing refund approvers, wrong-workspace role, revoked distribution access, personal/business wallet isolation, role revocation, return and reversal. Two concurrent USD 80 reservations against USD 100 yielded one successful hold and USD 20 remaining before the fixture release. Unit tests reached 243 in 43 files, including origin and private path checks.

The read-only reconciliation wrapper work/phase2/inspect.py used the guarded psql ledger-inspect.sql script. The first shell heredoc attempt was denied by temporary file controls. A reviewed SQL file passed under the same profile without changing permissions. After the final suite, 276 synthetic journals were present. Currency mismatches, unbalanced journal/currency groups, negative wallets, differences between rebuilt and cached account balances and duplicate transaction settlements were all zero. The server stopped. This is internal ledger reconciliation only. It does not establish agreement with live settlement or bank reports.

### Build and release decision

The final guarded characterize run exited zero. TypeScript passed without emitting files and ESLint reported no warnings or errors. The offline production build with KONEK_BUILD_THREADS=1 exited zero and generated 273 of 273 static pages. It logged three webpack cache snapshot warnings and four revalidateTag URL errors with an undefined local port. Reproduce these in an approved deployment-like environment before release. The closed startup configuration passed and the simulation override and unapproved live route were rejected. All 34 compiled POST handlers returned their expected 503 or 404 response in direct invocation without a database. This checks denial behavior only.

Release is on hold. The user's GitHub and deployment instruction is conditional on passing all checks. No push, deployment, external provider request or production migration was performed. The lab source has no Git checkout or linked Vercel project. Verify the trusted upstream revision and intended deployment target before publication. Keep the external incident recovery, credential rotation, independent sign-offs and release drills open until evidenced.

Next, test fresh installation and backup restoration in isolation. Exercise independent notification retries, partial refunds and chargebacks, provider event identifiers beyond identical signed bytes, MFA and remaining access and mobile journeys. Obtain approved provider contracts and fixtures for positive flows, including real adjustment lookup semantics. Compare internal records with independent settlement and bank reports. Follow docs/release-runbook.md for rollback. Retain 0059 through 0061, outstanding holds and posted journals, and keep the client and server safeguards in force. This checkpoint is not Phase 2 acceptance.

### Phase 2 · fresh database and logical recovery rehearsal · 23 December 2026

Completed on the financial source archive with SHA-256 2e9c9c9ddcc635f57801a46f1e34ff96ecebbd03820bc1212b7eedd07c3b4371. The preflight compared 824 source files, checked the 182 changes since K-03 and confirmed the approved isolation profile. The rehearsal changed no application logic or migration files.

- The lab-only runner work/phase2/drill.py uses the existing db-guard for PostgreSQL and the canary and application guard for clients. Each phase confirmed the non-superuser fixture role, socket-only access, blocked admin login and denied external TCP, loopback, outside socket, outside file and policy write probes. The source fixture check confirmed two reserved-domain addresses. The backup client used read-only transactions.
- A separate empty PostgreSQL cluster ran scripts/migrate.mjs. All 61 migrations applied, a repeat run reported “Migrations up to date.” and there were zero journals. This covers database installation only.
- A second empty cluster restored the custom-format logical backup in one transaction with pg_restore --exit-on-error --single-transaction --no-owner. Before and after, 110 table count and content fingerprints and seven sequence values in public and lab_fixture compared equal. The two comparison files had SHA-256 e7e89d20b7ecf6d14ed89c9f06963948d78be7ba74c0aeaaaec8904147517f28. These are consistency checks for synthetic data.
- Both populated databases had 276 journals and zero currency mismatches, unbalanced journal/currency groups, negative wallets, balance cache differences or duplicate settlement groups. All three servers stopped. Evidence remains under work/konek-lab-01/tmp/drill.CwNWuz and the separate test clusters under work/konek-lab-01/db/drill-xyrm4jyv. Keep databases and dumps out of source archives.
- The runner uses work/konek-lab-01/drill-* and work/phase2/validate-rehearsal.py for the updated handoff. Run only against a matching approved lab checkpoint, with no other server occupying its socket. The previous financial archive remains unchanged.

This exercise does not cover production backups, owner or privilege restoration, encryption key recovery, off-site recovery, point-in-time recovery or a production recovery time target. The release hold remains. Next implement durable notification retries for financial adjustments and test delivery failure, restart and duplicate processing without repeating the financial posting. Retain the other outstanding items in the preceding release decision.

### Phase 2 · EVT-02 adjustment notice retries · 23 December 2026

The rehearsal checkpoint matched all 824 files before edits. The prior adjustment code sent a best-effort push after commit and the generic helper recorded sent_at even for zero push acceptances. Migration 0062 adds one adjustment_notices job per new payout adjustment in its posting transaction. Existing adjustments are not backfilled because prior delivery cannot be inferred. No change was made to generic notifications or to the daily scheduler configuration.

The authenticated cron tick calls src/lib/payout/notices.ts. A five-minute claim lease and an attempt counter protect against concurrent claims and stale completions. A single notification ID anchors the in-app receipt and the existing service worker tag. The worker checks personal status, current business payment authority and push preference at each claim. A failure or zero accepted subscriptions leaves sent_at empty. Retry eligibility follows 1, 2, 4 and 8 minutes, but actual attempts depend on the scheduler. Five unconfirmed attempts lead to a financial review. Accepted means at least one push service accepted the request. It does not prove device display or receipt on every device. A crash after remote acceptance can cause a repeated push. The stable tag can coalesce visible notifications on supported clients.

First run passed 44 integration tests and 243 unit tests. Lint flagged an unused import in notices.ts, removed before rerunning. Tests simulate a lost worker lease, concurrent workers, an exception, zero acceptances, later acceptance, revoked business verification and push opt-out. The provider and push service are test doubles. No live notifications were sent.

Guarded rerun after the import fix passed 243 unit tests in 43 files, 44 database tests in 10 files, TypeScript and separate lint. The lab-only work/phase2/notice-inspect.py read ten synthetic jobs across the two runs. Four had mocked push acceptance with a sent timestamp, four were suppressed without one and two reached five attempts without one. Each exhausted job had one matching review. All ten had distinct receipt IDs. The database was stopped after inspection.

The new work/phase2/drill.py preflight uses validate-notices.py and the fresh installation expects 62 migrations. All 62 applied to an empty cluster, a repeat was a no-op and the separate restore matched 118 comparisons including the queue. The 362 synthetic journals showed zero differences on each of the five ledger checks. Evidence is under work/konek-lab-01/tmp/drill.QL6kOq with disposable clusters under db/drill-g9lbcwiy in that lab. The earlier rehearsal entries describe historical runner versions.

Offline production build exited zero with 273/273 static pages, three webpack cache warnings and four invalid local revalidation URLs as before. The 34 compiled denial checks and closed startup checks passed. Release remains on hold. No push or deployment occurred. Keep migration 0062 and all queued evidence if dispatch is paused. See docs/release-runbook.md for rollback and cadence considerations. Next address partial refund and chargeback controls, with distinct wallet and external recovery evidence. EVT-02 remains partial for other channels, scheduling, monitoring and real device confirmation.

### Phase 2 · refund evidence, reconciliation and staff authentication

Preflight matched all 827 files in the notices checkpoint and the lab profile. Migration 0063 adds immutable-reference refund cases and a separate confirmed_returns evidence boundary. No HTTP request can insert a partner confirmation. A pending case must bind to the original ledger debit, owner, currency and journal. Finance grants are rechecked on submission and approval. The approver submits the exact case ID. Wallet returns produce a new balanced journal. A confirmed external refund or chargeback consumes its evidence without also crediting the wallet. Remaining value is retained on partial approval. More complex net postings and ambiguous evidence fail closed pending review. Legacy pending requests need their original submitter to provide evidence. Existing posted journals are unchanged.

The admin refund component is in src/app/admin/RefundPanel.tsx. The guarded render-preview script uses the real component, local fonts, Tailwind and synthetic values with scripts and submission disabled in outputs/Konek-refunds.html. The first guarded run passed 46 integration and 243 unit tests, type checking and lint. The reference-only evidence field does not independently prove a partner outcome.

REC-03 now has a typed personal virtual account close boundary in src/lib/ledger/settlementClose.ts. The ledger side uses actual funding entries. Bank and provider inputs are synthetic statements. Differences create finance reviews. A matching retry cannot clear an open case automatically. Live adapters, all other products and automatic daily ingestion remain outstanding.

Migration 0064 binds staff sessions to an active operator-enrolled encrypted authenticator seed. The admin login now requires a six-digit code. Pre-migration sessions lack a factor and must be replaced. No staff member is automatically enrolled. Do not roll this out before authorized enrollment, backup access and recovery have been rehearsed. Lab tests use public test vectors only.

EVT-01 adds optional provider event identity from an authenticated adapter. The framework retains the encrypted first delivery and flags conflicting signed bytes for finance. No transaction reference is assumed to be a unique delivery ID. Existing adapters without a documented event identity retain the exact-body fallback. Guarded integration tests passed 48 cases in 10 files. Unit tests passed 246 in 45 files. The concurrency test consumed one authenticator code exactly once. Simulated missing bank movements opened review cases that stayed open after a matching report. Keep live release blocked. Proceed only with independent, disabled-by-default Phase 3 controls.

### Phase 3 A · first restricted release control

The Phase 2 safeguards archive f6cc412ef78e32d5533acc0911dd09e31c2bebd3757beaa332c66c8331a551bf passed the static scan of 835 files, including 20 changes since the notices checkpoint. The final guarded Phase 2 run passed type checking and lint. External acceptance remains open. No live capability was opened.

Migration 0065 creates an off-by-default eSIM marketplace policy, per-user product and supplier eligibility, expiry, cohort and NGN amount ceiling, and the release.pause grant. src/lib/security/capabilities.ts keeps live orders blocked by the existing environment policy. The customer catalog is filtered by eligibility. At checkout the server checks current status, verification, valid supplier and amount before a hold, within the first reservation transaction and before dispatch. A confirmed prior order can still be queried during a local pause. The recovery worker keeps reconciling existing attempts. The generic purchase service and corporate travel POST cannot establish the new grant and are unavailable for new eSIM orders. Corporate travel history is preserved. Reinstate corporate ordering only through a reviewed business-specific approval, destination, supplier and wallet policy.

The new /admin/releases screen checks permission and audits access. POST /api/admin/releases checks the staff session, reloads the grant, locks the revision through a conditional update and records the action. It permits only maintenance and emergency stops, never opening or downgrading an emergency. The existing /marketplace screen distinguishes a paused store from a connection failure. The offline lab renderer created outputs/Konek-esim-controls.html from StoreStatus and ReleaseCard. Both local previews are read-only, synthetic component states. Browser interaction, device layouts, screen readers and installed PWA behavior remain to verify.

Tests include closed default, wrong person and supplier, excess amount, explicit cohort allow, blocked legacy eSIM service, stale policy version, unauthorized pause, history after pause and emergency downgrade refusal. The guarded database run passed 50 tests across ten files. Detailed file inventory in docs/safeguard-changes.md.

### Verification and restart record

The final guarded characterize run passed 247 unit tests in 46 files, TypeScript and ESLint. The final guarded database run passed 50 tests in 10 files on konek_synthetic as konek_fixture. work/phase2/drill.py now preflights validate-controls.py. The empty cluster applied all 65 migrations and the second execution applied none. The independent logical restore in db/drill-p_a45i53 matched all 123 table/sequence lines under work/konek-lab-01/tmp/drill.FCKJMn. All three servers stopped. The populated ledger showed 592 journals and zero currency mismatches, unbalanced groups, negative wallets, cache differences or duplicate transaction settlements. These checks use accumulated synthetic records only.

| Release | Implemented locally | Sandbox evidence | Blockers | Launch |
|---|---|---|---|---|
| Wallet refunds | Request, independent approval, partial amount, original debit checks | Concurrency, stale approval, excessive amount, duplicate evidence | Complex journals, disputed pending cases, staff enrollment, finance sign-off | Hold |
| Chargebacks and external returns | Evidence match and no additional wallet payment | Synthetic confirmations, mismatch, duplicate approval | Authenticated source integration, settlement accounting and delayed card clearing | Hold |
| Receiving close | Personal virtual account journal comparison | Two currencies, missing bank row, matched retry and unresolved case | Real report sources, daily import and remaining routes | Hold |
| Staff access | Authenticator and session binding | Public test vector and concurrent replay | Managed provision, recovery, masking and access review | Hold |
| eSIM marketplace | Local eligibility, order stop and history access | Service tests and rendered states | Approved supplier, positive device journey, pricing, per-market limits, customer support and independent signatories | Hold |

For a future session start with the latest source archive and checksum, work/phase2/validate-controls.py and the existing lab profile. Re-check the security gate before execution. Use the guarded characterize, integration via work/phase1/database.py, build-real, startup-check and compiled-check scripts. Generate static component previews with render-preview and render-controls under the same guard. The packaging helper is work/phase2/snapshot.py controls. Never include the lab database, credentials or generated dependencies. Keep the other unresolved recovery, acceptance and external partner items above open.

Final guarded production build exited zero and generated 275/275 static pages. It repeated three webpack cache snapshot warnings and four invalid localhost revalidateTag URLs. The separate lint command passed. Startup accepted the closed configuration and rejected the override and unapproved simulation. The 34 compiled POST denial checks passed. The lab-only release-check initially read an asynchronous route module synchronously. Awaiting the same module confirmed the compiled releases, marketplace and admin login pages exist and the staff control exposes POST with no GET mutation. This is not a browser or live end-to-end test.

Next work is to extend the Phase 3 A policy checks to remaining services, validate the customer and admin paths in a cleared browser environment and complete the outstanding Phase 2 evidence items in the table. Preserve the launch freeze. The GitHub push and deployment conditions have not been met.

### Phase 3 A and B · business distributions and workspace access

Verified the controls checkpoint against 842 files and the lab profile before edits. The old resolver selected the first owned business even when a team membership existed elsewhere. Invitations previously conferred active access immediately. WorkspaceSwitcher now offers per-tab selection from the signed-in user's memberships. The request helper carries the selected company on data requests, writes and exports. A server-side membership query scopes the authenticated user to that selection. A missing selection is accepted only for a single unambiguous workspace. Invalid or removed selections cannot fall back to another company. Switching replaces the page to discard in-memory forms, quotes and balances. The switcher shows NGN as the default wallet context. Existing transaction references and pending idempotency keys are preserved.

Migration 0066 adds invitation identity, expiry and acceptance. A new invitation or role change requires acceptance by the named, verified user before access starts. Reissue rotates the invitation. Expiry is 48 hours, a provisional engineering choice. Invitations are offered in the signed-in workspace menu only, with no external messages. Migration 0067 adds an off-by-default business distribution switch and workspace, actor, amount, audience and expiry checks. Membership removal and role change invalidate distribution grants, stop recurring schedules and revoke unclaimed validated batches. Posted journals and submitted instructions are preserved. There is no live enablement path. Existing personal sessions continue to work independently of a removed business grant.

The first two guarded runs each passed 247 unit and 52 database tests. Added further checks for role changes requiring acceptance, and corrected the application status and empty activity displays. The local render-workspaces preview uses synthetic names and no scripts. No new identity documents, live credentials or real customer information were used.

The workspace checkpoint passed the final guarded run of 247 unit tests in 46 files and 52 integration tests in 11 files, plus TypeScript, ESLint, startup denial and 34 compiled action restrictions. Production build exited zero and generated 276/276 static pages, with the three cache warnings and four localhost revalidation URL errors still present. Fresh install applied 67 migrations, repeat was a no-op, and the restore matched 124 table and sequence comparisons. The five internal ledger checks over 730 synthetic journals returned zero discrepancies. Evidence is in lab tmp/drill.xHXSyC. All database servers stopped. Rendered offline WorkspaceMenu, VerificationStatus and release card states contain no executable scripts. The browser tool blocked local file navigation. Layout, focus, tab switching and live interactions are unverified.

### Phase 3 B · business registration

The workspace checkpoint SHA-256 2909b13c526cd4a8ba6c10b59c8d4495d1832d45670142be8af7c788611390b3 passed static integrity and the 852-file comparison. This next slice extends the existing Nigerian CAC registration flow. Other jurisdictions are unapproved. Business registration is now closed outside the isolated simulation configuration. Previous applications remain readable. The former minimal POST body must use the updated registration steps to supply consent, ownership and product choices. No live invitations, company filings or external requests were made.

Registration.tsx uses three steps. Server validation checks jurisdiction, legal name, number, type, activity, directors, controlling owners, expected NGN volume in integer minor units, evidence reference, requested services and consent. The account owner is locked to avoid duplicate concurrent applications. The existing company fields remain in business_accounts. Additional ownership, authority reference, activity and volume data use a company- and applicant-bound encrypted envelope. The consent version, product requests and audit record commit together. The previous outbound alert containing a legal name was removed from this submission path. The admin list checks business.approve, masks phone and registration numbers and audits the view. No new public read of sensitive ownership data was added.

0068 adds business applications and independent reviews. 0069 extends the review list to funding and vendor payments. New applications require current, separately verified authority before approval through either admin action. A customer-submitted reference is never confirmation. Existing businesses without an application record retain legacy checks. For new applications the product gate verifies the current owner and proof expiry, company status and the specific product. No client can record partner approval. No real adapter for accepting proof or updating product decisions is connected. Synthetic database rows were used to exercise those conditions. Keep all new submissions and products closed in production.

The 69-migration guarded run passed 53 tests in 12 integration files and 249 unit tests in 47 files. Tests include competing submissions, encrypted field recovery, ignored client approval values, two approval paths, product isolation and expired authority. Guarded render-registration generated outputs/Konek-registration.html. The six product choices and three step labels were checked in the HTML. Browser rendering remains unverified due to the local file restriction.

Final guarded characterization exited zero, with no TypeScript errors or lint warnings. work/phase2/drill.py preflight validated the current registration source under the unchanged lab profile. The fresh cluster applied 69 migrations, including the product review scope expansion. A second run made no changes. Logical restore matched 126 comparisons and all five ledger checks were zero over 822 synthetic journals. Lab evidence remains in tmp/drill.yRVyJH and the separate test clusters in db/drill-6rsgb0xm. work/phase2/workspace-inspect.py independently found business_distributions and esim_marketplace off, two application envelopes with ciphertext and wrapped keys, zero orphaned reviews and zero active memberships retaining invitation IDs. The synthetic database server stopped.

| Slice | Local evidence | Release status |
|---|---|---|
| Workspace switch and role acceptance | Explicit workspace scoping, active membership, role change, invitation replay and expiry tests | Hold for mobile, browser and cross-product review |
| Business distributions | Off by default, scoped eligibility, claim and debit checks, invalidation of old schedules and batches | Hold for partner scope, customer approvals and operations review |
| Nigerian registration and KYB | Three-step synthetic submission, concurrent duplicate prevention, encrypted extra data and consent record | Hold for authorized evidence intake, identity checks, review workflow and consent approval |
| Product eligibility | Independent per-product decisions checked for new applications and expiry blocks new activity | Hold for external approval integration and legacy re-verification |

The initial build session was lost during trace collection after generating 276 pages. Automatic review timed out on a verification invocation. The permitted retry passed startup and route checks. The lab-only build-record wrapper repeated the same guarded build and saved exit code 0 in tmp/registration-build.exit. Final build generated 276/276 pages with three cache warnings and four undefined-localhost revalidation URL errors. The separate lint and TypeScript runs passed. All 35 compiled denial checks passed on the repeat build, including registration. The release page and staff POST checks also passed.

Next session should start with the registration archive checksum and work/phase2/validate-registration.py. Use work/phase2/registration-archive.py for this checkpoint only. Keep all execution inside the approved lab. Prioritize personal onboarding and recovery, authorized evidence provisioning, current identity status and expiry, mobile journey testing and review of remaining legacy product paths. No GitHub push, launch or deployment. Independent security recovery and launch requirements remain open.


## 23 December 2026 · VS Code and GitHub handoff

- Local editing branch `review/konek-phase-3` in the separate Konek folder. GitHub CLI reported push access to public `abydesign9/konek`. Read-only fetch of main matched the original ZIP revision `bbf67dfffb334ed25472a5970d50181c4bf6b3fe`. That tree still includes init. Do not switch to it or run it.
- Used git read-tree for the index only. Extracted the verified registration ZIP into the empty work folder. Compared all 860 indexed Git blob IDs against the archive bytes before committing. Preserved the unchanged executable mode for scripts/sync.sh. Only init was deleted relative to main. The source checkpoint is `f006e0e23e5477b077ffb38070b9bb9a7f3b13ff`. This is a consolidated import, not a reconstruction of historical commits.
- Added START-HERE.md and corrected this log's opening status. The previous archives, external evidence files and approved lab remain unchanged. Maintain this repository copy going forward. The portable export excludes Git history, private brief, lab, databases and credentials. Supply the matching brief separately.
- No application execution, new functional tests, remote write or deployment during handoff. The numbers above refer to the previous lab run. Push access is an account permission, not approval to publish. Check public visibility, sensitive content, CI and deployment triggers before publication.
- Rollback for this handoff only means reverting the documentation commit after preserving edits. Keep the repaired source checkpoint. Never roll back to the suspect parent. To resume use ID-01 in START-HERE.md. Revalidate the lab and source before running tests. The first test should prove unsupported users see restrictions before document collection and cannot transact.

## 23 December 2026 · Phase 3B personal access in progress

Started from clean local f5db176. Rechecked all 860 registration files and the lab security manifest with validate-registration.py. Signup had email OTP but no durable consent. Login used a password alone. Password change required an active session. The legacy phone path could create a separate user. Work in this folder is the editable source of truth. Mirror only reviewed source changes into the cleared lab. No live provider calls or publication.

### Personal access implementation and tests

The editable VS Code branch is the source of changes. work/personal/sync.py compared the registration archive and guard hashes and copied allowlisted changes into the lab. Synthetic fixture checks confirmed a restricted user and no TCP listener. The isolation probe denied external and loopback connections, outside socket access and reads of host evidence. The approved guard profiles did not change.

Implemented eligibility before signup, separate opt-in, July 2026 terms and privacy identifiers, atomic account and consent creation, single-use purpose-specific email proof, new personal login challenge, recovery key issuance and rotation, password reset, session revocation, audit, attempted notice and a 24-hour payout hold. Nigeria-only intake and hold duration are provisional. The phone route now allows existing legacy phone users only. It cannot create an account outside the consent flow. Enrolled accounts must use email login. Existing users without a saved key need assisted recovery.

Guarded personal-check rendered the four read-only states in outputs/Konek-personal-access.html. Checked the headings and inert markup. Browser automation refused file URLs. No interactive or real-device result is claimed. The first database run passed 57 tests. Adding two handler tests exposed a synchronous promotion test double. Changed that double to return a promise and reran unchanged assertions. Final personal-db passed 59 tests in 13 files, including the signup to login challenge, concurrent OTP redemption, expired OTP, unsupported signup, unverified spend, recovery replay and failed delivery. Guarded characterize passed 257 unit tests in 48 files, TypeScript and lint.

No live email, documents, production access, push or deployment. The recovery key is a possession check. It does not establish identity approval. Hold enforcement is limited to covered payout submissions. No lost-key override, external identity decision, automated notice retry or approval for production. See release-runbook.md for rollback and prd-traceability.md for remaining coverage.

### Personal access checkpoint results

Tested application revision `70d5a5000801119bc11b804ee3ebf3c45f4910c5`. The lab-only personal-build ran the offline build and compiled-check. It exited zero, generated 278/278 pages including /recover and the recovery API, and denied all 35 compiled production actions. Three webpack cache snapshot warnings and four invalid localhost revalidation URL errors remain. No external release approval.

work/personal/drill.py verified the source and guard manifests, backed up the synthetic upgrade, applied 70 migrations from empty, confirmed a repeat made no changes, and restored into a separate synthetic cluster. All 128 comparisons matched. Five ledger checks returned zero discrepancies across 960 journals. Evidence is in lab tmp/drill.iatm6F and db/drill-6j7q6p70. Servers stopped.

Next session should compare HEAD and local edits, read START-HERE.md, and check the personal handoff checksum. In this workspace use the trusted external work/personal/verify.py to compare the checkpoint with the lab before changes. The older registration validator targets the previous snapshot. Do not overwrite the VS Code worktree from the lab. Start with a failing synthetic test for declined identity retried through another provider, then test approval expiry, preserved statements and support. Keep the lab guards and live restrictions intact.

Files in this checkpoint

- `START-HERE.md`
- `db/migrations/0070_personal_access.sql`
- `docs/engineering-progress.md`
- `docs/prd-traceability.md`
- `docs/provider-matrix.md`
- `docs/release-runbook.md`
- `src/app/api/auth/email-otp/request/route.ts`
- `src/app/api/auth/login/route.ts`
- `src/app/api/auth/otp/verify/route.ts`
- `src/app/api/auth/recover/route.ts`
- `src/app/api/auth/signup/route.ts`
- `src/app/login/page.tsx`
- `src/app/recover/page.tsx`
- `src/app/signup/PersonalAccess.tsx`
- `src/app/signup/page.tsx`
- `src/lib/auth/emailOtp.ts`
- `src/lib/auth/intake.test.ts`
- `src/lib/auth/intake.ts`
- `src/lib/auth/password.ts`
- `src/lib/auth/personal.integration.test.ts`
- `src/lib/auth/recovery.ts`
- `src/lib/auth/session.ts`
- `src/lib/limits/checkLimits.ts`
- `src/lib/payout/instructions.ts`

## 23 December 2026 · Identity decisions in progress

Started from clean deca4d2. Matched all 869 files and the lab guard fingerprint with work/personal/verify.py. Checked the personal ZIP checksum. Static review found that tier recomputation could retain old grants after rejection and ignored method expiry. First regression covers the same synthetic customer applying by NIN after a BVN decline from another provider.

### Account-wide decisions and evidence

The initial work/identity/test.py run reproduced the bug under the approved guards. 59 tests passed and one failed. After a synthetic BVN rejection from fixture_a, a second NIN check returned tier 1. The same test now passes. The first implementation passed 63 database tests. After adding consent, delayed-provider, staff and production denial coverage, 68 tests in 14 integration files passed. The unit suite passed 257 tests in 48 files. Staff session and permission dependencies were stubbed only in the identity decision tests. Those tests exercise decision handling, not authorization of a real reviewer.

Migration 0071 adds generation identifiers, approval deadlines, renewal receipts, an effective status view and tier functions. Active negative results take precedence. Existing stored dates are honored at read time. New synthetic approvals use a provisional 90-day maximum, capped by earlier evidence expiry. Undated legacy approvals without a recorded expiry retain compatibility until a migration policy is approved. Never interpret that as live clearance. Renewal locks the user, increments the generation once, records consent and previous tier, supersedes unfinished documents and clears current grants. Earlier method rows cannot count toward a fresh tier. Customer record, checks, audit history and posted money records remain. Submitted reviews pause new restricted actions. Duplicate faces enter manual review. Fraud-specific suspension remains separate from ordinary decline.

New actions check current identity in the shared tier, velocity, marketplace, company access, invitation, virtual account and payout paths. Statement download and support remained accessible after expiry in the synthetic tests. The status card now links to both. Positive callbacks remain disabled regardless of configuration. The existing liveness page used a timer to show success. It now needs a server-confirmed fixture result, versioned consent and an active identity step. No real document, biometric, network request to a vendor or production data was used.

### Verification and handoff

Application revision `b27aa8d1ffe3ad6b05fe8673eab8dd0612b536a6`. The guarded identity-build passed separate unit, TypeScript and lint checks, generated 279/279 pages and exited zero. All 39 compiled production denial checks passed, including renewal, upload, submission and staff approval. The build still emitted three webpack cache warnings and four invalid localhost revalidation URL errors. These remain release blockers.

work/identity/drill.py verified the profile and source, backed up the synthetic upgrade, ran 71 migrations on an empty cluster, confirmed a second run did nothing, restored to another cluster and matched 129 comparisons. Zero currency mismatches, unbalanced groups, negative wallets, cache differences or duplicate settlements across 1,098 synthetic journals. Lab evidence is in tmp/drill.s8BV8q and db/drill-qj1j6q2a. All database servers used in the drill stopped. Network, outside file, outside socket and privileged role isolation checks remained in place.

Guarded render-identity and render-identity-journey generated outputs/Konek-identity.html and outputs/Konek-identity-journey.html. Checked the static HTML for six decision states, account links, a single renewal button and three journey panels including consent. Journey uses a simplified header and static example result. No script or active forms. Browser and physical device acceptance remain open. No provider onboarding, real identity checks, GitHub push or deployment.

Resume by confirming the local Git revision and checking for owner edits. Compare the handoff ZIP with the adjacent checksum and run the trusted external work/identity/verify.py in the original workspace before any lab execution. The previous work/personal/verify.py targets historical inputs. Preserve the verified application changes. Next test a name mismatch with a controlled information request, explicit reviewer permissions and no immediate grant. Check the release runbook for rollback restrictions.

Changed files

- `START-HERE.md`
- `db/migrations/0071_identity_decisions.sql`
- `docs/engineering-progress.md`
- `docs/prd-traceability.md`
- `docs/provider-matrix.md`
- `docs/release-runbook.md`
- `src/app/api/admin/kyc/[id]/approve/route.ts`
- `src/app/api/admin/kyc/[id]/reject/route.ts`
- `src/app/api/kyc/documents/route.ts`
- `src/app/api/kyc/identity/route.ts`
- `src/app/api/kyc/liveness/route.ts`
- `src/app/api/kyc/overview/route.ts`
- `src/app/api/kyc/renew/route.ts`
- `src/app/api/kyc/submit/route.ts`
- `src/app/api/kyc/verify/route.ts`
- `src/app/api/verification/status/route.ts`
- `src/app/kyc/CheckConsent.tsx`
- `src/app/kyc/bvn/page.tsx`
- `src/app/kyc/identity-checks/page.tsx`
- `src/app/kyc/page.tsx`
- `src/app/kyc/status/IdentityCard.tsx`
- `src/app/kyc/status/page.tsx`
- `src/lib/business/businessService.ts`
- `src/lib/business/financialAccess.ts`
- `src/lib/business/workspaces.ts`
- `src/lib/dollarAccount/dollarAccountService.ts`
- `src/lib/kyc/consent.ts`
- `src/lib/kyc/identity.integration.test.ts`
- `src/lib/kyc/kycService.test.ts`
- `src/lib/kyc/kycService.ts`
- `src/lib/kyc/renewal.ts`
- `src/lib/kyc/tiers.ts`
- `src/lib/kyc/verificationService.ts`
- `src/lib/limits/checkLimits.ts`
- `src/lib/ngnAccount/ngnAccountService.ts`
- `src/lib/payout/instructions.ts`
- `src/lib/profile/getProfile.ts`
- `src/lib/security/capabilities.ts`
- `src/lib/security/production.integration.test.ts`

## 23 December 2026 · Phase 3B review and recovery

Started from clean 932b9fa in the VS Code folder. Matched all 876 files against the isolated lab with work/identity/verify.py and verified the identity archive SHA-256. Reviewed the KYC decision, recovery, staff permission, team and delivery paths. Preserve production closures. Case handling must not confer a financial grant or replace identity evidence.

### Phase 3B review checkpoint

The first guarded 0072 run passed 72 database tests in 15 files, 257 unit tests in 48 files, TypeScript and lint. render-review generated four inert panels in outputs/Konek-review.html. Mismatch decisions trigger manual review, appeal responses are limited to structured categories and two active independent reviewers may permit a new identity cycle only. A verified-email lost-key case can be escalated without issuing any credentials. Retry leases bind notices to the original email digest. A voluntary renewal path covers undated legacy approvals. Added 0073 to invalidate account-wide sessions after active team removal or role change because current customer sessions lack individual workspace scope. 0067 continues to revoke grants and unsubmitted batches.

Open gates include independently confirmed identity evidence for lost-key restoration, hosted provider authorization, operator enrollment and real authority documents, review of undated legacy grants, consent policy, mobile and browser testing. No bypass for these gates. Continue independent Phase 3C work only with synthetic inputs.

## 23 December 2026 · Phase 3C connectivity hardening

Independent synthetic work added server-side recipient and catalog validation for airtime, data and bill purchases. The purchase API now preserves approved recipient metadata, rejects malformed mobile/bill identifiers and mismatched catalogue networks, and exposes an owner-scoped purchase detail endpoint for delivered tokens and provider references. The mock VTU adapter now retains pending purchase parameters and returns a synthetic electricity token when recovery requery confirms delivery. Focused validation and adapter contract tests pass, and TypeScript checking exits zero. Live provider authorization, real biller validation, actual token return and independent mobile/browser acceptance remain external gates.

## 24 December 2026 · Local reconciliation and Phase 3C

The resume integrity check detected local changes and stopped before execution. Preserved a private local snapshot of 12 additional files and the progress entry. Reviewed the purchase validation, token requery, adapter, home and navigation changes before syncing them into the isolated lab. The combined source passed 72 database tests after migration 0073. Two sessions for a removed member were invalidated while the owner's session survived. Phase 3B code saved as 9f2b05a. Unrelated home and navigation changes remain in the editable folder.

Phase 3C starts with delivery protection. The existing eSIM detail screen derived usage from the token and emitted the QR on page load. The local purchase status handler and receipt also included unprotected delivery values. Preserve the existing order and avoid new purchases when delivery is pending.

### Delivery and checkout changes · 24 December 2026

Integrated the existing local connectivity edits with PIN-protected personal delivery. GET activation now returns 405. The app requests private details by POST after checking ownership, service, delivery, rate and PIN. Receipt and purchase responses omit electricity and eSIM credentials. The access panel clears the PIN on submission, aborts on page hide, and hides the result after one minute or a visibility change. No analytics or remote QR renderer is needed. The detail page uses the original supplier, last confirmed usage time, and terminal status. The lab adapter simulates usage. No live usage or installation is verified. Historical database secrets have not been erased or rotated.

The initial delivery run passed 74 of 75 database tests. A prior fixture invented a reference and expected settlement. Now it first asserts the unknown reference retains the hold with no settlement, then supplies matching simulated delivery and checks exactly one posting across repeated recovery. The next run passed 75 database tests and 264 unit tests. Further changes cover postpaid and business exclusions, lowercase catalogue networks and uncertain checkout results. The four personal purchase screens use the returned order receipt, never an HTTP-only success message. A missing response blocks further submissions on that mounted form and points to history. This is not durable cross-device duplicate prevention. Pending bill reconciliation uses the original reference. The simulator's receipt map is process-local, so unknown references after restart remain pending.

The 4 pre-existing UI edits to globals.css, home/page.tsx, BalanceHero.tsx and BottomNav.tsx are included unchanged in lab testing and the local snapshot but excluded from the feature commits. Preserve them before any branch operation. The reviewed local connectivity additions are included in the delivery commit.

### Final local evidence · 24 December 2026

Phase 3B code 9f2b05a and Phase 3C code f4a9071 on review/konek-phase-3. The test input includes the four uncommitted local files above. The lab and VS Code source manifest matched 896 files. The only later edits are handoff documentation. The updated [personal delivery OpenAPI file](personal-delivery.openapi.json) covers five operations on four paths with redacted examples. This is partial API coverage. The local Konek-review.html and Konek-delivery.html files in outputs each show four inert synthetic states.

The guarded test.py run verified the restricted synthetic PostgreSQL role, fixture and no TCP listener. The canary denied outside reads, external TCP, localhost database TCP and unrelated socket access. The guarded review-build ran separate unit, type, lint, Next build and compiled denial checks. The drill.py run applied migrations to an empty isolated database, reapplied with no changes, then restored the backup into another empty database and compared row counts and ledger metrics.

The final isolated run passed 268 unit tests, 75 database tests, TypeScript and lint. The build generated 282 pages and exited zero with three cache warnings and four invalid localhost revalidation URLs. All 41 compiled denial checks passed. The drill covered 73 migrations and matched 130 restore comparisons. Five ledger checks found no discrepancies across 1,328 synthetic journals. The static previews do not establish browser or mobile acceptance.

The invalid URL stack points to Next server IPC revalidateTag with an undefined localhost port. Root cause and route impact remain open. No production approval, push or deployment. No live provider or customer data was used. Follow the 24 December release runbook before rollback. The prior insecure GET activation client must migrate to PIN-confirmed POST. Keep Phase 3B independent evidence gates closed and resume at ESIM-01 cancellation and repayment, then top-ups and BILL-02. The source ZIP excludes Git history, the private brief, lab dependencies, data and backups. Verify its matching SHA-256 sidecar before transfer.

## 24 December 2026 · Phase 3C servicing in progress

Verified 896 files against the previous lab manifest and preserved four unrelated local edits. Added migration 0074 for opt-in saved recipients, explicit simulated profiles, separate cancellation and supplier credit events, refund journal linkage and additions to an existing allowance. Reused the existing restricted marketplace, ledger reservations and two-person refund process. No live activation or supplier access. Testing the new paths in konek-lab-01.

### Phase 3C implementation and first tests

The first guarded run applied 0074 and passed 78 database and 268 unit tests. TypeScript identified a missing response-type check in the new finance test. Added the check, unknown-stock and stale wallet quote regressions, maintenance checks, and exact NGN confirmation. Confirmed the four checkout forms clear stale selections and require fresh confirmation when using a saved recipient by source inspection. The six static states in outputs/Konek-service.html are rendered from the components with synthetic values. They do not prove browser interactions.

Follow [the servicing matrix](prd-traceability.md), [provider restrictions](provider-matrix.md) and [rollback instructions](release-runbook.md). The two new API paths and four operations are documented in [the delivery contract](personal-delivery.openapi.json). The quoted fee and stock checks use local configuration and catalogue records. No supplier was contacted. Keep guest checkout, live cancellation terms, wholesale cash reconciliation, remote top-up requery, operator verification and real device acceptance open.

### Phase 3C servicing checkpoint · 24 December 2026

Feature commit 9609cae on review/konek-phase-3, plus the same four existing local UI files left outside the commit. The protected delivery snapshot 98ae8da61b6706c51a4fc3f7a07f0e5365116fa457524c43e191b641be4e6436 remains available separately. New snapshot Konek-phase-3C-service.zip and matching Konek-AI-handoff.zip use external SHA-256 sidecars. Verify the 903 manifest files before resuming. The private brief is outside this repository.

The final isolated run passed 269 unit tests and 79 database tests. TypeScript and lint passed. The build generated 283 pages and logged 3 webpack cache warnings and 4 invalid localhost revalidation URLs. All 43 compiled production denial checks passed. The fresh, repeat and restore drill covered 74 migrations. All 134 restore comparisons matched. Five ledger checks found no discrepancies across 1,436 synthetic journals. Browser, device and live supplier acceptance remain open.

The lab steps were a guard fingerprint and source comparison, canary render-service, test.py with restricted synthetic PostgreSQL, canary service-build and drill-c.py. The checks denied external traffic, local TCP database access and unrelated file reads. The separate synthetic restore reproduced the before-state row counts and ledger checks. The same cache and revalidation issues remain unresolved. No external deployment, push, supplier programme activation or customer funds. Record further evidence before any release.

### 24 December · Phase 3C payment recovery work started

Rechecked 903 source files and the approved lab guard. Four local home and navigation files remain unchanged. Building a personal order lookup, supplier case ownership and bill verification in migration 0075. A new device must see an unresolved order before another debit can be reserved. Supplier status stays tied to the original instruction. The lab disallows ordinary browser execution, so mobile layout checks will be recorded separately from physical device acceptance.

### Payment recovery and exception handling · 24 December

Migration 0075 adds bill_checks, supplier_case_owners, an owner history index and a view of unresolved orders. Staff with refunds.issue can claim a current case from the finance dashboard. Only the underlying payment event can remove a case. No staff button settles a reservation. The view includes stalled personal and company connectivity orders, missing prepaid tokens, cancellation and supplier credit delays, and refunds awaiting independent review. No raw recipient, token or PIN is included in the queue.

The signed-in personal recovery page is /wallet/recovery. It lists up to 50 orders with outstanding ones first. Current recipients are masked. The payment guard serializes personal service attempts per customer and service before the reservation. It blocks unresolved payments to the same number or eSIM product regardless of key. A recent equal-value delivery requires an explicit repeat decision and a fresh PIN. The ten-minute repeat warning, five-minute stall threshold and five-minute lookup validity are local assumptions. They are not approved live terms. Wallet and store entry points work without the original device's storage. Business and partner payment instructions retain their separate controls.

Electricity and TV require a single-use check bound to customer, chosen supplier, service, recipient, network, plan or meter type, NGN amount and the fixture fee. Billing verification and the receipt requery are simulations. An unmatched account, unavailable lookup, changed price or expired check cannot post a hold. Personal callers of /api/purchases must send checkId with matching details. The old meter-only request without an amount cannot authorize a payment. A 409 existing_payment response returns the original txnId and canRepeat. Only a separate confirmed purchase should send repeatOf. The account query is read-only and cannot trigger vendor submission.

First integration run passed 81 of 82. The eleventh purchase attempt was correctly throttled in a shared fixture. The TV scenario now uses a separately funded synthetic account. No rate limit was changed. Added a wrong supplier reference followed by a lost reference. Only matched delivery from lookup of the original instruction settled the hold. Unknown results stay open. The mock adapter keeps confirmations in memory. A process restart can leave a case unresolved pending independent evidence.

The mobile harness rendered the React verification, payment lookup and staff cards at 320, 360, 390 and 430 px using the bundled Satori layout engine with a local font. All 24 layouts stayed inside their horizontal bounds. The 16 rendered action boxes met a 44 by 44 px minimum. The PNG preview was visually inspected. These checks exclude browser text scaling, input focus, touch, PWA upgrades, full-page scrolling and native device behaviour. The HTML and PNG use read-only synthetic examples.

### Recovery checkpoint · 24 December 2026

Source commit eb55d6e on review/konek-phase-3. The 914-file lab manifest and portable snapshot include the four pre-existing uncommitted home and navigation edits. The previous service checkpoint remains available separately. Konek-phase-3C-recovery.zip and Konek-AI-handoff.zip have matching SHA-256 sidecars. The private brief and execution clearance remain outside the archive.

The isolated checks passed 269 unit tests, 82 database tests, TypeScript and lint. The build generated 286 pages and logged 3 webpack cache warnings and 4 invalid localhost revalidation URLs. All 44 compiled production denial checks passed. The fresh, repeat and restore drill covered 75 migrations. All 136 restore comparisons matched. Five ledger checks found no discrepancies across 1,559 synthetic journals. The mobile layout harness passed 24 component checks. Browser, device and live supplier acceptance remain open.

The approved lab ran test.py, canary recovery-build, drill-d.py and the mobile renderer. The separate offline private-build reran unit, type, lint, production-like build and compiled denial checks after a service worker change. The previous runtime cache policy allowed sensitive GET responses to be replayed. The revised configuration restricts runtime caching to same-origin immutable build paths, disables automatic start-page caching and retires five earlier runtime response caches on activation. A mocked worker activation and 13 network-only path checks passed. Inspected the generated worker for the new rules. Full service-worker lifecycle tests on actual devices remain required. No changes to database code after the successful restore drill.

No production credentials, partner APIs, publication or deployment. Operator lookup, names and zero fee are fixtures only. The progress matrix and release runbook describe the next checks and rollback. The previews in outputs/Konek-payment-recovery.html and .png are synthetic component renders, not phone screenshots.

## 24 December 2026 · Phase 3D · Personal NGN lab checkpoint

Application commit 7286522 on review/konek-phase-3. This entry supersedes the earlier static-only assessment for the approved lab. The four owner UI files were unchanged by this work. Five documentation files changed during testing. Their earlier static notes were preserved separately from this checkpoint. No live services, real banking details, production records, remote Git writes or deployment.

### Implementation

- Migration 0076 adds funding intents, the test account directory, masked-destination proof bindings and a current-ownership view. Existing account flags confer no ownership. No existing bank or transaction record was promoted.
- Funding locks the personal user, checks current transact access and records the original reference before calling the simulator. The same key reads that instruction. A second key for an open equal amount gets 409. Missing acknowledgements stay pending with a finance review. The tick queues submissions left unanswered for five minutes and retries verification of confirmed receipts. It never submits a new payment.
- Simulated checkout checks session, personal owner, intent, currency, transaction, amount, active identity and state. Approval and cancellation serialize. Approval passes a signed in-process event to the shared receiver. The credit path independently checks the receipt and posts a balanced journal. A cancelled checkout cannot be approved.
- Personal withdrawals use a synthetic directory assignment, valid for 24 hours per ownership verification. The issuer, destination snapshot, identity generation, wallet, actor and owner must agree before reservation. A fresh test link can renew expired evidence after identity verification. Revoked or changed evidence stays blocked. Pending payout attempts block another request key to that account. PIN, velocity, return and reconciliation paths remain in place.
- /wallet/activity shows spendable NGN, pending deposits, personal reservation holds and up to 50 personal movements with unresolved items first. Users can resume a ready checkout or inspect the original receipt. Amount entry accepts up to two decimal places. The lab fee is zero. It is not a production price. API coverage lives in ngn-wallet.openapi.json.

### Evidence and restart point

The original repair and lab approvals apply only in their recorded scope. Guard manifest and lab source comparison passed. Network probes, alternate socket, external file and privileged database checks denied access. PostgreSQL reported konek_synthetic, konek_fixture, Unix socket only. Only synthetic identities and generated test secrets were used.

The first database pass caught a test import of JSX under the existing Vitest configuration. Moving the decimal parser into a plain TypeScript module fixed collection. The repeat passed 89 tests across 19 integration files, including six NGN scenarios and changed payout evidence. Unit tests passed 269 across 50 files. TypeScript and lint passed. The mobile renderer checked six real components at 320, 360, 390 and 430 px, including overflow and action size. The HTML and PNG are synthetic snapshots, not browser or device runs. The renderer logged no utility classes for the inline-styled components.

The offline build generated 287 pages and included dynamic /wallet/activity. Three webpack cache snapshot warnings and four invalid localhost revalidation URLs remain open. All 44 compiled production denial checks and the private-cache checks passed. Migration 0076 upgraded the previous 75-migration lab. Fresh installation, repeat application and backup restoration passed. Restored fingerprints matched on 140 rows of comparison output. The 1,687 synthetic journals showed zero currency mismatches, unbalanced groups, negative wallets, cache differences or duplicate settlements. Lab database processes stopped.

Reproduction records on this machine are work/review/verify.py, test.py, work/recovery/canary.py with render-ngn and private-build, and work/review/drill-ngn.py. Recheck the environment first. The initial 914 files became 921 with application changes, then 922 with the API contract. The static notes added concurrently to five documents were captured under work/review/ngn-concurrent. The newest handoff supersedes their test status.

Next cover synthetic deposit reconciliation against settlement statements and late funding returns, including short balances. Then handle currency-specific overseas receiving and expiring, customer-approved FX quotes. Bank proof, fees, settlement, provider approvals, physical mobile and live acceptance remain open. Disable initiation on uncertainty, preserve all evidence, use original references and keep 0076. See release-runbook.md. No remote release.

## 24 December 2026 · Remaining Phase 3D work

Started at d1d14d8. Rechecked 922 files, preserved nine existing UI and handoff edits. Scope covers REC-01, REC-02, REC-03, FX-01, PAY-01 and the remaining WD-01 failure paths. Only synthetic proof is available. Do not issue real account details or send provider instructions.

### 24 December 2026 · Phase 3D · International money and reconciliation

Local application revision e23d52c on review/konek-phase-3. This is a synthetic engineering checkpoint. No launch clearance, vendor permission or customer account issuance. User-facing routes are /wallet/money and /api/money. See money.openapi.json and ngn-wallet.openapi.json. The 28 changed application and test paths are recorded by the application commit. Source and lab matched before execution. The four owner UI files and five concurrent documentation edits remain outside the feature commits.

#### Flows and evidence

- REC-01. New USD, GBP and EUR test details bind to the personal owner, identity generation, sender class, currency and a 30-day expiry. Only the USD fixture allows client, freelance or salary sources. GBP and EUR require self-funding. The simulated flat receiving fee is 4.00 in the account currency. The page rechecks details before copying. Existing records remain in place and are not auto-approved. Account servicing after expiry needs review. New simulated receipts are persisted, independently read for posting and recoverable after interruption. A USD 500 test produced USD 496 after its USD 4 fee. Wrong currency, duplicate receipts and retired account tests run alongside the new fixtures.
- REC-02. Private links carry a random token in the URL fragment. A signed-in test payer can inspect, decline or confirm a separate simulated external checkout with a fresh PIN. Opening a link cannot credit it. The original payee can revoke before checkout. The checkout is locked to payee, currency, amount and a single request. A matching posted journal closes the request. Tested expiry, self-payment denial, revoke, decline and repeated settlement. The link must be handled as private. No real payment acquisition or email was performed.
- REC-03. The existing close now includes journal-backed personal Paystack and request credits. The internal lab adapter accepts independent provider and bank test lines. The tick processes due batches, with missing, extra, duplicate, late and mismatched references routed to the existing finance deadline queue. A match does not close outstanding exceptions. Trusted return fixtures bind provider, original reference, event, owner, currency and net. A full reversal creates one linked adjustment. If funds are insufficient, the original posting stays intact, the return enters finance review and new international instructions are restricted. No negative wallet or inferred debt posting. No live report import, partial fee return or automatic collections.
- FX-01 and PAY-01. A five-minute quote contains source, destination, fee, rate, purpose, route, recipient version and deadline. A fresh PIN and the exact quote ID authorize one reservation. A different body under the same owner key conflicts. Transfer eligibility, identity generation, recovery restrictions, aggregate limits and funds are rechecked. Converted and dispatched amounts remain distinct. Uncertain or mismatched stage evidence preserves the original position. Confirmed FX rejection releases the source. A failed payout after FX releases the converted NGN. An independently recorded late bank return credits NGN once. No second FX trade.
- The UK fixture uses an existing verified GB user, a funded GBP wallet and one of two simulated bank-directory entries. It requires no Konek account for the Nigerian bank recipient. Saved recipients require opt-in. Editing retires the prior version. Family support is the sole simulated purpose. Larger or unsupported instructions are blocked. GBP 500 at the illustrative 1,950 rate yields NGN 975,000 with zero fixture fee. USD and EUR conversion rates, timing, limits and fees are test constants only. UK public onboarding remains closed. Personal NGN withdrawals remain separate from recipient payments.
- Activity cards, owner-only CSV statements, masked receipt copying, support, in-app notices and the original transaction receipt extend the existing wallet. CSV amounts use minor units. Converted holds and settlement stages are displayed separately. Never interpret a status row alone as a new credit. External messages, sponsor-authorized risk checks, live bank lookups, quote execution, remittance funding and evidence of actual receipt are unverified.

#### Verification and recovery

The first 0077 migration attempt found the pre-existing finance deadline in 0061. The failed transaction rolled back. Reused the existing columns. A test initially lacked its ephemeral encryption fixture. Supplied it only inside the synthetic suite. The first 0078 attempt found old recipients with the same bank and last four digits. A non-unique lookup index now preserves every historical record. New saved test recipients are serialized by owner. TypeScript caught a missing optional receipt reference on the request view, which was added before the final build.

Host actions were static inspection, editing, manifest comparison, local Git and packaging. Execution was confined to the existing guard and database guard in konek-lab-01. Verification used work/review/verify.py, work/recovery/canary.py render-global, work/review/test.py, work/recovery/canary.py global-build and work/review/drill-global.py. The guard denied outbound and loopback connections, an unapproved socket and external files. The restricted database role was konek_fixture in konek_synthetic with no TCP listener. The renderer tested the six MoneyCards components at 320, 360, 390 and 430 px for bounds and minimum action size. It does not establish browser, keyboard, assistive technology or physical device acceptance. Outputs are Konek-global.html and Konek-global.png outside the repository.

The isolated checks passed 269 unit tests, 97 database tests, TypeScript and lint. The offline build generated 289 pages with 3 webpack cache warnings and 4 invalid localhost revalidation URLs. All 45 compiled production denial checks and private-cache checks passed. The fresh, repeat and restore drill covered 78 migrations. All 150 restore comparisons matched. Five ledger checks found no discrepancies across 2,018 synthetic journals. The six new components passed 24 mobile layout checks. Physical devices, full browser journeys and live provider acceptance remain open.

The source snapshot includes four pre-existing interface and five documentation changes outside the feature commits. No push, deployment, account creation with an external service or real funds. Keep all new routes closed outside simulation. Preserve prior identifiers and journals, stop new orders first and use the release runbook for forward servicing. The next independent engineering slice is Phase 3E card controls. The next 3D acceptance steps need isolated browser and physical device evidence, approved provider contracts and independent reports.

## 24 December 2026 · Phase 3E card lifecycle

Start at 3aea5ae. Verified 934 source files, guard manifest and private brief hash. Preserve nine prior local edits. Existing issuance, wallet settlement, direct mock detail responses and business role handling require separate controls for each programme. No production approval, issuer component or external shipping service is available. Work is confined to the authorized synthetic lab.


Application checkpoint `7bfaefb` on review/konek-phase-3. The exact 28-file application list is available with `git show --name-only 7bfaefb`. Migration 0079 adds linked profiles, instructions, outcomes, purchases, claims and append-only records. The original card tables and wallet references remain. Managed cards use src/lib/cards and CardDesk/CardViews in both workspaces. Legacy listings exclude managed IDs. Direct reveal is unavailable. No customer API accepts issuer outcomes. See [four route contracts](cards.openapi.json).

The cardholder reviews current fees and controls before confirmation. Business owners choose eligible staff. Test address confirmation and simulated delivery precede activation. Personal and business programmes can stop separately by form and currency. Catalogue suspension blocks new purchases and loading on existing cards. Freeze and loss immediately block locally in simulation. A missing confirmation stays unresolved. The recovery tick looks up the original instruction. Finance staff with refunds.issue can inspect up to 50 oldest outstanding references and the full count. No manual settlement button. Keep fee events separate and review open claims before closure. Late refunds on closed cards return to the original wallet.

Synthetic journey covered by lifecycle.integration.test.ts includes issue, confirm, load, reserve purchase, partial captures, reversal, closure and late refund. Test cases also exercise price mismatch, duplicate instructions, pending detail denial, lost acknowledgements, unknown status, dispute credit, control changes, delayed clearing and access removal. The issuer evidence adapter is internal. Its authenticated flag simulates a verified result. No real authentication challenge or issuer report was exercised.

The isolated checks passed 269 unit tests and 106 database tests, including nine managed-card scenarios. TypeScript and lint passed. The offline build generated 291 pages with 3 webpack cache warnings and 4 invalid localhost revalidation URLs. All 47 compiled production denial checks and private-cache checks passed. Fresh installation, repeat application and restore covered 79 migrations. All 158 comparisons matched. Five ledger checks found no discrepancies across 2,412 synthetic journals. Six component previews passed 24 layout checks at 320, 360, 390 and 430 pixels. Interactive browser and physical device acceptance remain open.

Only guarded personal-db, render-cards, cards-build and drill-cards checks ran against application code. The guard denied external and loopback traffic, foreign sockets and files. Initial layout overflow and a TypeScript field error were corrected before final verification. Previews in outputs/Konek-cards.html and .png use fixture data. Five older documentation edits and four UI edits remain outside the commits and are included in the handoff snapshot.

### 24 December 2026 · Phase 3E · 7bfaefb

| Release | Implemented | Evidence in konek-lab-01 | External or outstanding | Launch |
| --- | --- | --- | --- | --- |
| CARD-01 personal | Reviewed pricing, reservation, controls, load, spend, reversal, refund, claim and close | Synthetic USD and NGN, duplicate and delayed events, unavailable issuer, expiry, suspension | Approved terms and issuer, verified events, hosted reveal and 3DS, reports, notification delivery and devices | No |
| CARD-02 business | Owner assignment to verified staff, company funding, limits, delivery states and replacement | Synthetic company, holder activation, scope and revoked membership | Issuer programme, address and shipping partner, complete business journey and independent close | No |
| Servicing | Masked history, original order checks, local block and finance queue | Recovery, dispute credit, rejected load, frozen clearing and denied finance access | Positive staff UI acceptance, provider comparisons, unresolved-case ownership, failure drill and signatories | No |

Follow the [rollback instructions](release-runbook.md). Next card test is an authorized staff queue and full interactive browser journey, followed by device and contracted issuer evidence. The next independent module is Phase 3F EDU-01. No remote publication, deployment or real transactions.

## 24 December 2026 · Phase 3F education

Starting at 58e897a. Verified 947 source files against konek-lab-01, the isolation manifest and the private brief digest. Preserve all nine pre-existing modifications and the exam PIN journey. No school, sponsor payment route or lender is approved for external use. Start with EDU-01 to EDU-06 and FAM-01 in simulation.


Application checkpoint `4e87076` on review/konek-phase-3. Inspect the 18 application files with `git show --name-only 4e87076`. Migration 0080 adds obligations, sponsor shares, blocks, consent and event history. Migration 0081 adds independent release controls and local referrals. The original exam PIN flow remains. Both migrations are additive. The UI lives in src/app/education and src/components/EducationViews.tsx. Connect links to the module only in simulation. The [API contract](education.openapi.json) covers GET and 15 POST actions on /api/education, including redacted examples.

**Worked journey.** Use the synthetic Northbridge tuition invoice LAB-5000. The student assigns GBP 3,000 and GBP 2,000 to separate verified fixture accounts. Both pledges leave payment at zero. A quote is a separate 15-minute request for the exact NGN amount. Initiation remains unconfirmed. The test delivers the first share through provider receipt and delivery, leaving the other pledge untouched. Only a school report can allocate the first GBP 3,000. The original payer requests a return. Matching school reports establish GBP 1,000 and later GBP 3,000 returned cumulatively. A replay creates no extra credit. There is no wallet pooling, automatic debit or financial posting for these external fixtures.

**Boundaries.** src/vendors/education/directory.ts supplies synthetic UK school and invoice rules. All source addresses end in .invalid and cannot direct a real payment. src/lib/education/service.ts serializes invoice allocation, enforces scope and saves only the invitation token hash. The seven-day link uses a fragment and a limited public POST preview. Withdrawal removes access to the invitation. Payers keep their own initiated payment and refund history. Daily reminders appear inside Requests through the existing tick. src/lib/education/evidence.ts accepts only internal fixture reports. There is no public status setter, uploaded proof settlement or outbound partner call. Admin releases can stop new requests. Finance can review up to 50 outstanding request references. See the [runbook](release-runbook.md).

**Execution.** Ran reviewed personal-db, render-edu, characterize, edu-build and drill-edu helpers only inside the approved lab for application execution. The guard denied external and loopback network, unrelated sockets and outside files. The fixture role used only the local synthetic database. Fixed an optional invitation response type and unused import before final verification. The read-only edu-audit runner initially produced no results. Running the same SQL from a lab file passed eight checks covering allocation, single-payer splits, exact requests, school evidence, original returns, invitation hash format, consent and referral closure. The preview files outputs/Konek-education.html and .png show six individual components with sample data. They do not exercise full interactive screens.

The isolated checks passed 271 unit tests and 113 database tests, including seven education scenarios. TypeScript and lint passed. The offline build generated 293 pages with 3 webpack cache warnings and 4 invalid localhost revalidation URLs. All 48 compiled production denial checks and private-cache checks passed. Fresh installation, repeat application and restore covered 81 migrations. All 164 comparisons matched. Five ledger checks found no discrepancies across 2,826 synthetic journals. Six component previews passed 24 layout checks at 320, 360, 390 and 430 pixels. Interactive browser and physical device acceptance remain open.

### Phase 3F education · 24 December 2026 · 4e87076

| Release | Implemented | Synthetic evidence | Outstanding | Approved for launch |
| --- | --- | --- | --- | --- |
| EDU-01 directory and tools | Five purposes, two UK fixtures, source dates, expiry and budgets | Expired and unknown instructions rejected, calculator bounds and zero interest | Reviewed destinations, official links, legal sign-off and device tests | No |
| EDU-02 and FAM-01 | Limited invitation, pledge, decline, block, revoke, daily in-app reminders and cancellation | Two payers, expiry, retries, concurrency, block and reminder deduplication | Interactive account and link tests, notification delivery, approved family uses beyond school invoices | No |
| EDU-03 and EDU-04 | Exact NGN quotes, external checkout simulation, separate provider and school evidence | One-payer restrictions, original request scope, conflicting and duplicate events, school allocation | Institution and payment contracts, authenticated partner reports and independent close | No |
| EDU-05 | Payer-only review and cumulative partial or full returns with FX differences | Wrong payer, duplicate and excess return checks | School approval workflow, real return evidence and complaint owner | No |
| EDU-06 | Calculator, revocable consent, independently disabled simulated referral | Refuses missing consent and approvals, withdrawal closes local referral | Named lender, consent text and legal, privacy and partner review | No |

The handoff preserves the prior five documentation and four interface edits outside these commits. No push, deployment, real school checkout, lender contact, customer data or real funds. Remaining education checks begin with interactive student and two-sponsor accounts, browser refresh, revocation and device accessibility, followed by authorized reports. Phase 3G starts at BIZ-01 independently.

## 24 December 2026 · Phase 3G business

Start at e269d49. Confirmed 959 matching files, guard manifest and private brief hash. Preserve nine local changes. Reuse verified workspaces, vendor IDs, staff roles and balanced journals. No live collection, agent, API or payroll mandate. Exercise only synthetic providers in konek-lab-01.

Phase 3G application checkpoint 83c4775. The lab passed 273 unit tests, 117 integration tests, TypeScript and lint. Fixed duplicate receipt type mismatch. The twenty-row exercise left one unknown reserved, retried one rejection once and posted no duplicate successes. All six preview components passed 24 width checks. Invoice return approval is shared with ADM-03 below. New batch approval and servicing remain simulation only.

## 24 December 2026 · Phase 3H operations

Building on the existing second-factor session, role grants, finance dashboard and transaction refund controls. Scope includes invoice returns, case ownership and deadlines, filtered reporting and append-only staff access evidence. No external communications or live switches.


Business commit 83c4775 and operations commit 7ad9537. Use `git show --name-only` on each revision for exact files. Migration 0082 adds commerce policy, invoices, receipts, immutable run versions, row instructions, attempts, consent and history. Migration 0083 adds cases, staff audit history and receipt returns. Migration 0084 binds fee corrections to original settled payroll attempts. No historical migrations were edited. Application routes are /business/commerce, /pay-invoice and /admin/operations. See the [API contract](business.openapi.json). Education POST also accepts agentAllow and agentRevoke with company and obligation ID after signed-in student validation.

**Business.** Existing verified workspaces retain legacy distribution roles. The new preparer, approver and finance_viewer roles are offered through team settings. The owner sets an NGN ceiling with a PIN. Preparer and owner can create a file. Approval locks current membership, the file version and vendor details. A change requires a new submission. No self-release, including a one-person company. The synthetic batch fee is NGN 50 per row. The CSV header is row_id,beneficiary_id,currency,amount,reference. Amounts are decimal naira, simple unquoted fields only, maximum 200 rows and 100 KB. Document references are recorded, no document binary is accepted. Only the lab worker consumes committed attempts. WAIT- references stay unknown and FAIL- references simulate rejection. The NGN and USD journals use separate clearing accounts. No payroll is routed to bulk VTU.

**Acceptance journey.** Simulated guest checkout on a USD 100 invoice posts USD 30 once under concurrent replay and USD 70 on completion. The API replay response type was corrected after the first run. A separate overpayment creates review without a credit. The payroll exercise posts 18 successes, one rejection and one unknown. Only the rejection can reserve a new attempt. Late success on the outstanding original causes no further wallet debit. A second test checks changed beneficiary details and revoked approval. The agent and sandbox invoice API switches return to off after their tests.

**Staff.** Operations uses the existing checked staff session and database permissions. Distinct support, finance, risk, provider and control records include priority, deadlines, evidence codes and before/after history. Finance reports separate currencies and expose missing external data. Staff proposals require settled receipt, evidence, amount and original destination. A second authorised person reviews the request. The synthetic return debits the company and offsets invoice clearing. It does not prove receipt by a real customer. The public business page now lists availability restrictions. Existing support, provider, transaction and fraud views gained permission and audit checks. Support reissues a safe in-app notice only to the original user with a one-hour duplicate guard. Urgent case escalation shortens review time. Risk staff can see open flags and upcoming identity expiry. A separate two-person correction can return only the recorded fee for a settled payroll attempt to its original company.

**Verification.** Reviewed lab helpers personal-db, characterize, render-biz, biz-build, drill-biz and read-only biz-audit ran behind the approved isolation guard. Network, loopback, foreign socket and outside-file denials were checked. The preview uses six React component fixtures, with no interactive form coverage. The final build includes the sandbox API, changed-beneficiary, in-app receipt and payroll correction tests.

The isolated checks passed 273 unit tests and 122 database tests, including six business and three operations scenarios. TypeScript and lint passed. The offline build generated 300 pages with 3 webpack cache warnings and 4 invalid localhost revalidation URLs. All 52 compiled production denial checks and private-cache checks passed. Fresh installation, repeat application and restore covered 84 migrations. All 176 comparisons matched. Five ledger checks found no discrepancies across 3,930 synthetic journals. Six component previews passed 24 layout checks at 320, 360, 390 and 430 pixels. Interactive browser and physical device acceptance remain open.

Ten read-only comparisons checked receipt totals, uncredited overpayments, cumulative returns, independent approvals, no self-release, posting status, retry history, hold balances, reservation journals and closed external controls. No discrepancies. Five earlier documentation edits and four interface edits remain outside feature commits and are included in the archive. No real data, funds, publication or partner access.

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

**Restart.** Begin with the outstanding internal work in START-HERE.md. Reconcile open exceptions before any programme review. The [release runbook](release-runbook.md) covers local rollback. Preserve the master brief and independent Phase 0 gate.

## 24 December 2026 · 3G and 3H follow-up and Phase 4

Resuming ae879ed. Matched 981 files, guard manifest and the private brief SHA-256. Existing nine working-tree changes remain separate. The approved lab is still the only execution environment. Remaining internal work includes bound review evidence, reminder delivery, risk decisions and programme changes. Real providers, browser sessions outside the lab and launch remain closed.

### Verified application checkpoint `e355b16` · Phase 4 in progress

**3G.** Bound the CSV, supporting memo, evidence reference, calculated fees, policy version and recipient details to the reviewed batch. Release and retry require independent review within 15 minutes. A repriced batch fails before reservation. Legacy batches lacking this evidence require manual reconciliation. Never recreate an uncertain row. Signed-in guests can opt into Konek inbox reminders. Unsubscribe, cancellation, link rotation, dispute and payment stop delivery. Original receipt lookup precedes new-payment gating.

**3H.** Added company holds with review deadlines and independent release. Overdue holds remain effective. Only internal invoice and payroll policies can be proposed, then independently approved against a version. Staff can request routing review without switching instructions. Reports show freshness, contract state and liquidity. Unmatched cost evidence leaves contribution unknown. These are synthetic data interfaces. Supporting text is limited to 12–2,000 characters. Binary uploads, provider communications and provider ingestion are outside this checkpoint.

**Changed application files** — `db/migrations/0085_acceptance.sql`, `src/app/admin/operations/Console.tsx`, `src/app/api/pay-invoice/route.ts`, `src/app/business/commerce/Desk.tsx`, `src/app/pay-invoice/page.tsx`, `src/components/Assurance.tsx`, `src/lib/admin/governance.integration.test.ts`, `src/lib/admin/governance.ts`, `src/lib/admin/operations.ts`, `src/lib/commerce/access.ts`, `src/lib/commerce/business.integration.test.ts`, `src/lib/commerce/policy.ts`, `src/lib/commerce/reminders.integration.test.ts`, `src/lib/commerce/rules.ts`, `src/lib/commerce/service.ts`, `src/lib/money/money.integration.test.ts`, `src/lib/payout/restart.integration.test.ts`.

**Execution boundary.** Only the previously cleared konek-lab-01 received application code. Verified guard manifest and file hashes, synthetic role, local socket and denied network and outside-file probes. Preserved the nine concurrent edits. No external provider, publication, production access or real funds. Only the money integration test changed after the compiled route checks. The test runner first exposed two untyped callbacks and one unused import. Corrected both issues and reran the checks.

**Reviewed external runners** — from the parent workspace, Python with `-I -S` ran `work/review/verify.py`, `work/review/test.py`, `work/review/accept/audit.py`, `work/review/drill-accept.py` and `work/recovery/canary.py` with `render-regression` and `biz-build` separately. These wrappers depend on the approved environment and are deliberately excluded from the handoff.

All 273 unit tests and 127 PostgreSQL tests passed. TypeScript and lint passed. The offline build generated 300 pages with 3 cache warnings and 4 invalid localhost revalidation errors. Private cache rules and 52 compiled handler denials passed. The lab upgraded through migration 0085, installed all 85 on an empty database and reapplied them without changes. A separate restore matched 184 comparisons. Five ledger checks found no differences or violations across 4,874 synthetic journals. All 13 business and governance audit queries returned zero exceptions. Seven sets of component previews passed 168 checks across 320, 360, 390 and 430 pixels. Browser and physical device acceptance remain open.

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

**Resume** with T03 and the two-role browser exercises in START-HERE.md. Use the release runbook for rollback. Pilot metrics, service contracts, personal-data handling and independent approvals remain outstanding. No product is approved.

## 24 December 2026 · Phase 4 build and recovery · `aa4f86f`

Started at d1aa0be with 988 matching files and the approved guard manifest. Rechecked the private brief hash. The updated snapshot contains 990 files. Preserved all nine pre-existing local edits separately. The guard denied outbound TCP, external sockets and outside-file probes. Synthetic PostgreSQL only. No publication, real credentials, partner access or real funds.

**Application changes** — `next.config.mjs`, `scripts/thread-cache.cjs`, `src/app/business/commerce/Desk.tsx`, `src/app/pay-invoice/page.tsx`, `src/components/Assurance.tsx`, `src/components/CommerceViews.tsx`, `src/lib/admin/operations.integration.test.ts`, `src/lib/business/scopedFetch.test.ts`, `src/lib/business/scopedFetch.ts`, `src/lib/commerce/service.ts`.

The guest invoice now checks the same programme restrictions as payment. A paused checkout retains the original receipt and opt-out. A refund shows the returned amount and net paid. Stale responses from a different invoice fragment cannot replace the current payment result. Pending business exports require the same workspace element, account and company after the access check. The browser-facing tests use simulated document and request objects.

**Execution record.** Reviewed Python runners with -I -S under work/review included verify.py, test.py, accept/audit.py and drill-accept.py. The guarded work/recovery/canary.py runner exercised build-phase4, regress-phase4 and phase4-worker-test. The latter verified four worker configurations. Database tests and restore preceded the final UI-only export and display edits. Repeated unit tests, types, lint, previews and compiled handlers after those edits. No browser runtime was installed inside the approved lab. Browser, device, screen reader and partner checks remain open.

All 278 unit tests and 128 PostgreSQL tests passed. TypeScript and lint passed. The offline build generated 300 pages with 0 cache warnings and 0 invalid localhost revalidation errors. Private cache rules and 52 compiled handler denials passed. The lab upgraded through migration 0085, installed all 85 on an empty database and reapplied them without changes. A separate restore matched 184 comparisons. Five ledger checks found no differences or violations across 5,066 synthetic journals. All 13 business and governance audit queries returned zero exceptions. Eight sets of component previews passed 192 checks across 320, 360, 390 and 430 pixels. Browser and physical device acceptance remain open. All 369 comparable route paths and rendering modes matched the previous build. Verified generated robots exclusions, favicon and 20 public sitemap entries offline.

| Scope | Evidence | Remaining |
|---|---|---|
| T01 and T02 | Duplicate GBP transfer signals, delayed rejection and separate payout recovery process passed again | Independently signed provider callbacks and abrupt crash at the provider boundary |
| T03 | Disabled provider and revoked programme both hid checkout, denied a fresh payment and new reminder, preserved receipt replay, business history, support case and opt-out. Reopening and a separately approved refund were verified | Extend to other legacy clients and actual offline sessions |
| T04 | Signed-in CSV owner and wrong-company checks passed. Five client tests verify the workspace header and discard pending exports on user, workspace, remount or sign-out changes | Separate browser profiles, real downloads, revocation mid-session and screen readers |
| T05 | Partial refund, chargeback, delayed clearing, failed eSIM and return evidence suites passed | Independent settlement evidence and contracted provider exercises |

Only execute in the approved isolated lab after reviewing the guard and source hashes. Use the guarded build-phase4 runner in place of build-real for threaded builds. It sets KONEK_BUILD_THREADS=1 and runs `node --require ./scripts/thread-cache.cjs node_modules/next/dist/bin/next build` inside the existing isolation boundary. The preload removes only the two literal undefined IPC values together on worker threads. It preserves configured pairs and partial settings. Webpack uses memory for this restricted build because filesystem snapshots cannot traverse host directories. Runtime response caching, CSP and the production programme gate remain intact. Ordinary builds outside this lab were not exercised.

If the build regresses, preserve the failing logs and stop promotion. Compare with d1aa0be in a separate isolated copy. Do not remove sandbox restrictions, enable live routes or restore the older export behaviour on a shared system. Pause new orders, keep support and receipts available and retain migration 0085. Reconcile open items before any rollback decision.

**Resume** with the live-session test plan in the release runbook using synthetic identities only. The previous release decision table remains in force. All releases stay closed.

## 24 December 2026 · Phase 4 isolated Chrome · `c4b8b2b`

The owner approved the offline companion after a blank DOM probe. Rechecked the private brief hash and all 990 source hashes against the original guarded lab. The installed Chrome application passed deep Google signature verification. Strict verification rejected extra Finder or resource-fork metadata. Chrome uses a new temporary profile, mock keychain, a private debugging pipe and a separate macOS sandbox. Chrome’s nested sandbox is disabled in this approved fixture only because macOS denied nested initialization. Do not reuse this configuration for browsing sites. Network probes rejected IPv4, IPv6, localhost and an outside socket. File probes rejected the original guard, database files and external document. The browser receives selected UI modules, local React, compiled CSS, local fonts and synthetic responses. It has no production or database connection.

**Fix.** The first long merchant name and reference expanded the invoice to 674 CSS pixels at 320 pixels. Updated `src/app/pay-invoice/page.tsx` to constrain the grid and wrap notices. Updated `src/components/CommerceViews.tsx` to let the summary shrink and wrap long text. No business rules or balances changed.

Chrome 159 passed 16 invoice layouts at 320, 360, 390 and 430 CSS pixels, keyboard and touch activation, 200% pinch zoom, retry, reload and separate browser storage checks. Chrome saved one authorized fixture CSV with exact expected bytes. Three invalid attempts created no file. The guarded build generated 300 pages and preserved all 369 compared route paths and rendering modes. All 278 unit tests, TypeScript, lint, 192 component checks, 13 private-cache paths and 52 production handler denials passed. The previous 128 PostgreSQL checks and restore are prior evidence. No database code changed or ran in Chrome.

| Journey | Browser evidence | Outstanding |
|---|---|---|
| T01 retry | Dropped confirmation, same request key and amount on keyboard retry. Refreshing the partially paid invoice sent only a view request | Real checkout interruption and partner callbacks |
| T03 closed | Late view and payment results ignored after fragment change. Paused, expired and returned states remove the payment form | Live session revocation and all legacy clients |
| T04 scope | Two Chrome contexts showed distinct invoices and isolated local and session storage. Actual export helper dropped switched company, different user and revoked permission responses. Authorized CSV matched expected data | Authenticated staff sessions, real role transitions, founder statement and complete payroll exports through middleware |
| T05 returns | Refunded amount and net paid visible. Prior ledger and card tests remain separate | Independent supplier and settlement evidence |
| Accessibility | Accessibility tree exposed labeled amount, submit button and status. Tab and Enter exercised reminder opt-in, opt-out and retry. Touch emulation activated a reminder. Verified 2x visual viewport scale, 44px controls and no horizontal scroll | Screen reader announcements, desktop 200% text reflow, physical iOS and Android |

**Failures and recovery.** A missing Enter character in the test driver prevented initial activation. Chrome cancelled the first file save until its temporary staging and quarantine handling were available. A concurrent build failed when the minifier attempted to signal a worker. The standalone retry succeeded without changing the original lab guard, cache warnings or invalid revalidation URLs. The preview generator emitted a Tailwind no-utility diagnostic for inline-only fixtures. Chrome reported host service denials and a debugging pipe shutdown diagnostic. The build log was checked separately.

Use only the reviewed parent workspace runners, after verifying clearance and hashes. The restricted browser is an offline component harness. It does not start a web server or authenticate a real session. Never expose its debug pipe or attach a normal browser profile.

1. Check `work/review/verify.py` with isolated Python. Confirm the reviewed browser policy, Chrome signature, temporary directories and denied access probes before any new run.
2. The lab canary ran `regress-phase4`, then `build-phase4` separately and `browser-pack` against the final build. Keep the pack offline. Review `work/review/browser/run.py`, `browser.sb` and `start.js` before running `work/review/browser/retry.sh`. The guard permits temporary Chrome staging filenames and quarantine checks. Stop on unexpected access. Never disable the outer sandbox.
3. Verify the completed download and exact bytes, all 16 layout assertions and both browser contexts in the local check log. The screenshot gallery comes from `work/review/browser/publish.py`. Runners, temporary profiles and raw logs stay outside the source ZIP. Do not reuse any temporary profile.
4. For a regression compare the two UI files with a824e28 in a separate isolated copy. Preserve scope checks, settlement records and existing holds. No migration or data rollback is required. Keep all releases closed.

**Next** — test two authenticated staff sessions through the full app in a separately cleared setup that enforces the same network and data restrictions. Revoke a grant during approval and use a screen reader to check status changes. The current harness uses fixture responses and cannot certify those paths. All existing release decisions remain closed.
