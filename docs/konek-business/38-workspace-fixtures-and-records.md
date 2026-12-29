# Business and Admin workspace testing

Local changes from 66c7451. The earlier protected Preview remains a separate build. No production migration, credential change, real transaction or provider request was made for this work.

## Using the workspaces

The separate demo launcher has been removed from shared navigation, the Business header, money and funding forms, and PIN previews. This also removes the launcher from Personal. The Personal portal has no new sample accounts or payment permissions. The PIN preview still rejects entry. The underlying simulator and existing records remain intact.

Use Business → Dashboard → Create in a verified workspace with Books enabled and an editing role. Search for an invoice, quotation, customer, sale, expense, purchase order, product or supplier. Owners and business admins can also open team invitations. Each link points to the existing permission-checked workflow. Escape returns focus to the trigger. A filtered list with no matches has a clear action.

In an issued invoice, Record external payment opens a review after validation. Check the document, amount, method, reference and remaining balance. Edit preserves the values. Only the final Record payment action writes a record. This records money received elsewhere. It never initiates a transfer. A payment or credit reversal requires a reason and confirmation. The original record is retained. The server still enforces role, linked refund, claim, closed period and duplicate reversal rules where applicable.

## Synthetic data

The fixture in src/lib/books/workspaceFixture.integration.test.ts uses the normal Books commands. The integration runner provisions temporary example.invalid identities. The sample includes a customer, supplier, service, stock item, quote, purchase, expense, employee, payroll awaiting separate approval and a ₦1,000,000 invoice. A ₦700,000 deposit and ₦50,000 credit leave ₦250,000 outstanding. Reminder days are seven days before, on the due date and three days later.

An approved lab operator can run only this Vitest file with RAVIION_FIXTURE_COMPANY set to the UUID of an empty verified Forma Studio Fixture company. This selects the population case and skips creation of test identities. The active owner must have an example.invalid address. No teammates or existing Books configuration are allowed. The guard requires the isolated socket-only konek_synthetic database, konek_fixture role and local simulation. Do not set this parameter on Vercel. The routine uses multiple committed commands. If interrupted, recreate the disposable fixture before retrying. There is no new unauthenticated seed route. The suite used a disposable company. It did not populate any existing login.

The browser gallery uses synthetic response fixtures and the actual UI components. It is independent of the database integration test. The two sets of examples can differ. Screenshots cannot establish hosted access or prove a database write.

## Commercial permissions

The existing plan offer now accepts a bounded list of optional read permissions. The proposer cannot approve their own terms. The owner must acknowledge the exact list for the selected version. Unknown and duplicate resources are rejected. The original invoice allowance is shared across both read APIs. See [API instructions](33-invoice-api.md) and [OpenAPI](33-invoice-api.openapi.json). No new database migration is needed. The existing offer JSON stores the approved permission list. The owner can cancel the grant without deleting records.

The fixture test exercises a card decline and a successful card retry with the same request ID, wallet approval, pending transfer, unchanged recorded receivables, no live transaction, independent payroll approval enforcement, separate Admin proposal review, missing and incomplete consent, seven granted resource reads, denied bills, malformed requests and revocation. The test uses synthetic data only.

## Change inventory and reproducible checks

- Shared navigation, BusinessShell, MoneyPreview, PinPad, FundingForm and eight purchase pages no longer reference the deleted Demo component. The old authenticated demo API is retained for compatibility. The legacy smoke script was updated. Its end-to-end Playwright run was not part of this check.
- OverviewClient adds the task menu. EmployeesClient names the employee inputs and network selector. Books Document and CreditNotes handle review and confirmation. The payslip formats status words and zero deductions for display without changing stored values.
- Admin BookAccess proposes resource access. Business Books and ApiClient show the review and grant procedure. The Books model, service, trialTerms, sandboxAccess and readApi modules implement it. The two v1 GET handlers share the same restrictions. The route inventory, OpenAPI description and Books smoke script were updated.
- The isolated runner was invoked from the parent workspace with `sh work/lab-fc.sh upgrade-pack new-build new-compiled check-records integration business-unit60 new-types`. It checked that external connections and files were inaccessible. The test runner used 130 existing migrations and passed 249 PostgreSQL integration tests and 349 unit tests. A later display-only change received a separate build and browser check. The local runners are outside the repository. Do not run them against a deployed environment.
- The updated offline payment views covered a rejected ₦250,001 entry against ₦250,000, a valid ₦100,000 review and returning to edit without losing the reference. Credit and payment reversal reviews rejected blank reasons. These interactions stopped before posting. The payroll fixture uses a ₦200,000 base plus ₦20,000 allowances. It has no invoice line items. A CAC transfer pending confirmation offers no retry, a decline permits retry, and a confirmed payment displays its reference.

## Release decisions and rollback

| Feature | Live status | Next owner and action |
| --- | --- | --- |
| Invoice checkout, external payment and reversals | BLOCKED | Finance and QA must reconcile signed-in fixture writes and exercise interrupted confirmations. External records are bookkeeping only. |
| Subscription billing and webhook delivery | BLOCKED | Commercial and security reviewers must approve real plans, provider credentials and signed external delivery. |
| CAC checkout, refunds and reconciliation | BLOCKED | Operations must verify authorised reviewers and test provider callbacks in an approved environment. |
| Payroll, expense cards, bulk payments, transfers, wallet funding and vending | BLOCKED | Keep the existing programme gates. Test independent approval, provider outcomes and recovery per product before any live enablement. |

Revert this change as one unit before a release if needed. No DDL rollback is required. Cancel any affected synthetic grants before reverting the API so the test key does not retain unrelated invoice permissions. Discard only the disposable lab database. Never restore the historical insecure application or modify an existing customer database to clean up a test.

## V10.3 verification

The offline gallery has 150 views at 390 and 1440 pixels. All 300 PNG files passed dimensions and checksum checks. A separate layout and accessible-name sweep covered 320, 390, 820 and 1440 pixels. The corrected employee network selector and employee list field passed. No selected control had an empty accessible name and no page had horizontal overflow in the final sweep. The sweep counts repeated controls across widths. It does not measure screen reader comprehension, all keyboard sequences or colour contrast.

[The view list](36-offline-views.csv) and [comparison register](38-v10.3-comparison.csv) relate the gallery to 127 distinct handoff entries. 177 of the 304 in-scope entries still need an exact-state capture. Four reference aids and two Personal entries stay outside scope. A related capture does not establish full parity. The local review assets stay outside Git.

Open work includes authenticated role-by-role checks of the exact build, comparison against the remaining references, end-to-end accessibility and large dataset performance measurements, and approved provider sandbox and webhook evidence. No external provider credentials were used. The API changes cover a read-only subset of the developer brief. Employee, beneficiary and other sensitive data have no new access through it.

Final display pass passed the offline build, TypeScript, ESLint and compiled denial checks. All 1,055 source files matched the local editor workspace byte for byte. The tracked credential scan and route inventory check passed.
