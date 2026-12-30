# Raviion Business master prompt • 30 December 2026

## Release boundary

GitHub main and the existing konekapp domain received 3a039a18c19ef53097ec370b3e1c5bbd151ee0a8. This delivers dashboard collections, invoice links and statement shortcuts. The follow-up work below is local. It requires its own release check. No shared migration or credential change was needed.

The active deployment at verification was dpl_5kTiPPhQpoadibo9oTNsCTNsmbY3. The previous target was dpl_6SsnkfRPUQWbwJZRzS4oe2gp7WLy at 900bbba. Before any rollback, check current traffic and provider restrictions again. Confirm the domain target and repeat all nine probes after switching.

Sign-in pages for Personal, Business and Admin returned 200. Anonymous Personal and Agent demo requests and the Business payment-test request returned 401. Personal funding, Business funding and purchase requests returned 503 programme_unavailable. These checks confirm blocked paths, not hosted completion of authenticated transactions. Live providers and scheduled jobs remain disabled. No account was converted and the approved legacy shared access remains in place.

## Local work and next checks

Each row records a change and an open acceptance task. The letters follow Raviion-Business-Master-Prompt.txt. Source paths below are relative to src. Scenario numbers refer to the master walkthroughs.

| Area | Change in this pass | Next verification |
|---|---|---|
| A • Identity | lib/auth/recovery.ts, emailOtp.ts and app/api/auth/recover bind ordinary and assisted recovery codes to the portal. Business signup and recovery explain paused email delivery. | 01–02. Exercise new accounts and a legacy dual-access fixture in separate browser sessions. Check wrong portal, expired session and lost key. No live email test. |
| B • Workspace | components/WorkspaceSwitcher.tsx filters long invitation and business lists. lib/business/workspaceClient.ts recognises support and rewards on session expiry. | Switch between two tenants during a request and revoke an invitation. Confirm stale responses and actions are blocked. |
| C • Money | app/business/reports/ReportsClient.tsx and lib/business/statementReview.ts total minor units, check each running balance and block inconsistent output. | 07. Match a downloaded statement to recorded entries. Repeat withdrawal concurrency, card declines and exception review in the mock environment. |
| D • Customers | lib/books/directoryReview.ts and app/business/books/Books.tsx display unpaid and overdue amounts separately by currency and flag disputes. | Verify a merged customer, credits and a supplier with the same display name. |
| E • Sales | The Sales register displays outstanding invoice amounts and due dates. Other document kinds retain existing totals. | Trace quotation, order, partial fulfilment and return through the register. |
| F • Collections | Record payment now uses only eligible invoices in the visible filtered selection, including branch and currency restrictions. | Check a restricted branch, buyer link, partial payment, dispute, credit, replacement and attachment permissions. |
| G • Stock | Inventory search includes barcode, category and alternate names. Low stock accounts for reservations and excludes archived items and services. | 06. Receive and return stock, compare cost and available quantity with the ledger. |
| H • Books | app/business/Finance.tsx filters journal rows and CSV by account, text and inclusive dates. Trial balance and checks stay all-period. Export waits for adjustments. | 11–12. Verify the two-currency journal fixture and exception import/export. An internal balance check cannot establish external bank reconciliation. |
| I • People | app/business/books/PeoplePayments.tsx splits reserved, unallocated and excess commission in CSV and explains each line. Payroll approval and payout rules unchanged. | 08–10. Test partial reversal, independent payroll approval, retry and benefits at a month boundary. |
| J • CAC | app/business/registration/Centre.tsx provides unread, open complaint and awaiting payment filters with counts for applicant and Admin. Search includes service name. | Compare both queues after an officer response. Verify published price snapshots and correction requests with synthetic documents. No intake or fee override. |
| K • Billing | app/business/billing/BillingClient.tsx includes fee status in history search. | 09, 13. Exercise referral claims, campaign limits, plan expiry and API key revocation. |
| L • Support and reporting | app/business/support/page.tsx adds request search, initial load feedback and retry. Statements have UTC presets and expandable history. | 13–14. Run a signed-in Business ticket and Admin reply, test Personal denial, then record desktop/mobile navigation, keyboard, failure and expiry evidence. |

## Evidence limits

The offline browser exercised the actual statement component with synthetic responses and no network or database. Full authenticated page captures and signed-in hosted role checks are outstanding. Existing captures in the collections folder belong to the earlier dashboard build. Never use customer credentials or real funds to fill a test gap.

## Scenario evidence

11 • The NGN and USD test in lib/books/journal.test.ts creates separate owner contributions of 100,000, delivered invoices of 30,000, collections of 20,000 and operating payments of 5,000. Each ledger returned cash 115,000, receivables 10,000, profit 25,000, liabilities zero and equity 125,000. Debits equalled credits and every reference belonged to the selected currency. Offline Chrome displayed the NGN ledger, isolated three cash entries and restored ten journal lines on reset.

14 • The statement component showed six synthetic movements, 22,300 in, 3,510 out and 18,790 net increase. The opening 125,000 reached 143,790. Expanding history revealed the oldest entry. Changing period cleared the preview. Corrected overlapping date shortcuts and verified one pressed button. Both component checks passed the page width check at 320, 390 and 1080. Browser shutdown emitted a DevTools pipe diagnostic after the ledger assertions passed. This is partial component coverage.

## Release update • c78d075 • 30 December 2026

This supersedes the release boundary above. Pushed c78d0752b0cd6254d21963d69c36ab1d120f1705 to GitHub main after checking the prior SHA, the existing project link, automatic build suppression, protection and the rollback target. The archive excluded local files and scheduled jobs. The release guard checked the saved backup checksum and expected database identity. No shared migration was necessary. Vercel reported READY without schedules, then konekapp.vercel.app was verified on dpl_B8G23E5VsVWDsNB3eqxqXCE4Dh5v. Rollback is dpl_5kTiPPhQpoadibo9oTNsCTNsmbY3 at 3a039a1. All nine public probes listed above passed. No live payment provider or email delivery was enabled.

The focused pre-push Vitest run used a fresh synthetic PostgreSQL socket, mocked Next request cookies and headers, and the real login, membership and support handlers. The first run lacked a test helper import for generating a synthetic authenticator code. After correcting the harness all nine cases passed. Eight overlap the baseline integration suite. The new case signed in distinct Personal and Business accounts and an MFA-protected staff member. It verified the Business owner workspace and ticket, Personal isolation and staff access. No real account, stored user factor or browser session was reused. This does not establish signed-in production access.

## Scenario review after the release

- 01 and 13. Added src/lib/auth/release.integration.test.ts. Staff can filter ticket origin in Unified Admin. The server applies the filter before pagination. The thread label comes from the stored origin. A shared account opening a Business ticket through Personal must get 404 for read and reply. Revoking Personal access must invalidate that portal's access while Business remains available. The Admin reply must be visible in Business.
- 02. The workspace integration suite exercises concurrent acceptance, role changes and session revocation. Added an authenticated CSV check for an owner who also has viewer access at another company. Cross-company file access and stale edits across two live browsers remain separate review items.
- 03. Reviewed registration.integration.test.ts and registrationRoutes.integration.test.ts. Existing tests exercise private evidence, officer changes, payment state, quote preservation on a pricing change and an exactly-once refund under contention. The next browser exercise is to save and resume the applicant draft across a pricing update and compare the original quote, correction and officer decision.
- 04–05. Verify typed invoice, second item, template, attachment, buyer print and reminder in one synthetic browser session. Keep external mail disabled.
- 14. Offline Chrome displayed the new Admin Support console using synthetic responses at 1080, 390 and 320. Verified page width, selected Business, opened a thread and switched to Personal. The previous thread cleared. Captures are in outputs/admin-queue. The support changes are local follow-up work after c78d075.

## 30 December 2026 • ba18ec5 release and scenarios 03–05

GitHub main and konekapp.vercel.app now serve ba18ec5a7f717dd71c663bc1a5ece9f74006e8f8, deployment dpl_75HAXfTkrs1LkUzx3Mzgr4kjjZoN. Rollback is c78d075 at dpl_B8G23E5VsVWDsNB3eqxqXCE4Dh5v. The archive contains the support queue changes. No database or build configuration changes in this revision. Checked the prior backup checksum, account store identity guard, linked project, ignored automatic builds, existing protection and disabled providers. No scheduled jobs.

Initial public TCP timeouts triggered rollback. The old release exhibited the same timeout. All nine public hostname checks passed over the project edge with normal TLS, then the requested build was reassigned. Finally all nine passed again through ordinary DNS and the Vercel alias matched before and after the checks. All three sign-in pages returned 200. Protected demo and payment-test routes returned 401. Wallet funding, Business funding and purchases returned 503 programme_unavailable. No signed-in production account or real payment used.

The next work is local. In the isolated lab, studio-int applied 134 migrations on a synthetic socket and repeated them without changes. 262 integration tests across 47 files including the lab-only page smoke case, 375 unit tests across 82 files, new-types (TypeScript and ESLint) and normal-build (optimised Next.js) passed. No failed or skipped cases reported. Vitest warned about its future native config loader. Offline Chrome checked seven component views at 320, 390 and 1080 pixels. Captures in outputs/business-journeys. The browser logged a shutdown pipe diagnostic after the assertions passed. Component responses and file selections were synthetic. No external delivery, filing, refund or checkout took place.

### Scenario 03 • verification

src/lib/registration/model.ts and src/app/business/registration/Application.tsx reuse submission validation on review, show missing evidence, require a replacement for rejected uploads and retain draft editing. The latest version of each customer slot determines readiness. Staff evidence cannot fulfil a customer requirement. Tests cover conditional fields and corrected evidence. Offline Chrome disabled submission for missing proof and enabled confirmation after a replacement. The officer saw one decision form for two versions and the rejected decision targeted the current version. The server tests covered original pricing after an Admin change, retained evidence and restricted officer access. A hosted two-session applicant and officer review is still outstanding.

### Scenarios 04–05 • invoice lifecycle

- Compose.tsx and invoiceReview.ts support line amounts and accessible reordering. Adding, moving and removing lines marks the draft dirty. The synthetic draft payload contained a typed customer and two services after reordering.
- QuoteFiles.tsx makes sharing an explicit per-selection choice. Switching from shared text to a PDF cleared sharing. Binary files stay private. The draft displays the eight-upload history rule.
- Collections.tsx and review-invoice/ResponseForm.tsx show actual UTC reminder dates. The merchant sees missing consent, expiry and delivery states. Synthetic browser checks toggled buyer consent. Server tests covered opt-in, dispatch eligibility and missed reminders.
- Refunds.tsx resets the confirmation when the receipt or available amount changes. The buyer sees net payment and refund treatment. An invoice of 85,000 with 35,000 received and 5,000 returned showed 30,000 net paid, 5,000 credited and 50,000 outstanding. Print media checks isolated the refund and receipt separately. Server tests covered competing refunds, private attachment visibility, expired links, receipt-only access and revocation.
- Evidence remains split between the isolated browser and PostgreSQL integration tests. Next run a connected synthetic session from draft through issuance, download and buyer review, plus concurrent CAC application correction and pricing changes. Keep real money, external delivery and live filing off. Continue scenario 06 procurement and fulfilment after those checks.
