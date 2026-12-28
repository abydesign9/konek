# Architecture

Next.js 14 App Router and React 18 use TypeScript, Tailwind, npm, pg and ordered SQL migrations. A server session identifies the actor. The workspace header selects an organisation. Each service must verify membership. Staff sessions are separate. CSRF checks run in middleware. The personal and business apps share users, the session layer, navigation gate, ledger and service controls.

The existing wallet uses journals, entries and reservations. Commerce uses policy, role and environment checks for simulated invoices and payout runs. The new books describe external transactions, not gateway settlement. No new money movement provider is registered. See the audit for route locations and the handover document for historical context.

## Boundaries inspected at cb7b56a

The app router, middleware and server session gate Business pages. The client workspace selector and scopedFetch attach the selected business to requests. requestTeam and teamService resolve actual membership. Books uses a separate transactional access check. Admin has a separate session, staff permissions and controls. Browser exports also compare the original DOM node and actor. The payout retry path has its own tab key and must not be automatically retried. See 10 for provider boundaries. The public page is /business-solutions. Existing deployment configuration and scheduled handlers are unchanged.

Direct shared imports detected across Business pages, components, services and handlers include the following.
 `@/app/api/admin/business/[id]/cac/route`,  `@/app/api/business/apply/route`,  `@/app/api/business/cac/route`,  `@/components/Assurance`,  `@/components/BalanceHero`,  `@/components/BooksFlag`,  `@/components/BusinessShell`,  `@/components/CardDesk`,  `@/components/CommerceViews`,  `@/components/NetworkLogo`,  `@/components/RosterUpload`,  `@/components/V7Icon`,  `@/components/WorkspaceSwitcher`,  `@/lib/admin/governance`,  `@/lib/audit`,  `@/lib/auth/session`,  `@/lib/avatars`,  `@/lib/bulk/bulkBatchService`,  `@/lib/cards/http`,  `@/lib/commerce/agent`,  `@/lib/commerce/rules`,  `@/lib/commerce/service`,  `@/lib/crypto/pii`,  `@/lib/db`,  `@/lib/fx`,  `@/lib/idempotency`,  `@/lib/ledger/accounts`,  `@/lib/ledger/balance`,  `@/lib/ledger/postJournal`,  `@/lib/ledger/reservations`,  `@/lib/notifications/send`,  `@/lib/payout/banks`,  `@/lib/payout/browserRequest`,  `@/lib/payout/instructions`,  `@/lib/payout/provider`,  `@/lib/purchases/purchaseVtuService`,  `@/lib/rateLimit`,  `@/lib/recurring/recurringDistributions`,  `@/lib/security/capabilities`,  `@/lib/security/programmes`,  `@/vendors/dollarAccount/mockFincra`,  `@/vendors/dollarAccount/types`,  `@/vendors/ngnAccount`,  `@/vendors/registry`


## 27 December 2026 · Customer controls and assisted registration

The assisted schema references business_accounts and existing users. The owner is implicit. Existing member grants do not expose a private registration case. Staff use admin sessions and server-side role grants. The employee directory has a dedicated management exception. Financial routes keep their existing gate. Registration actions use transactions, row locks and case revisions. Files reuse the private KYC storage adapter in an application-specific namespace.

## 28 December 2026 · Operations and payroll through 0108

Books still uses the existing workspace, session, transaction, command and audit boundaries. The service delegates stock, purchase returns, budgets and test payment plans to operations.ts and employment and pay batches to workforce.ts. The evidence handler keeps file content outside general commands. Workflows.ts computes projections used by the application and fixtures. There is no new app, public product catalogue or provider service.
