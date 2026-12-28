# Business and Admin verification through migration 0118

28 December 2026 · Local branch `codex/business-milestones` · Parent `150e6ec`

## What changed

The [case register](26-review-cases.csv) now has 32 isolated passes and 20 partial results across 52 examples. Cases 11, 14, 16 and 38 passed this round. Both previously excluded examples now have Business-side coverage. The 310 [design entries](26-handoff-coverage.csv) are a separate count. There are 66 related captures, 24 Admin shell and route checks, 11 shell checks, 195 needing individual review, ten destinations outside Business and Admin and four review aids.

### Priority 3

An authorised Admin can version a fixed naira commission for an active agent in test mode. Order time determines the applicable rate. Twelve qualifying orders earned ₦420. Earlier orders retained ₦30 and suspending the agent preserved accrued earnings. Percentage pricing remains available. No payout was sent. Opening the Business picker clears search. A destination preview shows the organisation, role and consequences of switching before access is checked again.

### Priority 4

The acquisition report groups signups by recorded channel with a minimum of ten. Only documented sources should populate the new attribution table. There is no automated source import. The masked staff suspension view exposes the reason and change of access to authorised reviewers without including raw event details. The employee search now links to account access.

### Two previously excluded cases

38 passed for the generated buyer copy. The standalone document uses selected fields and a restricted preview. Both pages of the 40-row A4 export were visually inspected. The second repeats headings and groups ₦600,000 due with instructions. A public share URL was outside this test.

48 has a Business exit to existing Personal eSIM history. The existing expired purchase path can find a country catalogue but exact plan selection is unresolved. No Personal screen, customer route or live payment adapter changed.

## Verification

- The approved offline lab passed TypeScript, lint, 341 unit tests in 68 files, 222 database tests in 39 files, a populated upgrade from 0090 through 0118, the 320-page build and compiled safeguards. The earlier database and the deployed application were untouched.
- Compiled checks covered 51 financial route denials, four simulation restrictions and disabled Books, registration and invoice review entry points. Built-in simulations only.
- Chrome used synthetic responses with database and external network access denied. Rates, retention, workspace choice, switch confirmation and buyer copy were checked at 320, 390, 820 and 1440 pixels. Search was exercised at 1440. Cancellation retained the original selection. These checks are separate from database integration tests.
- The gallery at `outputs/Raviion-V10.3-Business-Admin-118/index.html` includes earlier evidence and eleven new images. The verified archive contains 125 images, a two-page PDF and the index across 73 sections.
- All 1,090 source and migration files matched the tested checkout. SHA-256 of the sorted relative path and file digest manifest is `f34e3d82f8bc7485da1dc208160cb7181569fd545a702974788c84f6682a6f69`.

## Remaining Priority 3, Priority 4 and acceptance work

Keep independent approval mandatory in case 7. Use synthetic provider responses for unresolved financial flows. Full signed-in browser journeys against an isolated database, physical device testing and release clearance remain open. No push or deployment was performed.

**7 · Review payroll** — Payment profiles and approval conditions are enforced on the server. The independent approver remains mandatory. The prototype’s direct Super Admin exception conflicts with the existing maker restriction and is not enabled.

**10 · Review identification** — Case tests enforce distinct active reviewers. The single-document passport correction and notification example is pending.

**12 · Investigate transaction** — Pending transfers reject another start. The original row requires a confirmed outcome and evidence. Live provider enquiries are unavailable.

**13 · Support inbox** — The restricted support fixture requested only the open support queue. Report counts and FAQ change review pending.

**17 · Publish a fee** — Current governance tests reject stale fee approval and preserve versioned decisions. Future-date overlap, previous quote and rollback as a new version are not covered together.

**18 · Match a deposit** — Existing wallet tests accept late matching funding once and reject downgrade. The exact DEP-42 Admin posting and simultaneous reconciliation closure are outstanding.

**20 · Referral reward** — ₦500 rehearsal bound to the original inviter, buyer, credited reward, qualifying purchase and confirmed full return. Retried submissions produced one reference across both test histories. No wallet posting. Existing cumulative rewards without exact evidence stay unresolved.

**21 · Provider status** — The vendor dashboard regression covers route state and metrics. Pending payment tests deny uncertain retries. No live provider was queried.

**24 · Publish content** — Revision 13 was restored as 15 without replacing revision 14. The test used a private synthetic page and the UI uses the existing About editor. The marketing homepage is outside the requested UI scope.

**27 · Issue expense card** — Synthetic card lifecycle checks cover held funds, suspension and company isolation. No live issuer decision.

**28 · Security recovery** — Staff enrolment tests require independent approval bound to a single browser. Full recovery and revocation of every active session pending.

**29 · Workspace search** — Employee search for Access returned My account access and no Admin link. Direct role API checks denied missing sessions and unrelated grants. A signed-in employee following the staff page URL in the same browser remains unverified.

**30 · Currency account** — Currency views rendered and expired or changed quotes are covered in separate commerce checks. USD account issuance plus the expired-transfer sequence remains open.

**31 · Card history** — Masked card and protected-details views rendered. Issuer controls, freezing and history have separate tests. End-to-end replacement with disputes attached is open.

**40 · Add employee** — E121 with ₦145,000 effective pay was excluded until beneficiary approval. The submitted valid roster was stored encrypted, with source row and effective pay retained separately. Original rejected uploads are not stored server-side.

**42 · Business approval** — Versioned payment conditions and the fee-inclusive debit are checked independently. Removing and restoring approval permissions required a fresh signature. The exact ₦45,100 vendor fixture and provider workflow remain separate.

**45 · Edit registration service** — Service version change kept the existing form requirements and ₦275 quote. A subsequent application used the revised requirements and ₦490. The specific ownership field rule still needs a dedicated check.

**48 · Personal services** — Business offers a Personal eSIM handoff that clears the tab selection. Existing history excludes Business purchases. Exact original-plan renewal for an expired purchase remains unverified and Personal UI is unchanged.

**49 · Split expense** — Browser and service rejected a ₦50,000 expense split into ₦30,000 and ₦15,000 until allocation reached ₦50,000. Duplicate and excess rows were rejected. Persistent incomplete drafts are still outstanding.

**50 · Switch business** — The Abuja employee confirmation cleared search and cancellation preserved the original workspace. A fresh permission check precedes navigation. Switching with saved draft, unconfirmed payment and revealed card together remains unverified.
