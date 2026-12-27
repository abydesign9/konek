# Registration and test payments

27 December 2026 · starting point b9e4be4 · migration 0099

The new checkout and provider results are simulations. The application still refuses live transfers, collections and vending. The signed-in route tests exercise real session logic with synthetic credentials and an in-memory cookie transport. The separate offline browser used controlled responses. These tests are distinct from external provider acceptance.

## Master brief coverage

The following index preserves all 41 Business sections and 16 CAC sections. References point to existing reports in this folder. Open items remain in the backlog even when a related example passed.

| Business section | Evidence and remaining work |
|---|---|
| 1–5 · Scope, references, exclusions, controls and audit | Reports 01–04. Retain the existing application, providers, original UI and exclusions. No new competitive claims. |
| 6–7 · Foundations and navigation | Reports 17 and 19. Workspace regression coverage passed. Deep-link parameters, full keyboard checks, dashboard date filters and branch reporting remain. |
| 8 · Customers | Report 20. Existing protected metadata and linked duplicates retained. Resolve policy for permanent merges and large imports. |
| 9–11 · Quotations, invoices and receipts | Reports 06, 09 and 12. Added a reversible, tester-only invoice checkout. Provider settlement, approved outbound channels, long print layouts and further staged billing remain. |
| 12–14 · Sales, stock and procurement | Existing sales, reservation, delivery and weighted-cost tests remain. Expand internal orders, returns, warehouse transfers and supplier matching. |
| 15–16 · Expenses and projects | Extend employee claims, budgets, recurring expenses and linked costs. Retain estimates where coverage is incomplete. |
| 17–19 · Employees, payroll and commissions | Preserve private employee access. Finish compensation histories, statutory review, configurable split commission and payslip coverage. |
| 20–22 · Money, batches and cards | Provider controls and the 20-row retry case passed. External activation, approved rates and card controls remain separate. |
| 23–24 · Permissions | Company isolation and revoked membership checks passed. Custom roles, cost centres and multi-stage approval policies remain. |
| 25–26 · Reports and ledger | Real postings excluded from simulations. More period comparisons, branch analysis, financial exports and provider reconciliation required. |
| 27–30 · Commercial features, messaging, admin and APIs | No new charges. Existing in-app updates, report filters and controlled routes retained. Entitlements, channel approvals, public interfaces and integration documentation remain. |
| 31–34 · Security, storage, experience and onboarding | Reports 05, 11 and 13. One additive migration, encrypted payloads and sampled uploads. Full scanning, retention, accessibility and configuration review remain. |
| 35–36 · Journeys and QA | Report 12. Component and handler tests cover parts of workflows 1–12. Signed-in end-to-end journeys, international settlement and provider evidence remain open. |
| 37–41 · Priorities, documentation and delivery | Reports 16–21. Continue the outstanding work by priority. Deployment of an isolated example does not close the full definition of done. |

## CAC checklist

| Section | Implemented internally | Remaining acceptance |
|---|---|---|
| 1 | Both onboarding paths retain the existing workspace and payee. | Confirm financial provider permissions. |
| 2 | Registration is managed through the existing staff portal. | Authorised operating team and filing process. |
| 3 | Customer centre, application history, test checkout and receipts. | Signed-in remote journey. |
| 4 | Versioned services, separate Preview-only sample prices. | Operational price approval and partner agreements. |
| 5 | Existing configurable builder, conditional and repeating fields. | Nested person data and broader validation options. |
| 6 | Encrypted transactional storage, existing key fallback, reviewed replacement and scoped package access. Preview generates its own sample. | Malware scanning, retention, large package handling, legacy storage and PDF preview. |
| 7 | Frozen quote, exact amount, failed, pending, confirmed and refund flows. | External settlement, refunds and signed provider events. |
| 8 | Stage gates and independent evidence checks stay in force. | Official references and operational review. |
| 9 | Per-officer unread state, case history, assignment, private notes and attachments. | Message-specific attachment mapping and escalation automation. |
| 10 | Complaint attachments and one rating per resolved complaint. | Automated escalation and a full support review. |
| 11 | Existing grants, separated reviews, privileged configuration and filtered queue. | Accreditation registry, global audit view and remaining role journeys. |
| 12 | After consent, a test decision can show pending, rejection or approval. The simulated payee never modifies KYB, invoices or money. | Actual provider callback and account provisioning. |
| 13 | Versioned downloads and independently approved certificate delivery tested. | Approved PDF preview and retention controls. |
| 14 | Internal updates and test checkout notification. | External delivery approvals and retries. |
| 15 | Existing reports separate service and direct costs. | Verified conversion and acquisition data. |
| 16 | 476 automated checks, build, migration and offline browser assertions passed. | Remote signed-in, independent review and release acceptance. |

## Changed paths relative to b9e4be4

### Modified

- `docs/konek-business/05-database-changes.md`
- `docs/konek-business/06-api-documentation.md`
- `docs/konek-business/09-financial-calculations.md`
- `docs/konek-business/11-security-and-privacy.md`
- `docs/konek-business/12-testing-report.md`
- `docs/konek-business/13-deployment-and-rollback.md`
- `docs/konek-business/14-admin-user-guide.md`
- `docs/konek-business/15-business-user-guide.md`
- `docs/konek-business/16-outstanding-dependencies.md`
- `docs/konek-business/17-feature-completion-matrix.md`
- `docs/konek-business/18-changelog.md`
- `docs/konek-business/19-implementation-progress.md`
- `docs/konek-business/20-customer-and-registration-report.md`
- `src/app/api/review-invoice/route.ts`
- `src/app/business/registration/Application.tsx`
- `src/app/business/registration/Centre.tsx`
- `src/app/review-invoice/ResponseForm.tsx`
- `src/components/Demo.tsx`
- `src/lib/books/books.integration.test.ts`
- `src/lib/books/collection.ts`
- `src/lib/registration/model.ts`
- `src/lib/registration/registration.integration.test.ts`
- `src/lib/registration/registrationRoutes.integration.test.ts`
- `src/lib/registration/service.ts`
- `vercel.json`

### Added

- `db/migrations/0099_assisted_case_controls.sql`
- `docs/konek-business/21-registration-and-payment-tests.md`
- `src/lib/books/testCheckout.ts`
- `src/lib/registration/document.ts`
- `src/lib/registration/sample.ts`
- `src/lib/registration/testing.test.ts`
- `src/lib/registration/testing.ts`
