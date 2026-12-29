# Protected Preview and Business plan controls

## Release on 29 December 2026

| Check | Evidence |
|---|---|
| GitHub | [dc8cd32](https://github.com/abydesign9/konek/commit/dc8cd324f8d52f6d6a08bc8b8ef4b62c015d175b) on main. Defensive checks passed. The previous remote tip was d118d6d. |
| Merge | All local branches were included. The outstanding side branch added a warning to the historical handover. The merged application code matched 18fb065. |
| Existing project | [konekapp protected Preview](https://konekapp-ehno6017m-konek.vercel.app) reached READY. Deployment dpl_9A4KJLiA4vkTwxqxizmmvCJ2EnWd reported the expected Git SHA and zero scheduled jobs. No production alias or environment changes. |
| Access | Vercel SSO required. No project protection bypass. Login, Business, Business Books, Admin login, Business registration API and card service API each redirected to Vercel authentication. These checks stop before application sign-in. The earlier c332a06 login results do not prove signed-in functionality on this build. |
| Database | Dedicated Preview store. The private compressed logical backup contains 251 tables, migration sources and auxiliary metadata. Its SHA-256 is 0a4fb789144315f326a134a197a9c509beaef73cade5183ed84ce4f237fab538. The archive was decompressed and compared before migration. A full restoration was not performed. |
| Migration | Checked the synthetic identity marker, restricted runtime and 22 synthetic accounts. Applied 0122 through 0129 in a transaction. All 250 original tables other than the migration ledger retained their records. The ledger advanced from 122 to 130. No production data was accessed. |
| Payment boundary | External providers, live payments and real transfers stay disabled. The signed-in test plan simulator requires a socket-only synthetic database and does not run on Vercel. Use local lab fixtures for payment scenarios. |
| Rollback | Keep the earlier protected c332a06 deployment available for comparison. Do not revert the ledger or delete history. Before switching back, test compatibility with the new schema and additional tables in isolation. Retain the private backup outside Git. |

## Local changes after the deployment

The web UI changes apply to Business and Admin. Existing users keep list access under their original grant. Admin can propose two optional settings. A different eligible reviewer must approve the plan revision. The verified owner must opt into the revision with an active sandbox key. No settings enable live payments.

* **Invoice reports** adds a grouped summary to the existing sandbox invoice endpoint. The summary excludes drafts, keeps currencies separate and shares the plan's request budget. List-only credentials cannot retrieve it. All list users may filter by a supported currency. See [API 1.2](33-invoice-api.md) and the [OpenAPI schema](33-invoice-api.openapi.json).
* **Independent document review** sets the workspace policy to Independent on successful activation. The settings command refuses owner-operated review while the restriction applies. Cancellation, expiry or a later plan change does not automatically restore self-approval. An owner may explicitly change ordinary document settings when permitted. Payroll still needs a different eligible approver.

## Browser review

The [offline screen evidence](36-offline-views.csv) now lists 77 gallery entries. Each was checked at 320, 390, 820 and 1440 CSS pixels for horizontal page overflow and missing accessible names on the selected control roles. The 154 mobile and desktop PNG files passed integrity and dimension checks. Several entries are sections of the same page. Synthetic data and a mock request boundary were used. These observations include invoice reporting options, keyboard focus on billing currency, document identity, activity, cash flow, receivables, payment checks, invoice detail, reminders, credit notes and payment requests. The credit and reminder forms now have review and edit steps. In the offline browser, a credit above the balance was blocked and a ₦40,000 credit against ₦250,000 showed ₦210,000 remaining. Adding a new reminder day displayed a fresh consent warning. Editing a review did not submit the form. The harness intercepted both confirmations and verified the submitted invoice, amount, reason and reminder days. No live request was sent. The Admin review also included business-only, empty and unassigned queues, daily fees and a period without fee data. Those checks exercised presentation components with test inputs, not signed-in access.

The server changes passed 349 unit and 248 database tests. The final UI pass repeated TypeScript, ESLint, the production-mode build and compiled disabled-route checks. The local fixture remains the only payment simulator. The new forms use the existing invoice command handlers. No database migration was added after 0129. No Personal interface changes were included in this follow-up.

## Outstanding work

* The existing 52-case test register and the 310-entry design handoff have different scopes. Continue signed-in child states, design comparison, keyboard order, screen-reader checks and device tests. Keep the two Personal design entries excluded.
* The invoice grant is scoped to invoice information. New resource APIs require their own authorisation and tests. Customer, supplier, inventory, payroll and payment data are outside this invoice permission. Full section 30 coverage is open.
* The new reporting switch governs API summaries. Existing in-app reporting remains subject to existing permissions. Test plan entitlement coverage beyond this and document approvals remains open.
* Measure sustained load, client asset weight, recovery and provider-specific sandbox behaviour. Live provider approval and production release gates remain separate. See [release checks](34-release-checks.md).

## Follow-up deployment and Admin accessibility

GitHub Defensive checks passed for 80298a8. The [second protected Preview](https://konekapp-ijmgqvk51-konek.vercel.app) reached READY. Vercel reported the expected revision, no schedules, SSO protection and no bypass. Six unauthenticated routes redirected to Vercel. The synthetic store still had 130 migrations and 22 test accounts. The new confirmation steps are part of this build. Hosted application sign-in remains unverified.

The subsequent browser pass added six Admin scenarios with seven captures per width. The agent tier and percentage fields lacked accessible names. Both now include the agent identity. The repeat checked campaign budget validation, a simulated referral reversal preview, missing agent proof, accrual review, page revision preview and checklist comparison. All six passed at four widths. The roster change also passed TypeScript and lint.

The updated local gallery has 84 views at two presentation widths, with 168 checked PNGs. The local comparison pages map 73 of those views to 64 distinct design references. Of 304 in-scope handoff entries, 240 lack a paired capture here. This comparison is a review aid. It does not establish 240 missing features or sign off the other 64. Four guide entries and two Personal entries were excluded. The original screen inventory remains intact.

## Catalogue and commercial review follow-up

[Preview a296e2e](https://konekapp-hg4ob0fll-konek.vercel.app) reached READY with SSO on all six tested routes and no scheduled jobs. The lab matched 1,188 checked files at that revision. The repeat passed 349 unit tests and 248 integration tests on 130 migrations. GitHub Defensive checks passed.

A later test included a 37-item catalogue. The first pass identified missing service, vendor, markup and row-price names. Admin now has explicit accessible names for these controls, catalogue search and price-sheet inputs. TypeScript and ESLint passed. The browser harness also needed its Admin queue component and current synthetic role properties. The rerun checked 14 views across four widths including import, finance review, operations, expense entry, commissions and approvals. The selected control roles had no missing names and there was no page-level horizontal overflow. No prices, commissions or provider records were changed.

The gallery now has 98 views and 196 validated PNGs. The comparison currently pairs 76 of the 304 in-scope design references. The remaining 228 have no paired capture in this set. These are coverage counts, not a feature completion percentage. The local comparison pages and original handoff remain outside the public repository.
