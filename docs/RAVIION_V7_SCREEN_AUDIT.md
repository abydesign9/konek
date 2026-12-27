# Raviion V7 screen inventory

26 December 2026 · 181 design entries

The initial production revision was 0636929. The comparison used its source and a local production build with isolated test accounts, followed by targeted reruns on the updated screens. Each of the 136 route templates was opened at phone and desktop widths. The additional 45 entries include dialogs, shared states, report aliases and prototype-only examples. This inventory records coverage, not a pixel match or a live end-to-end transaction certification.

## Nigerian business registration

The business entry point at /business-solutions leads to /business after sign-in. Owners can prepare a draft, open the official CAC portal and return with their registered name and number. Existing certificate holders can skip preparation. The owner must explicitly save edits. A saved draft is encrypted and removed on successful submission or when the owner deletes it.

The company name on the application is the legal identity. A separate brand name is for display. Raviion does not reserve names, file documents, issue certificates or collect CAC fees. A verified personal account is required to create a pending business workspace. Staff with business.approve can view the submitted registration number for an audited reason. Viewing it never verifies authority. Approval still requires current independent authority evidence and separate product checks. Payment and vending controls are unchanged.

To check the journey locally, run scripts/check_business_registration.py against a fresh verified test user and a disposable database. The test follows the marketing link, signs in, saves a draft, reloads it and submits a synthetic application without contacting CAC.

## Account settings and product demos

Home layout, monthly naira budget, savings goal and default wallet use account settings with revision checks. Existing device settings remain available as initial values until the customer saves the corresponding setting. Goal amounts are self-reported.

Try a demo opens a separate example account for the signed-in user. Personal, business and agent examples have independent balances with up to 50 recent actions each. The server records only predefined examples, amounts and references. The demo never calls payment, identity or vending providers. It does not issue credentials, assign an agent role, create company records or contribute to sales or fee reports. Scheduled examples run manually. Demo refunds apply to the most recent paid example invoice.

Community applications move from new to reviewing, then accepted or rejected. Each transition records a staff reason. The programs.review permission is initially assigned to super_admin. Decisions do not grant accounts or send external invitations.

Use scripts/check_v7_backend.py on a fresh isolated local user with providers and messaging disabled. Use scripts/check_customer_v7.py to check all 71 customer routes at mobile and desktop widths.

## Customer V7 follow-up

The reference was the saved Raviion_V7.html. The starting GitHub revision was 73d63c1. Local Chromium runs used a production build, isolated PostgreSQL and synthetic records with live providers and mocks disabled. The first 71 rows below cover personal screens, access, invoice and referral routes. The 390 px and 1440 px checks cover rendering, navigation and page width. Side-by-side visual review included Home, Services, Profile, Settings, Wallets, Add money, Activity, travel, Cards, Airtime and sign-in. A route visit does not prove pixel equality or exercise every dialog.

The V7 review toolbar, screen directory, fictional customer balances, approval results, country examples and sample transactions are excluded. The approved mobile dock applies to personal app pages only. Desktop keeps its sidebar. Account-dependent screens show real availability and ownership checks. The V7 sample card and payment confirmations are not displayed for an account without records.

- Home and Wallets use the V7 balance panel, currency selection, balance masking and two primary actions. The app retains all four supported wallets and shows account data in place of simulated growth.
- The Services grid follows the four V7 groups. Activity separates money, mobile purchases and other bills. Additional filters remain accessible. Support replaces the floating personal chat shortcut.
- Profile and Settings use grouped navigation. Account information handles photo selection and saving. The privacy page includes balance masking and the existing notice.
- The personal details form saves through the profile endpoint. The Nigerian identity path supports BVN and NIN. Document selection uses the existing upload handler. The review reads evidence from the account. No mock upload confirmation or unconditional success ticks.
- Local interaction checks covered choosing GBP, hiding and showing balances, cancelling Home edits, arbitrary funding amounts, preset selection, an airtime review without entering a PIN, personal details save, NIN selection, invalid document rejection, and review without documents. Funding, purchase, withdrawal, transfer, card and three verification requests returned HTTP 503 with programme_unavailable.

Run scripts/check_customer_v7.py with an isolated verified test account and a local production build for the repeatable route checks. Product-specific detail states and legitimate missing-resource views are separate checks. The public invoice requires a private invoice link, the development checkout stays disabled and new card issuance remains paused.

## Production browser check at 969596f

These entries record desktop navigation in the deployed site. The authenticated customer and business sessions were separate from the staff login. A visit confirms the visible route or entry state only. Payment execution, verification submissions, sensitive changes and provider activation were excluded. No account identifiers or private record values are included.

### Live desktop • customer (48)

`/home` · `/connect` · `/transactions` · `/notifications` · `/marketplace` · `/esim` · `/agent` · `/wallet` · `/wallet/fund` · `/wallet/withdraw` · `/wallet/naira-account` · `/wallet/dollar-account` · `/wallet/global-account/[currency]` · `/wallet/money` · `/wallet/activity` · `/wallet/history` · `/wallet/receipt/[id]` · `/wallet/recovery` · `/wallet/recurring` · `/cards` · `/cards/new` · `/buy/airtime` · `/buy/data` · `/buy/electricity` · `/buy/cable` · `/buy/betting` · `/buy/router-mifi` · `/buy/exam-pin` · `/buy/gift-card` · `/buy/intl-topup` · `/buy/data-topup` · `/invite` · `/kyc` · `/kyc/identity-checks` · `/kyc/status` · `/profile` · `/profile/account` · `/profile/about` · `/settings` · `/settings/connected-accounts` · `/settings/payout` · `/settings/preferences` · `/settings/sessions` · `/settings/terms` · `/settings/privacy` · `/support` · `/support/faq` · `/rewards`

### Live desktop • business (13)

`/business` · `/business/commerce` · `/business/cards` · `/business/vendors` · `/business/employees` · `/business/distributions` · `/business/recurring` · `/business/campaigns` · `/business/reports` · `/business/billing` · `/business/security` · `/business/settings` · `/business/api`

### Live desktop • public or sign-in (21)

`/` · `/personal` · `/business-solutions` · `/connectivity` · `/about` · `/ambassadors` · `/creator-club` · `/influencers` · `/company/blog` · `/company/blog/[slug]` · `/company/careers` · `/faq` · `/help` · `/help/videos` · `/pricing` · `/privacy` · `/terms` · `/login` · `/signup` · `/referrals` · `/admin/login`

The Rewards screen used hardcoded balances, streaks and events. The customer patch uses the signed-in rewards endpoint. Preferences previously saved a theme without applying it. The patch applies the preference in the personal workspace, adds a browser-local Home wallet choice and retains transaction currency rules.

The staff dashboard redirected to staff sign-in. The local admin route checks below do not count as production verification.

## Route checks

| Screen | Route | Browser check |
|---|---|---|
| Home | `/home` | Rendered. Navigation and page width checked. |
| Services | `/connect` | Rendered. Navigation and page width checked. |
| Activity | `/transactions` | Rendered. Navigation and page width checked. |
| Notifications | `/notifications` | Rendered. Navigation and page width checked. |
| Voice | `/voice` | Rendered. Navigation and page width checked. |
| Education | `/education` | Planning information only. Payments paused. |
| Travel eSIMs | `/marketplace` | Rendered. Navigation and page width checked. |
| My eSIMs | `/esim` | Rendered. Navigation and page width checked. |
| United Kingdom eSIM | `/esim/[txnId]` | Synthetic owned order, no live activation. |
| Pay invoice | `/pay-invoice` | Private link required. No valid customer invoice used. |
| Agent dashboard | `/agent` | Applicant state checked. Active-agent commission data not exercised. |
| Wallets | `/wallet` | Rendered. Navigation and page width checked. |
| Add money | `/wallet/fund` | Custom amount and disabled funding button tested. |
| Test checkout | `/wallet/fund/mock-checkout` | Expected 404. Development checkout stays off in production. |
| Money added | `/wallet/fund/success` | Synthetic delivered reference and missing-reference states. No deposit initiated. |
| Withdraw | `/wallet/withdraw` | Rendered. Navigation and page width checked. |
| Naira account | `/wallet/naira-account` | Rendered. Navigation and page width checked. |
| Dollar account | `/wallet/dollar-account` | Rendered. Navigation and page width checked. |
| Global account | `/wallet/global-account/[currency]` | Rendered. Navigation and page width checked. |
| Send & convert | `/wallet/money` | Separate demo transfers and example NGN to USD conversions. Live transfers and exchange remain disabled. |
| Naira activity | `/wallet/activity` | Rendered. Navigation and page width checked. |
| Transaction history | `/wallet/history` | Rendered. Navigation and page width checked. |
| Transaction receipt | `/wallet/receipt/[id]` | Synthetic owned receipt. |
| Find a payment | `/wallet/recovery` | Rendered. Navigation and page width checked. |
| Recurring payments | `/wallet/recurring` | Rendered. Navigation and page width checked. |
| My cards | `/cards` | Rendered. Navigation and page width checked. |
| Virtual card | `/cards/[id]` | Synthetic virtual card and missing-card states. No customer card accessed. |
| Choose a card | `/cards/new` | Rendered. Navigation and page width checked. |
| Create a virtual card | `/cards/new/[id]` | Unavailable product state. Issuance paused. |
| Airtime | `/buy/airtime` | Rendered. Navigation and page width checked. |
| Mobile data | `/buy/data` | Rendered. Navigation and page width checked. |
| Electricity | `/buy/electricity` | Rendered. Navigation and page width checked. |
| Cable TV | `/buy/cable` | Rendered. Navigation and page width checked. |
| Betting wallet | `/buy/betting` | Rendered. Navigation and page width checked. |
| Router & MiFi | `/buy/router-mifi` | Rendered. Navigation and page width checked. |
| Exam PIN | `/buy/exam-pin` | Rendered. Navigation and page width checked. |
| Gift cards | `/buy/gift-card` | Rendered. Navigation and page width checked. |
| International airtime | `/buy/intl-topup` | Rendered. Navigation and page width checked. |
| International data | `/buy/data-topup` | Rendered. Navigation and page width checked. |
| Welcome back | `/login` | Rendered. Navigation and page width checked. |
| Create your account | `/signup` | Rendered. Navigation and page width checked. |
| Set up Raviion | `/setup` | Rendered. Navigation and page width checked. |
| Recover access | `/recover` | Rendered. Navigation and page width checked. |
| Account recovery help | `/recover/help` | Rendered. Navigation and page width checked. |
| Invite friends | `/invite` | Rendered. Navigation and page width checked. |
| Verify identity | `/kyc` | Rendered. Navigation and page width checked. |
| Personal information | `/kyc/personal-information` | Rendered. Navigation and page width checked. |
| Bank verification | `/kyc/bvn` | Rendered. Navigation and page width checked. |
| Choose identification | `/kyc/document` | Rendered. Navigation and page width checked. |
| Upload identification | `/kyc/government-upload` | Rendered. Navigation and page width checked. |
| Identity checks | `/kyc/identity-checks` | Rendered. Navigation and page width checked. |
| Review your details | `/kyc/review` | Rendered. Navigation and page width checked. |
| Verification status | `/kyc/status` | Rendered. Navigation and page width checked. |
| Profile | `/profile` | Rendered. Navigation and page width checked. |
| Account information | `/profile/account` | Rendered. Navigation and page width checked. |
| About Raviion | `/profile/about` | Rendered. Navigation and page width checked. |
| Settings | `/settings` | Rendered. Navigation and page width checked. |
| Connected accounts | `/settings/connected-accounts` | Rendered. Navigation and page width checked. |
| Payout account | `/settings/payout` | Synthetic account review tested. No verification submitted. |
| Transaction PIN | `/settings/pin` | Rendered. Navigation and page width checked. |
| Preferences | `/settings/preferences` | Rendered. Navigation and page width checked. |
| Your devices | `/settings/sessions` | Rendered. Navigation and page width checked. |
| Terms of use | `/settings/terms` | Rendered. Navigation and page width checked. |
| Privacy controls | `/settings/privacy` | Rendered. Navigation and page width checked. |
| Support | `/support` | Rendered. Navigation and page width checked. |
| Payment pending | `/support/[id]` | Synthetic support conversation and missing-ticket states. No reply sent. |
| Quick answers | `/support/faq` | Rendered. Navigation and page width checked. |
| Rewards | `/rewards` | Rendered. Navigation and page width checked. |
| Invite friends | `/referrals` | Rendered. Navigation and page width checked. |
| Leaderboard | `/leaderboard` | Rendered. Navigation and page width checked. |
| Squads | `/squads` | Rendered. Navigation and page width checked. |
| Business overview | `/business` | Rendered. Navigation and page width checked. |
| Invoices & payroll | `/business/commerce` | Paused overview and links verified with synthetic owner. |
| Team cards | `/business/cards` | Rendered. Navigation and page width checked. |
| Vendors | `/business/vendors` | Rendered. Navigation and page width checked. |
| Employees | `/business/employees` | Rendered. Navigation and page width checked. |
| Distributions | `/business/distributions` | Rendered. Navigation and page width checked. |
| Recurring benefits | `/business/recurring` | Rendered. Navigation and page width checked. |
| Campaigns | `/business/campaigns` | Rendered. Navigation and page width checked. |
| Reports | `/business/reports` | Rendered. Navigation and page width checked. |
| Billing | `/business/billing` | Rendered. Navigation and page width checked. |
| Workspace security | `/business/security` | Rendered. Navigation and page width checked. |
| Business settings | `/business/settings` | Rendered. Navigation and page width checked. |
| Developer tools | `/business/api` | Rendered. Navigation and page width checked. |
| Staff sign in | `/admin/login` | First-time setup and subsequent login exercised locally. Production account not accessed. |
| Executive overview | `/admin/dashboard` | Rendered. Navigation and page width checked. |
| Agent performance | `/admin/dashboard/agents` | Rendered. Navigation and page width checked. |
| Business activity | `/admin/dashboard/business` | Rendered. Navigation and page width checked. |
| Finance review | `/admin/dashboard/finance` | Rendered. Navigation and page width checked. |
| Product sales | `/admin/dashboard/gmv` | Rendered. Navigation and page width checked. |
| Product details | `/admin/dashboard/gmv/[product]` | Rendered. Navigation and page width checked. |
| Customer growth | `/admin/dashboard/growth` | Rendered. Navigation and page width checked. |
| Service health | `/admin/dashboard/ops` | Rendered. Navigation and page width checked. |
| Support metrics | `/admin/dashboard/support` | Rendered. Navigation and page width checked. |
| Operations centre | `/admin` | Rendered. Navigation and page width checked. |
| Case management | `/admin/operations` | Rendered. Navigation and page width checked. |
| Identity review | `/admin/kyc` | Rendered. Navigation and page width checked. |
| Customers | `/admin/customers` | Directory only. No live moderation actions tested. |
| Agent network | `/admin/agents` | Rendered. Navigation and page width checked. |
| Wallet funding | `/admin/funding` | Rendered. Navigation and page width checked. |
| Support inbox | `/admin/support` | Rendered. Navigation and page width checked. |
| Staff & roles | `/admin/users` | Rendered. Navigation and page width checked. |
| Release controls | `/admin/releases` | Rendered. Navigation and page width checked. |
| Providers | `/admin/providers` | Rendered. Navigation and page width checked. |
| Agent programme | `/admin/agent-program` | Rendered. Navigation and page width checked. |
| Card products | `/admin/card-products` | Rendered. Navigation and page width checked. |
| Financial controls | `/admin/financial-config` | Rendered. Navigation and page width checked. |
| Verification rules | `/admin/kyc-config` | Rendered. Navigation and page width checked. |
| eSIM catalogue | `/admin/marketplace` | Rendered. Navigation and page width checked. |
| Announcements | `/admin/notifications` | Rendered. Navigation and page width checked. |
| Onboarding content | `/admin/onboarding` | Rendered. Navigation and page width checked. |
| Website pages | `/admin/pages` | Rendered. Navigation and page width checked. |
| Applications | `/admin/program-applications` | Rendered. Navigation and page width checked. |
| Promotions | `/admin/promotions` | Rendered. Navigation and page width checked. |
| Rates | `/admin/rates` | Rendered. Navigation and page width checked. |
| Referral tracking | `/admin/referrals` | Rendered. Navigation and page width checked. |
| Platform settings | `/admin/settings` | Rendered. Navigation and page width checked. |
| Homepage | `/` | Rendered. Navigation and page width checked. |
| Product landing | `/landing` | Rendered. Navigation and page width checked. |
| Campaign preview | `/timon-preview` | Rendered. Navigation and page width checked. |
| Personal | `/personal` | Rendered. Navigation and page width checked. |
| For business | `/business-solutions` | Rendered. Navigation and page width checked. |
| Connectivity | `/connectivity` | Rendered. Navigation and page width checked. |
| About us | `/about` | Rendered. Navigation and page width checked. |
| Ambassadors | `/ambassadors` | Rendered. Navigation and page width checked. |
| Creator club | `/creator-club` | Rendered. Navigation and page width checked. |
| Partners | `/influencers` | Rendered. Navigation and page width checked. |
| Journal | `/company/blog` | Rendered. Navigation and page width checked. |
| Your first travel eSIM | `/company/blog/[slug]` | Rendered. Navigation and page width checked. |
| Careers | `/company/careers` | Rendered. Navigation and page width checked. |
| Frequently asked questions | `/faq` | Rendered. Navigation and page width checked. |
| Help centre | `/help` | Rendered. Navigation and page width checked. |
| Video guides | `/help/videos` | Rendered. Navigation and page width checked. |
| Pricing | `/pricing` | Rendered. Navigation and page width checked. |
| Privacy notice | `/privacy` | Rendered. Navigation and page width checked. |
| Terms of service | `/terms` | Rendered. Navigation and page width checked. |

## Additional states and review entries

| Screen | Location | Scope |
|---|---|---|
| SIM hosting | No live SIM host | Prototype provider records only. No live SIM adapter or queue has been enabled. |
| Welcome | /home | Existing onboarding tour. Returning users can skip. |
| Something went wrong | app/error.tsx | Retry with payment status guidance and workspace-specific return path. |
| You’re offline | Customer shell | In-session connection notice. Offline transactions and cached financial pages are excluded. |
| No activity yet | /transactions | Empty history state, based on the signed-in customer. |
| Checking payment | /wallet/fund/success | Requires a valid reference. Includes pending guidance. |
| Access restricted | Business and admin guards | Permission outcomes depend on role. No extra privileges granted. |
| Loading preview | /home | Responsive suspense placeholder. |
| Edit home | /home | Edit home, reorder, hide, reset. Saved to the signed-in account. |
| Recipients | /wallet/money?tab=Send | Search saved recipients or select a new one. Live verification paused. |
| Send money | /wallet/money?tab=Send | NGN and GBP previews, presets and manual amount. Does not send funds. |
| Review transfer | /wallet/money?tab=Send | Preview and edit. Customers can carry a naira amount into the demo with a sample recipient. |
| Sample receipt | /wallet/receipt/[id] | Requires a real stored transaction. No fabricated transfer receipt. |
| Spending plan | /home | Spending plan uses completed NGN purchases and an account-level target. |
| Savings goals | /wallet | One goal per account. Does not reserve or move funds. |
| Security & touch | /settings | Device and PIN controls. Biometric setting does not grant an authenticated session. |
| Quick unlock | /settings | Prototype prompt only. No simulated PIN or biometric login. |
| Backend directory | /admin | All admin modules directory. Restricted reports still enforce permissions. |
| Action history | /admin/audit | Audit trail from stored actions. |
| Business reviews | /admin | Business accounts and KYB review. Reports at /admin/dashboard/business. |
| Fraud queue | /admin | Fraud queue with review and escalation. |
| Bulk imports | /business/employees and /business/vendors | CSV and DOCX import preview. No arbitrary document execution. |
| Coverage & limitations | This document | Design review aid only. |
| New recipient | /wallet/money?tab=Send | Preview uses an unverified name, bank and last four digits only. |
| Review details | /settings/payout | Account review before verification. Verified with synthetic details. |
| Confirmation | Action-specific | Only display success after the corresponding operation returns success. |
| Plan details | /esim/[txnId] | Previous plan details depend on owned order and current catalogue. |
| Confirm PIN | /settings/pin | Enter and confirm. Never prefill a PIN. |
| Recovery check | /recover | Email or phone lookup, code sent by email. Provider delivery unverified. |
| Reset password | /recover | Recovery-key and verification checks retained. |
| FAQs | /support/faq and /faq | Signed-in help and public FAQ. |
| More settings | /settings/preferences | Push and appearance preferences plus device-local balance privacy. Theme and default Home wallet are available. Language remains a saved preference. |
| Verification method | /kyc | Method selection follows eligibility and available identity checks. |
| Evidence review | /kyc/review | Evidence review requires supplied information. No real identity documents tested. |
| Account review | /profile/account | Account details and identity review are separate flows. |
| Transaction details | /wallet/receipt/[id] | Ownership enforced. Synthetic receipt tested. |
| Transactions | /admin/dashboard/transactions | Browser checked with a synthetic staff session. |
| Fee revenue | /admin/dashboard/revenue | Fee report kept separate from gross product sales. |
| Approval inbox | /admin/approvals | Existing maker and reviewer controls retained. |
| Access & permissions | /admin/users | Staff directory and roles. No real user roles changed. |
| All workspaces | /admin | Directory grouped by function, including reports. |
| Design changes | Git history | Design review notes excluded from public UI. |
| Business invitation | /business | Workspace invitation acceptance and audited decline. New invite needed after declining. |
| My referrals | /invite | Personal link, sharing and recorded referral history. |
| Marketing placeholders | Review only | Marketing placeholder editor excluded. Figures need substantiation before launch. |
