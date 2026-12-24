# Konek baseline inventory

Source snapshot from the approved ZIP, before product changes. There are 126 page files, including 31 admin and 13 business pages, 210 route handlers, 56 ordered SQL files and 44 existing test files, including 6 database suites. Names identify code surfaces. Live partner approvals, deployment and route availability are unverified.

## Entry points and owners

- Next App Router serves customer, business, marketing and staff pages. `src/app/layout.tsx` loads external fonts. `src/middleware.ts` applies request security headers. `worker/index.ts` handles push notifications.
- `src/lib/admin/permissions.ts` joins roles and permissions. `src/lib/business/teamService.ts` governs company roles. Neither alone proves resource ownership or revocation across the API.
- `src/lib/ledger/postJournal.ts` posts entries. Reservations, recovery and refunds have separate services. `scripts/reconcile.mjs` includes a database write. External statement matching remains pending.
- `src/lib/notifications/send.ts` and campaigns, in-app messages, email, push and SMS compose delivery. Scheduled actions run through `src/app/api/cron/tick/route.ts`, including vendor health, stale holds, webhook replay, catalog sync, campaigns and recurring purchases/distributions.
- Vercel defines keepalive every five minutes and the tick at 03:00 UTC daily. The keepalive GET check depends on a configured secret. No scheduler was enabled in the lab.
- The provider registry includes simulated VTU adapters and conditional eSIM Access. Fincra and Sudo flows use simulators. Payout always selects a simulator. Paystack and Monnify selection depends on configuration. No live keys or account data were loaded.

## Route snapshot

| URL pattern | Surface or declared method | Source |
|---|---|---|
| `/about` | page | `src/app/about/page.tsx` |
| `/admin/agent-program` | page | `src/app/admin/agent-program/page.tsx` |
| `/admin/agents` | page | `src/app/admin/agents/page.tsx` |
| `/admin/card-products` | page | `src/app/admin/card-products/page.tsx` |
| `/admin/customers` | page | `src/app/admin/customers/page.tsx` |
| `/admin/dashboard/agents` | page | `src/app/admin/dashboard/agents/page.tsx` |
| `/admin/dashboard/business` | page | `src/app/admin/dashboard/business/page.tsx` |
| `/admin/dashboard/finance` | page | `src/app/admin/dashboard/finance/page.tsx` |
| `/admin/dashboard/gmv/[product]` | page | `src/app/admin/dashboard/gmv/[product]/page.tsx` |
| `/admin/dashboard/gmv` | page | `src/app/admin/dashboard/gmv/page.tsx` |
| `/admin/dashboard/growth` | page | `src/app/admin/dashboard/growth/page.tsx` |
| `/admin/dashboard/ops` | page | `src/app/admin/dashboard/ops/page.tsx` |
| `/admin/dashboard` | page | `src/app/admin/dashboard/page.tsx` |
| `/admin/dashboard/support` | page | `src/app/admin/dashboard/support/page.tsx` |
| `/admin/financial-config` | page | `src/app/admin/financial-config/page.tsx` |
| `/admin/funding` | page | `src/app/admin/funding/page.tsx` |
| `/admin/kyc-config` | page | `src/app/admin/kyc-config/page.tsx` |
| `/admin/kyc` | page | `src/app/admin/kyc/page.tsx` |
| `/admin/login` | page | `src/app/admin/login/page.tsx` |
| `/admin/marketplace` | page | `src/app/admin/marketplace/page.tsx` |
| `/admin/notifications` | page | `src/app/admin/notifications/page.tsx` |
| `/admin/onboarding` | page | `src/app/admin/onboarding/page.tsx` |
| `/admin` | page | `src/app/admin/page.tsx` |
| `/admin/pages` | page | `src/app/admin/pages/page.tsx` |
| `/admin/program-applications` | page | `src/app/admin/program-applications/page.tsx` |
| `/admin/promotions` | page | `src/app/admin/promotions/page.tsx` |
| `/admin/providers` | page | `src/app/admin/providers/page.tsx` |
| `/admin/rates` | page | `src/app/admin/rates/page.tsx` |
| `/admin/referrals` | page | `src/app/admin/referrals/page.tsx` |
| `/admin/settings` | page | `src/app/admin/settings/page.tsx` |
| `/admin/support` | page | `src/app/admin/support/page.tsx` |
| `/admin/users` | page | `src/app/admin/users/page.tsx` |
| `/agent` | page | `src/app/agent/page.tsx` |
| `/ambassadors` | page | `src/app/ambassadors/page.tsx` |
| `/business-solutions` | page | `src/app/business-solutions/page.tsx` |
| `/business/api` | page | `src/app/business/api/page.tsx` |
| `/business/billing` | page | `src/app/business/billing/page.tsx` |
| `/business/campaigns` | page | `src/app/business/campaigns/page.tsx` |
| `/business/cards` | page | `src/app/business/cards/page.tsx` |
| `/business/distributions` | page | `src/app/business/distributions/page.tsx` |
| `/business/employees` | page | `src/app/business/employees/page.tsx` |
| `/business` | page | `src/app/business/page.tsx` |
| `/business/recurring` | page | `src/app/business/recurring/page.tsx` |
| `/business/reports` | page | `src/app/business/reports/page.tsx` |
| `/business/security` | page | `src/app/business/security/page.tsx` |
| `/business/settings` | page | `src/app/business/settings/page.tsx` |
| `/business/vendors` | page | `src/app/business/vendors/page.tsx` |
| `/buy/airtime` | page | `src/app/buy/airtime/page.tsx` |
| `/buy/betting` | page | `src/app/buy/betting/page.tsx` |
| `/buy/cable` | page | `src/app/buy/cable/page.tsx` |
| `/buy/data-topup` | page | `src/app/buy/data-topup/page.tsx` |
| `/buy/data` | page | `src/app/buy/data/page.tsx` |
| `/buy/electricity` | page | `src/app/buy/electricity/page.tsx` |
| `/buy/exam-pin` | page | `src/app/buy/exam-pin/page.tsx` |
| `/buy/gift-card` | page | `src/app/buy/gift-card/page.tsx` |
| `/buy/intl-topup` | page | `src/app/buy/intl-topup/page.tsx` |
| `/buy/router-mifi` | page | `src/app/buy/router-mifi/page.tsx` |
| `/cards/[id]` | page | `src/app/cards/[id]/page.tsx` |
| `/cards/new/[id]` | page | `src/app/cards/new/[id]/page.tsx` |
| `/cards/new` | page | `src/app/cards/new/page.tsx` |
| `/cards` | page | `src/app/cards/page.tsx` |
| `/company/blog/[slug]` | page | `src/app/company/blog/[slug]/page.tsx` |
| `/company/blog` | page | `src/app/company/blog/page.tsx` |
| `/company/careers` | page | `src/app/company/careers/page.tsx` |
| `/connect` | page | `src/app/connect/page.tsx` |
| `/connectivity` | page | `src/app/connectivity/page.tsx` |
| `/creator-club` | page | `src/app/creator-club/page.tsx` |
| `/esim/[txnId]` | page | `src/app/esim/[txnId]/page.tsx` |
| `/esim` | page | `src/app/esim/page.tsx` |
| `/faq` | page | `src/app/faq/page.tsx` |
| `/help` | page | `src/app/help/page.tsx` |
| `/help/videos` | page | `src/app/help/videos/page.tsx` |
| `/home` | page | `src/app/home/page.tsx` |
| `/influencers` | page | `src/app/influencers/page.tsx` |
| `/invite` | page | `src/app/invite/page.tsx` |
| `/kyc/bvn` | page | `src/app/kyc/bvn/page.tsx` |
| `/kyc/document` | page | `src/app/kyc/document/page.tsx` |
| `/kyc/government-upload` | page | `src/app/kyc/government-upload/page.tsx` |
| `/kyc/identity-checks` | page | `src/app/kyc/identity-checks/page.tsx` |
| `/kyc` | page | `src/app/kyc/page.tsx` |
| `/kyc/personal-information` | page | `src/app/kyc/personal-information/page.tsx` |
| `/kyc/review` | page | `src/app/kyc/review/page.tsx` |
| `/kyc/status` | page | `src/app/kyc/status/page.tsx` |
| `/landing` | page | `src/app/landing/page.tsx` |
| `/leaderboard` | page | `src/app/leaderboard/page.tsx` |
| `/login` | page | `src/app/login/page.tsx` |
| `/marketplace` | page | `src/app/marketplace/page.tsx` |
| `/notifications` | page | `src/app/notifications/page.tsx` |
| `/` | page | `src/app/page.tsx` |
| `/personal` | page | `src/app/personal/page.tsx` |
| `/pricing` | page | `src/app/pricing/page.tsx` |
| `/privacy` | page | `src/app/privacy/page.tsx` |
| `/profile/about` | page | `src/app/profile/about/page.tsx` |
| `/profile/account` | page | `src/app/profile/account/page.tsx` |
| `/profile` | page | `src/app/profile/page.tsx` |
| `/referrals` | page | `src/app/referrals/page.tsx` |
| `/rewards` | page | `src/app/rewards/page.tsx` |
| `/settings/connected-accounts` | page | `src/app/settings/connected-accounts/page.tsx` |
| `/settings` | page | `src/app/settings/page.tsx` |
| `/settings/payout` | page | `src/app/settings/payout/page.tsx` |
| `/settings/pin` | page | `src/app/settings/pin/page.tsx` |
| `/settings/preferences` | page | `src/app/settings/preferences/page.tsx` |
| `/settings/privacy` | page | `src/app/settings/privacy/page.tsx` |
| `/settings/sessions` | page | `src/app/settings/sessions/page.tsx` |
| `/settings/terms` | page | `src/app/settings/terms/page.tsx` |
| `/setup` | page | `src/app/setup/page.tsx` |
| `/signup` | page | `src/app/signup/page.tsx` |
| `/squads` | page | `src/app/squads/page.tsx` |
| `/support/[id]` | page | `src/app/support/[id]/page.tsx` |
| `/support/faq` | page | `src/app/support/faq/page.tsx` |
| `/support` | page | `src/app/support/page.tsx` |
| `/terms` | page | `src/app/terms/page.tsx` |
| `/timon-preview` | page | `src/app/timon-preview/page.tsx` |
| `/transactions` | page | `src/app/transactions/page.tsx` |
| `/voice` | page | `src/app/voice/page.tsx` |
| `/wallet/dollar-account` | page | `src/app/wallet/dollar-account/page.tsx` |
| `/wallet/fund/mock-checkout` | page | `src/app/wallet/fund/mock-checkout/page.tsx` |
| `/wallet/fund` | page | `src/app/wallet/fund/page.tsx` |
| `/wallet/fund/success` | page | `src/app/wallet/fund/success/page.tsx` |
| `/wallet/global-account/[currency]` | page | `src/app/wallet/global-account/[currency]/page.tsx` |
| `/wallet/history` | page | `src/app/wallet/history/page.tsx` |
| `/wallet/naira-account` | page | `src/app/wallet/naira-account/page.tsx` |
| `/wallet` | page | `src/app/wallet/page.tsx` |
| `/wallet/receipt/[id]` | page | `src/app/wallet/receipt/[id]/page.tsx` |
| `/wallet/recurring` | page | `src/app/wallet/recurring/page.tsx` |
| `/wallet/withdraw` | page | `src/app/wallet/withdraw/page.tsx` |
| `/api/account/close` | POST | `src/app/api/account/close/route.ts` |
| `/api/admin/admin-users/[id]/deactivate` | POST | `src/app/api/admin/admin-users/[id]/deactivate/route.ts` |
| `/api/admin/admin-users/[id]/role` | POST | `src/app/api/admin/admin-users/[id]/role/route.ts` |
| `/api/admin/admin-users` | GET, POST | `src/app/api/admin/admin-users/route.ts` |
| `/api/admin/agent-program` | GET, PUT | `src/app/api/admin/agent-program/route.ts` |
| `/api/admin/agents/[id]/approve` | POST | `src/app/api/admin/agents/[id]/approve/route.ts` |
| `/api/admin/agents/[id]/pay-commissions` | POST | `src/app/api/admin/agents/[id]/pay-commissions/route.ts` |
| `/api/admin/agents/[id]` | PATCH | `src/app/api/admin/agents/[id]/route.ts` |
| `/api/admin/agents` | GET | `src/app/api/admin/agents/route.ts` |
| `/api/admin/business/[id]/approve` | POST | `src/app/api/admin/business/[id]/approve/route.ts` |
| `/api/admin/business/[id]` | PATCH | `src/app/api/admin/business/[id]/route.ts` |
| `/api/admin/business` | GET | `src/app/api/admin/business/route.ts` |
| `/api/admin/card-products/[id]` | PATCH, DELETE | `src/app/api/admin/card-products/[id]/route.ts` |
| `/api/admin/card-products` | GET, POST | `src/app/api/admin/card-products/route.ts` |
| `/api/admin/catalog-sync` | POST | `src/app/api/admin/catalog-sync/route.ts` |
| `/api/admin/content-pages/[slug]` | GET, PUT | `src/app/api/admin/content-pages/[slug]/route.ts` |
| `/api/admin/customers/[id]/status` | POST | `src/app/api/admin/customers/[id]/status/route.ts` |
| `/api/admin/customers/reset-pin` | POST | `src/app/api/admin/customers/reset-pin/route.ts` |
| `/api/admin/customers` | GET | `src/app/api/admin/customers/route.ts` |
| `/api/admin/faqs/[id]` | PATCH, DELETE | `src/app/api/admin/faqs/[id]/route.ts` |
| `/api/admin/faqs` | GET, POST | `src/app/api/admin/faqs/route.ts` |
| `/api/admin/financial-config/limits` | PUT | `src/app/api/admin/financial-config/limits/route.ts` |
| `/api/admin/financial-config` | GET, PUT | `src/app/api/admin/financial-config/route.ts` |
| `/api/admin/fraud-queue/[id]/assign` | POST | `src/app/api/admin/fraud-queue/[id]/assign/route.ts` |
| `/api/admin/fraud-queue/[id]/resolve` | POST | `src/app/api/admin/fraud-queue/[id]/resolve/route.ts` |
| `/api/admin/fraud-queue` | GET | `src/app/api/admin/fraud-queue/route.ts` |
| `/api/admin/funding/[id]/verify` | POST | `src/app/api/admin/funding/[id]/verify/route.ts` |
| `/api/admin/funding` | GET | `src/app/api/admin/funding/route.ts` |
| `/api/admin/in-app-messages/[id]` | PATCH, DELETE | `src/app/api/admin/in-app-messages/[id]/route.ts` |
| `/api/admin/in-app-messages` | GET, POST | `src/app/api/admin/in-app-messages/route.ts` |
| `/api/admin/kyc/[id]/approve` | POST | `src/app/api/admin/kyc/[id]/approve/route.ts` |
| `/api/admin/kyc/[id]/document/[side]` | GET | `src/app/api/admin/kyc/[id]/document/[side]/route.ts` |
| `/api/admin/kyc/[id]/reject` | POST | `src/app/api/admin/kyc/[id]/reject/route.ts` |
| `/api/admin/kyc/config` | GET, POST, PATCH, DELETE | `src/app/api/admin/kyc/config/route.ts` |
| `/api/admin/kyc` | GET | `src/app/api/admin/kyc/route.ts` |
| `/api/admin/leaderboard-snapshot` | POST | `src/app/api/admin/leaderboard-snapshot/route.ts` |
| `/api/admin/login` | POST | `src/app/api/admin/login/route.ts` |
| `/api/admin/logout` | POST | `src/app/api/admin/logout/route.ts` |
| `/api/admin/marketplace/calculate-price` | POST | `src/app/api/admin/marketplace/calculate-price/route.ts` |
| `/api/admin/marketplace/catalog/[id]` | PATCH, DELETE | `src/app/api/admin/marketplace/catalog/[id]/route.ts` |
| `/api/admin/marketplace/catalog/bulk` | POST | `src/app/api/admin/marketplace/catalog/bulk/route.ts` |
| `/api/admin/marketplace/catalog` | GET | `src/app/api/admin/marketplace/catalog/route.ts` |
| `/api/admin/marketplace/import` | POST | `src/app/api/admin/marketplace/import/route.ts` |
| `/api/admin/marketplace/imports` | GET | `src/app/api/admin/marketplace/imports/route.ts` |
| `/api/admin/marketplace/pricing-rules/[id]` | PUT, DELETE | `src/app/api/admin/marketplace/pricing-rules/[id]/route.ts` |
| `/api/admin/marketplace/pricing-rules` | GET, POST | `src/app/api/admin/marketplace/pricing-rules/route.ts` |
| `/api/admin/marketplace/suppliers` | GET | `src/app/api/admin/marketplace/suppliers/route.ts` |
| `/api/admin/marketplace/sync` | POST | `src/app/api/admin/marketplace/sync/route.ts` |
| `/api/admin/notifications/campaigns/[id]/analytics` | GET | `src/app/api/admin/notifications/campaigns/[id]/analytics/route.ts` |
| `/api/admin/notifications/campaigns/[id]` | GET, DELETE | `src/app/api/admin/notifications/campaigns/[id]/route.ts` |
| `/api/admin/notifications/campaigns/[id]/send` | POST | `src/app/api/admin/notifications/campaigns/[id]/send/route.ts` |
| `/api/admin/notifications/campaigns/[id]/status` | POST | `src/app/api/admin/notifications/campaigns/[id]/status/route.ts` |
| `/api/admin/notifications/campaigns/audience-preview` | POST | `src/app/api/admin/notifications/campaigns/audience-preview/route.ts` |
| `/api/admin/notifications/campaigns` | GET, POST | `src/app/api/admin/notifications/campaigns/route.ts` |
| `/api/admin/notifications/templates/[id]` | GET, PATCH, DELETE | `src/app/api/admin/notifications/templates/[id]/route.ts` |
| `/api/admin/notifications/templates` | GET, POST | `src/app/api/admin/notifications/templates/route.ts` |
| `/api/admin/onboarding-steps/[id]` | PATCH, DELETE | `src/app/api/admin/onboarding-steps/[id]/route.ts` |
| `/api/admin/onboarding-steps` | GET, POST | `src/app/api/admin/onboarding-steps/route.ts` |
| `/api/admin/ops-alerts` | GET | `src/app/api/admin/ops-alerts/route.ts` |
| `/api/admin/partners` | GET, POST | `src/app/api/admin/partners/route.ts` |
| `/api/admin/program-applications/export` | GET | `src/app/api/admin/program-applications/export/route.ts` |
| `/api/admin/program-applications` | GET | `src/app/api/admin/program-applications/route.ts` |
| `/api/admin/promotions/[id]` | PATCH, DELETE | `src/app/api/admin/promotions/[id]/route.ts` |
| `/api/admin/promotions` | GET, POST | `src/app/api/admin/promotions/route.ts` |
| `/api/admin/providers/dashboard` | GET | `src/app/api/admin/providers/dashboard/route.ts` |
| `/api/admin/rates/catalog/[id]` | PATCH, DELETE | `src/app/api/admin/rates/catalog/[id]/route.ts` |
| `/api/admin/rates/catalog/bulk` | POST | `src/app/api/admin/rates/catalog/bulk/route.ts` |
| `/api/admin/rates/catalog/import` | POST | `src/app/api/admin/rates/catalog/import/route.ts` |
| `/api/admin/rates/catalog/markup` | POST | `src/app/api/admin/rates/catalog/markup/route.ts` |
| `/api/admin/rates/catalog` | GET, POST | `src/app/api/admin/rates/catalog/route.ts` |
| `/api/admin/rates/fx` | GET, PATCH | `src/app/api/admin/rates/fx/route.ts` |
| `/api/admin/reconciliation-runs` | GET | `src/app/api/admin/reconciliation-runs/route.ts` |
| `/api/admin/referrals/[id]` | PATCH | `src/app/api/admin/referrals/[id]/route.ts` |
| `/api/admin/referrals` | GET | `src/app/api/admin/referrals/route.ts` |
| `/api/admin/refund/[txnId]` | POST | `src/app/api/admin/refund/[txnId]/route.ts` |
| `/api/admin/roles/[name]` | PATCH | `src/app/api/admin/roles/[name]/route.ts` |
| `/api/admin/roles` | GET | `src/app/api/admin/roles/route.ts` |
| `/api/admin/settings/secret` | POST | `src/app/api/admin/settings/secret/route.ts` |
| `/api/admin/support/[id]/assign` | POST | `src/app/api/admin/support/[id]/assign/route.ts` |
| `/api/admin/support/[id]/category` | POST | `src/app/api/admin/support/[id]/category/route.ts` |
| `/api/admin/support/[id]/close` | POST | `src/app/api/admin/support/[id]/close/route.ts` |
| `/api/admin/support/[id]/notes` | POST | `src/app/api/admin/support/[id]/notes/route.ts` |
| `/api/admin/support/[id]/reply` | POST | `src/app/api/admin/support/[id]/reply/route.ts` |
| `/api/admin/support/[id]/resolve` | POST | `src/app/api/admin/support/[id]/resolve/route.ts` |
| `/api/admin/support/[id]` | GET | `src/app/api/admin/support/[id]/route.ts` |
| `/api/admin/support` | GET | `src/app/api/admin/support/route.ts` |
| `/api/admin/support/stats` | GET | `src/app/api/admin/support/stats/route.ts` |
| `/api/admin/transactions/[id]/block` | POST | `src/app/api/admin/transactions/[id]/block/route.ts` |
| `/api/admin/transactions` | GET | `src/app/api/admin/transactions/route.ts` |
| `/api/admin/vendors/[id]/control` | POST | `src/app/api/admin/vendors/[id]/control/route.ts` |
| `/api/admin/vendors/[id]/health` | POST | `src/app/api/admin/vendors/[id]/health/route.ts` |
| `/api/admin/vendors/monitoring/[id]/history` | GET | `src/app/api/admin/vendors/monitoring/[id]/history/route.ts` |
| `/api/admin/vendors/monitoring` | GET | `src/app/api/admin/vendors/monitoring/route.ts` |
| `/api/admin/vendors/monitoring/run` | POST | `src/app/api/admin/vendors/monitoring/run/route.ts` |
| `/api/admin/vendors` | GET | `src/app/api/admin/vendors/route.ts` |
| `/api/agents/apply` | POST | `src/app/api/agents/apply/route.ts` |
| `/api/agents/me` | GET | `src/app/api/agents/me/route.ts` |
| `/api/auth/email-otp/request` | POST | `src/app/api/auth/email-otp/request/route.ts` |
| `/api/auth/login` | POST | `src/app/api/auth/login/route.ts` |
| `/api/auth/logout` | POST | `src/app/api/auth/logout/route.ts` |
| `/api/auth/otp/request` | POST | `src/app/api/auth/otp/request/route.ts` |
| `/api/auth/otp/verify` | POST | `src/app/api/auth/otp/verify/route.ts` |
| `/api/auth/password` | PATCH | `src/app/api/auth/password/route.ts` |
| `/api/auth/pin` | GET, POST, PATCH | `src/app/api/auth/pin/route.ts` |
| `/api/auth/signup` | POST | `src/app/api/auth/signup/route.ts` |
| `/api/bank-accounts` | GET, POST | `src/app/api/bank-accounts/route.ts` |
| `/api/beneficiaries` | GET, POST | `src/app/api/beneficiaries/route.ts` |
| `/api/business/accounts` | GET | `src/app/api/business/accounts/route.ts` |
| `/api/business/api-keys/[id]` | DELETE | `src/app/api/business/api-keys/[id]/route.ts` |
| `/api/business/api-keys/requests` | GET | `src/app/api/business/api-keys/requests/route.ts` |
| `/api/business/api-keys` | GET, POST | `src/app/api/business/api-keys/route.ts` |
| `/api/business/apply` | POST | `src/app/api/business/apply/route.ts` |
| `/api/business/audit-log` | GET | `src/app/api/business/audit-log/route.ts` |
| `/api/business/bulk-batches` | GET, POST | `src/app/api/business/bulk-batches/route.ts` |
| `/api/business/campaigns/[id]` | PATCH | `src/app/api/business/campaigns/[id]/route.ts` |
| `/api/business/campaigns` | GET, POST | `src/app/api/business/campaigns/route.ts` |
| `/api/business/cards/[id]/reveal` | POST | `src/app/api/business/cards/[id]/reveal/route.ts` |
| `/api/business/cards/[id]` | PATCH | `src/app/api/business/cards/[id]/route.ts` |
| `/api/business/cards` | GET, POST | `src/app/api/business/cards/route.ts` |
| `/api/business/corporate-travel` | GET, POST | `src/app/api/business/corporate-travel/route.ts` |
| `/api/business/employees/[id]` | PATCH, DELETE | `src/app/api/business/employees/[id]/route.ts` |
| `/api/business/employees/export` | GET | `src/app/api/business/employees/export/route.ts` |
| `/api/business/employees` | GET, POST | `src/app/api/business/employees/route.ts` |
| `/api/business/fee-statement` | GET | `src/app/api/business/fee-statement/route.ts` |
| `/api/business/fund` | POST | `src/app/api/business/fund/route.ts` |
| `/api/business/me` | GET | `src/app/api/business/me/route.ts` |
| `/api/business/recurring-distributions/[id]` | DELETE | `src/app/api/business/recurring-distributions/[id]/route.ts` |
| `/api/business/recurring-distributions` | GET, POST | `src/app/api/business/recurring-distributions/route.ts` |
| `/api/business/reports/export` | GET | `src/app/api/business/reports/export/route.ts` |
| `/api/business/reports` | GET | `src/app/api/business/reports/route.ts` |
| `/api/business/settings` | PATCH | `src/app/api/business/settings/route.ts` |
| `/api/business/team/[id]` | DELETE, PATCH | `src/app/api/business/team/[id]/route.ts` |
| `/api/business/team` | GET, POST | `src/app/api/business/team/route.ts` |
| `/api/business/vendors` | GET, POST | `src/app/api/business/vendors/route.ts` |
| `/api/business/vendors/transfers` | GET, POST | `src/app/api/business/vendors/transfers/route.ts` |
| `/api/business/virtual-accounts` | GET, POST | `src/app/api/business/virtual-accounts/route.ts` |
| `/api/cards/[id]/authorize` | POST | `src/app/api/cards/[id]/authorize/route.ts` |
| `/api/cards/[id]/controls` | POST | `src/app/api/cards/[id]/controls/route.ts` |
| `/api/cards/[id]/freeze` | POST | `src/app/api/cards/[id]/freeze/route.ts` |
| `/api/cards/[id]/reveal` | POST | `src/app/api/cards/[id]/reveal/route.ts` |
| `/api/cards/issue` | POST | `src/app/api/cards/issue/route.ts` |
| `/api/cards/me` | GET | `src/app/api/cards/me/route.ts` |
| `/api/cards/products` | GET | `src/app/api/cards/products/route.ts` |
| `/api/cards/transactions/[id]/complete-3ds` | POST | `src/app/api/cards/transactions/[id]/complete-3ds/route.ts` |
| `/api/cards/transactions/[id]/dispute` | POST | `src/app/api/cards/transactions/[id]/dispute/route.ts` |
| `/api/catalog` | GET | `src/app/api/catalog/route.ts` |
| `/api/cron/tick` | POST, GET | `src/app/api/cron/tick/route.ts` |
| `/api/dollar-account/convert` | POST | `src/app/api/dollar-account/convert/route.ts` |
| `/api/dollar-account/create` | POST | `src/app/api/dollar-account/create/route.ts` |
| `/api/dollar-account/me` | GET | `src/app/api/dollar-account/me/route.ts` |
| `/api/dollar-account/mock-inflow` | POST | `src/app/api/dollar-account/mock-inflow/route.ts` |
| `/api/esim/[txnId]/activation` | GET | `src/app/api/esim/[txnId]/activation/route.ts` |
| `/api/esim/[txnId]/usage` | GET | `src/app/api/esim/[txnId]/usage/route.ts` |
| `/api/faqs` | GET | `src/app/api/faqs/route.ts` |
| `/api/gift-cards/me` | GET | `src/app/api/gift-cards/me/route.ts` |
| `/api/in-app-messages` | GET | `src/app/api/in-app-messages/route.ts` |
| `/api/keepalive` | GET, POST | `src/app/api/keepalive/route.ts` |
| `/api/kyc/documents` | GET, POST | `src/app/api/kyc/documents/route.ts` |
| `/api/kyc/identity` | POST | `src/app/api/kyc/identity/route.ts` |
| `/api/kyc/liveness` | POST | `src/app/api/kyc/liveness/route.ts` |
| `/api/kyc/overview` | GET | `src/app/api/kyc/overview/route.ts` |
| `/api/kyc/status` | GET | `src/app/api/kyc/status/route.ts` |
| `/api/kyc/submit` | POST | `src/app/api/kyc/submit/route.ts` |
| `/api/kyc/verify` | POST | `src/app/api/kyc/verify/route.ts` |
| `/api/leaderboard` | GET | `src/app/api/leaderboard/route.ts` |
| `/api/marketplace/catalog/[id]` | GET | `src/app/api/marketplace/catalog/[id]/route.ts` |
| `/api/marketplace/catalog` | GET | `src/app/api/marketplace/catalog/route.ts` |
| `/api/marketplace/purchase` | POST | `src/app/api/marketplace/purchase/route.ts` |
| `/api/notifications/preferences` | GET, PATCH | `src/app/api/notifications/preferences/route.ts` |
| `/api/notifications` | GET, PATCH | `src/app/api/notifications/route.ts` |
| `/api/onboarding/tour` | GET, POST | `src/app/api/onboarding/tour/route.ts` |
| `/api/payments/mock/complete` | POST | `src/app/api/payments/mock/complete/route.ts` |
| `/api/profile` | GET, PATCH | `src/app/api/profile/route.ts` |
| `/api/programs/apply` | POST | `src/app/api/programs/apply/route.ts` |
| `/api/purchases` | POST | `src/app/api/purchases/route.ts` |
| `/api/push/subscribe` | POST | `src/app/api/push/subscribe/route.ts` |
| `/api/push/unsubscribe` | POST | `src/app/api/push/unsubscribe/route.ts` |
| `/api/recurring/topups/[id]` | DELETE | `src/app/api/recurring/topups/[id]/route.ts` |
| `/api/recurring/topups` | GET, POST | `src/app/api/recurring/topups/route.ts` |
| `/api/referrals/me` | GET | `src/app/api/referrals/me/route.ts` |
| `/api/rewards` | GET | `src/app/api/rewards/route.ts` |
| `/api/rewards/spin` | GET, POST | `src/app/api/rewards/spin/route.ts` |
| `/api/session/status` | GET | `src/app/api/session/status/route.ts` |
| `/api/settings/biometrics` | PATCH | `src/app/api/settings/biometrics/route.ts` |
| `/api/settings/language` | PATCH | `src/app/api/settings/language/route.ts` |
| `/api/settings/me` | GET | `src/app/api/settings/me/route.ts` |
| `/api/settings/sessions/[id]` | DELETE | `src/app/api/settings/sessions/[id]/route.ts` |
| `/api/settings/sessions` | GET | `src/app/api/settings/sessions/route.ts` |
| `/api/settings/theme` | PATCH | `src/app/api/settings/theme/route.ts` |
| `/api/setup/status` | GET | `src/app/api/setup/status/route.ts` |
| `/api/squads/[id]/join` | POST | `src/app/api/squads/[id]/join/route.ts` |
| `/api/squads` | GET, POST | `src/app/api/squads/route.ts` |
| `/api/support/[id]/reply` | POST | `src/app/api/support/[id]/reply/route.ts` |
| `/api/support/[id]` | GET | `src/app/api/support/[id]/route.ts` |
| `/api/support/ai` | POST | `src/app/api/support/ai/route.ts` |
| `/api/support` | GET, POST | `src/app/api/support/route.ts` |
| `/api/v1/business/distributions` | POST | `src/app/api/v1/business/distributions/route.ts` |
| `/api/verification/status` | GET | `src/app/api/verification/status/route.ts` |
| `/api/verify/meter` | POST | `src/app/api/verify/meter/route.ts` |
| `/api/virtual-account/naira/mock-inflow` | POST | `src/app/api/virtual-account/naira/mock-inflow/route.ts` |
| `/api/virtual-account/naira` | GET, POST | `src/app/api/virtual-account/naira/route.ts` |
| `/api/voice/me` | GET | `src/app/api/voice/me/route.ts` |
| `/api/wallet/fund` | POST | `src/app/api/wallet/fund/route.ts` |
| `/api/wallet/statement` | GET | `src/app/api/wallet/statement/route.ts` |
| `/api/webhooks/dollar-account` | POST | `src/app/api/webhooks/dollar-account/route.ts` |
| `/api/webhooks/kyc` | POST | `src/app/api/webhooks/kyc/route.ts` |
| `/api/webhooks/monnify` | POST | `src/app/api/webhooks/monnify/route.ts` |
| `/api/webhooks/paystack` | POST | `src/app/api/webhooks/paystack/route.ts` |
| `/api/white-label/purchases` | POST | `src/app/api/white-label/purchases/route.ts` |
| `/api/withdrawals` | POST | `src/app/api/withdrawals/route.ts` |

## Ordered database history

| Migration | Declared tables or change scope |
|---|---|
| `db/migrations/0001_initial.sql` | users, kyc_checks, ledger_accounts, journals, ledger_entries, account_balances, transactions, transaction_events, beneficiaries, catalog_items, vendors, webhook_events, limits, risk_flags, reward_events, audit_log |
| `db/migrations/0002_auth_otp.sql` | otp_codes, sessions |
| `db/migrations/0003_idempotency.sql` | idempotency_keys |
| `db/migrations/0004_seed_vendors.sql` | See migration for alterations, constraints or seed changes |
| `db/migrations/0005_seed_second_vendor.sql` | See migration for alterations, constraints or seed changes |
| `db/migrations/0006_referrals.sql` | See migration for alterations, constraints or seed changes |
| `db/migrations/0007_phase2.sql` | virtual_accounts, virtual_account_inflows, cards, card_transactions, card_disputes, call_sessions, minutes_bundles, agents, agent_commissions, business_accounts, business_directors, bulk_batches, bulk_batch_items, partner_accounts, corporate_travel_orders, user_coin_balances, streaks, levels, user_levels, missions, user_missions, leaderboard_snapshots, squads, squad_members, squad_goals, referral_codes, referral_conversions, notifications, notification_preferences, admin_users, fraud_queue, reconciliation_runs |
| `db/migrations/0008_backfill_referral_codes.sql` | See migration for alterations, constraints or seed changes |
| `db/migrations/0009_squad_goals_unique.sql` | See migration for alterations, constraints or seed changes |
| `db/migrations/0010_agents_default_pending.sql` | See migration for alterations, constraints or seed changes |
| `db/migrations/0011_card_merchant_lock.sql` | See migration for alterations, constraints or seed changes |
| `db/migrations/0012_business_team.sql` | business_team_members |
| `db/migrations/0013_support_and_whatsapp_pref.sql` | support_messages, support_replies |
| `db/migrations/0014_platform_config.sql` | platform_config |
| `db/migrations/0015_admin_rbac.sql` | admin_roles, admin_permission_types, admin_permissions, admin_role_permissions |
| `db/migrations/0016_support_zendesk_style.sql` | support_notes, support_status_events, faq_articles |
| `db/migrations/0017_notification_center.sql` | notification_templates, notification_campaigns, in_app_messages |
| `db/migrations/0018_provider_monitoring.sql` | See migration for alterations, constraints or seed changes |
| `db/migrations/0019_email_password_auth.sql` | See migration for alterations, constraints or seed changes |
| `db/migrations/0020_onboarding_tour.sql` | onboarding_tour_steps |
| `db/migrations/0021_recurring_and_settings.sql` | recurring_topups, recurring_distributions |
| `db/migrations/0022_business_employees.sql` | business_employees |
| `db/migrations/0023_rate_limit_pin_lockout.sql` | rate_limit_counters |
| `db/migrations/0024_kyc_pii_encryption.sql` | See migration for alterations, constraints or seed changes |
| `db/migrations/0025_reservations.sql` | reservations |
| `db/migrations/0026_provider_observability.sql` | provider_metrics |
| `db/migrations/0027_webhooks_catalog_pricing.sql` | catalog_sync_runs, pricing_rules |
| `db/migrations/0028_esims.sql` | esims |
| `db/migrations/0029_dollar_account_hardening.sql` | See migration for alterations, constraints or seed changes |
| `db/migrations/0030_card_dispute_guard.sql` | See migration for alterations, constraints or seed changes |
| `db/migrations/0031_agent_commission_dedup.sql` | See migration for alterations, constraints or seed changes |
| `db/migrations/0032_email_otp.sql` | See migration for alterations, constraints or seed changes |
| `db/migrations/0033_profile_fields.sql` | See migration for alterations, constraints or seed changes |
| `db/migrations/0034_bank_accounts.sql` | bank_accounts |
| `db/migrations/0035_kyc_documents.sql` | kyc_documents |
| `db/migrations/0036_admin_kyc_review.sql` | See migration for alterations, constraints or seed changes |
| `db/migrations/0037_backfill_liveness_tier.sql` | See migration for alterations, constraints or seed changes |
| `db/migrations/0038_seed_catalog_samples.sql` | See migration for alterations, constraints or seed changes |
| `db/migrations/0039_seed_esim_access_vendor.sql` | See migration for alterations, constraints or seed changes |
| `db/migrations/0040_marketplace.sql` | catalog_products, supplier_products, marketplace_pricing_rules, import_runs, purchase_attempts |
| `db/migrations/0041_global_kyc.sql` | verification_methods, kyc_providers, kyc_requirements, user_verifications |
| `db/migrations/0042_admin_ops_permissions.sql` | See migration for alterations, constraints or seed changes |
| `db/migrations/0043_admin_passwords.sql` | See migration for alterations, constraints or seed changes |
| `db/migrations/0044_push_subscriptions.sql` | push_subscriptions |
| `db/migrations/0045_promotions_engine.sql` | promotions, promo_claims |
| `db/migrations/0046_card_products.sql` | card_products |
| `db/migrations/0047_smileid_provider.sql` | See migration for alterations, constraints or seed changes |
| `db/migrations/0048_content_pages.sql` | content_pages |
| `db/migrations/0049_program_applications.sql` | program_applications |
| `db/migrations/0050_seed_faqs.sql` | See migration for alterations, constraints or seed changes |
| `db/migrations/0051_sample_promotions.sql` | See migration for alterations, constraints or seed changes |
| `db/migrations/0052_business_hub.sql` | business_virtual_accounts, business_virtual_account_inflows, business_cards, business_card_transactions, business_vendors, business_vendor_transfers, business_wallet_events |
| `db/migrations/0053_journal_type_transfer.sql` | See migration for alterations, constraints or seed changes |
| `db/migrations/0054_business_campaigns_and_api_keys.sql` | business_campaigns, business_api_keys, business_api_requests |
| `db/migrations/0055_business_settings_extras.sql` | See migration for alterations, constraints or seed changes |
| `db/migrations/0056_referrals_permission.sql` | See migration for alterations, constraints or seed changes |

## Provider and delivery code

- `src/vendors/BaseVendorAdapter.ts`
- `src/vendors/adapterContract.ts`
- `src/vendors/capabilities.ts`
- `src/vendors/cards/mockSudo.ts`
- `src/vendors/cards/types.ts`
- `src/vendors/catalogNormalization.ts`
- `src/vendors/dollarAccount/mockFincra.ts`
- `src/vendors/dollarAccount/types.ts`
- `src/vendors/errors.ts`
- `src/vendors/esim/esimAccess.ts`
- `src/vendors/esim/esimContract.ts`
- `src/vendors/esim/lpa.ts`
- `src/vendors/esim/mockEsim.ts`
- `src/vendors/esim/registry.ts`
- `src/vendors/esim/types.ts`
- `src/vendors/kyc/methodAdapters.ts`
- `src/vendors/kyc/mockDojah.ts`
- `src/vendors/kyc/smileId.ts`
- `src/vendors/kyc/types.ts`
- `src/vendors/mockVtu.ts`
- `src/vendors/ngnAccount/index.ts`
- `src/vendors/ngnAccount/mockMonnify.ts`
- `src/vendors/ngnAccount/monnify.ts`
- `src/vendors/ngnAccount/types.ts`
- `src/vendors/registry.ts`
- `src/vendors/routing.ts`
- `src/vendors/signing.ts`
- `src/vendors/types.ts`
- `src/vendors/voice/mockTwilio.ts`
- `src/vendors/webhookVerification.ts`
- `src/lib/payments/index.ts`
- `src/lib/payments/mock.ts`
- `src/lib/payments/paystack.ts`
- `src/lib/payments/types.ts`
- `src/lib/payout/banks.ts`
- `src/lib/payout/provider.ts`
- `src/lib/notifications/campaigns.ts`
- `src/lib/notifications/inAppMessages.ts`
- `src/lib/notifications/send.ts`
- `src/lib/notifications/templates.ts`
- `src/lib/email/index.ts`
- `src/lib/email/resend.ts`
- `src/lib/email/types.ts`
- `src/lib/sms/index.ts`
- `src/lib/sms/types.ts`
- `src/lib/push/client.ts`
- `src/lib/push/webPush.ts`

## Ledger, permissions and release controls

- `src/lib/ledger/accounts.ts`
- `src/lib/ledger/assertBalanced.ts`
- `src/lib/ledger/balance.ts`
- `src/lib/ledger/integrationCleanup.ts`
- `src/lib/ledger/postJournal.ts`
- `src/lib/ledger/refund.ts`
- `src/lib/ledger/reservationRecovery.ts`
- `src/lib/ledger/reservations.ts`
- `src/lib/ledger/types.ts`
- `src/lib/admin/adminSecret.ts`
- `src/lib/admin/adminUsers.ts`
- `src/lib/admin/customerAdmin.ts`
- `src/lib/admin/metrics.ts`
- `src/lib/admin/permissions.ts`
- `src/lib/admin/priceSheet.ts`
- `src/lib/admin/session.ts`
- `src/lib/config/financialConfig.ts`
- `src/lib/config/platformConfig.ts`
- `src/lib/business/apiKeyService.ts`
- `src/lib/business/auditLogService.ts`
- `src/lib/business/businessAccountService.ts`
- `src/lib/business/businessAlerts.ts`
- `src/lib/business/businessCardService.ts`
- `src/lib/business/businessService.ts`
- `src/lib/business/businessVendorService.ts`
- `src/lib/business/businessWallet.ts`
- `src/lib/business/campaignService.ts`
- `src/lib/business/employeeService.ts`
- `src/lib/business/feeStatementService.ts`
- `src/lib/business/teamService.ts`

## Original test coverage

- `src/lib/admin/priceSheet.test.ts`
- `src/lib/agents/agentCommission.test.ts`
- `src/lib/auth/pin.test.ts`
- `src/lib/business/teamService.test.ts`
- `src/lib/cards/cardControls.test.ts`
- `src/lib/cards/cardSettlement.test.ts`
- `src/lib/catalog/pricing.test.ts`
- `src/lib/crypto/pii.test.ts`
- `src/lib/dollarAccount/dollarAccountService.test.ts`
- `src/lib/dollarAccount/dollarInflow.integration.test.ts`
- `src/lib/esim/esimService.integration.test.ts`
- `src/lib/esim/esimService.test.ts`
- `src/lib/fx.test.ts`
- `src/lib/gamification/streaks.test.ts`
- `src/lib/http/resilientHttp.test.ts`
- `src/lib/idempotency.test.ts`
- `src/lib/intl/carriers.test.ts`
- `src/lib/kyc/kycService.test.ts`
- `src/lib/kyc/tierEngine.test.ts`
- `src/lib/ledger/assertBalanced.test.ts`
- `src/lib/ledger/postJournal.test.ts`
- `src/lib/ledger/refund.test.ts`
- `src/lib/ledger/reservationLifecycle.integration.test.ts`
- `src/lib/ledger/reservationRecovery.test.ts`
- `src/lib/ledger/reservations.test.ts`
- `src/lib/limits/checkLimits.test.ts`
- `src/lib/marketplace/failover.test.ts`
- `src/lib/marketplace/marketplace.test.ts`
- `src/lib/marketplace/planSheet.test.ts`
- `src/lib/notifications/campaigns.test.ts`
- `src/lib/promotions/engine.test.ts`
- `src/lib/purchases/purchaseConcurrency.integration.test.ts`
- `src/lib/rateLimit.test.ts`
- `src/lib/rewards/spin.test.ts`
- `src/lib/security/mockGuard.test.ts`
- `src/lib/support/aiSupport.test.ts`
- `src/lib/vendors/providerDashboard.integration.test.ts`
- `src/lib/webhooks/webhookCatalog.integration.test.ts`
- `src/lib/webhooks/webhookFramework.test.ts`
- `src/vendors/esim/esimAccess.test.ts`
- `src/vendors/esim/mockEsim.contract.test.ts`
- `src/vendors/framework.test.ts`
- `src/vendors/mockVtu.contract.test.ts`
- `src/vendors/routing.test.ts`
