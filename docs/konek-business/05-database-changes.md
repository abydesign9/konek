# Database changes

0089_cac_onboarding.sql adds an encrypted, owner-specific draft in raviion_personal and a nullable brand_name on business_accounts. The prior onboarding work applied 0089 to Supabase. Verify its migration record before rollout. Legal names remain separate.

0090_business_books.sql adds a private Postgres schema with RLS and public access revoked. Config stores a company sequence, preferences and read-only state. Contacts, items, documents, payments, movements and actions use company-scoped keys. Documents hold issue-time party, template and line snapshots. Unique indexes cover conversion, stock receipt and delivery, employee month, expense reference and recurring cycle. Payments retain reversal information. Actions and stock movements reject updates and deletes. The migration grants books.manage to super_admin. No customer data is copied. Only disposable databases received 0090 in this work.

The application connection must be able to access this private schema and its RLS-protected tables. Validate the deployment role separately. Never grant direct access to anonymous or authenticated browser roles.

## 0091_book_contact_revision.sql

Add revision, updated_at and updated_by to business_books.contacts. Existing contacts start at revision 1. Previous update times and actors remain unknown. Creation, correction, archive and restore preserve company identity. No user, account, wallet, journal, document or payment is backfilled or deleted. Deploy the migration before the revised service. Use the existing migration runner against an isolated database and verify the migration count and a no-op repeat. Roll the application back first and retain these columns. A previous writer does not increment the revision, so stop editing across mixed deployments and reload before re-enabling corrections.

## Service cycles and two-stage invoices

Apply 0092_business_invoice_cycles.sql after 0091. This adds optional interval, start, inclusive end and completion fields. An existing monthly schedule continues from its existing next_issue. On first new generation that date becomes its anchor. The existing unique company, series and cycle key remains in force. To avoid changing the original database state constraint, an exhausted series stores the terminal cancelled value with completed_at set and no next date. Readers display completed for these rows. A user cancellation has no completion timestamp.

0093_business_balance_invoice.sql adds balance_quote, a composite company and quotation foreign key and a unique balance per quotation. The deposit invoice takes the original unique source slot. The read model exposes the same source quotation for both invoices. No existing rows, source indexes, settlement entries or financial journals are replaced.


## 27 December 2026 · Customer controls and assisted registration

0094 adds credits and immutable, linked reversal notes. 0095 adds expiring invoice requests and opt-in reminder history. 0096 adds duplicate links, assigned employees, encrypted tax ID and private contact files. 0097 adds management_only with a verification constraint, the assisted schema, service versions, cases, files, events, tickets, payments, upgrade requests and staff grants. 0098 extends the customer file size constraint by MIME type. Existing attachments default to plain text. No record is removed.

## 27 December 2026 · 0099

The additive migration 0099_assisted_case_controls.sql stores envelope-encrypted payloads inside assisted.files, with optional ticket links scoped to the same application. Existing filesystem keys remain readable. New staff_reads, feedback, test_decisions and test_access tables have row security enabled and public access revoked. The separate raviion_demo.invoice_events table uses a composite invoice foreign key, per-tester request IDs, one reversal per payment and an immutable event trigger. Test access rows and sample services are provisioned only on the designated isolated database. No real payment or identity change is in this migration.


## 27 December 2026 · Billing through 0101

Migration `0100_invoice_milestones.sql` adds nullable company-scoped quotation and ordinal fields for intermediate invoices. The original source and balance columns and unique conversion indexes still protect the first and last invoices. A partial unique index protects each intermediate position. Existing records are left in place. Dates, labels, counts and customer-facing details are kept in the issued document snapshot.

Migration `0101_recurring_invoice_failures.sql` adds `business_books.generation_failures` with a company and series foreign key, a restricted reason list, an immutable history trigger, row-level security and no public grants. Its primary key records one event for each company, series, cycle and reason. A matching generated invoice is evidence of recovery. No financial tables, real accounts or provider grants changed.

## 27 December 2026 · Billing and development checkout through 0104

Apply in order after 0101. These migrations keep earlier invoices and test references intact.

- `0102_invoice_corrections.sql` adds a same-workspace replacement link, at most one immediate successor, cumulative refunded amount and immutable numbered refunds. Foreign keys bind each refund to the original invoice, receipt and matching credit. External references are unique per business.
- `0103_quotation_files.sql` adds encrypted quotation payloads, separate withdrawal history and workspace-scoped document logos. Existing documents without marks continue to render. Labels, visibility, types, byte counts and normalised logos are ordinary business metadata. Payloads use the existing PII envelope.
- `0104_test_checkout_and_reminders.sql` adds method, outcome and resolution links to isolated test events. Earlier rows default to confirmed wallet entries. A transfer can have only one decision per tester and invoice. The migration also adds reminder consent time and delivery delay in UTC days. Earlier consent has no invented timestamp and cannot trigger delayed recovery.

No shared schema was modified. See report 23 for verification and permissions.

## 28 December 2026 · Billing and sales orders through 0106

0105 extends business_books.documents with draft revision, sent date, cancellation reason, automatic issuer and due days, guest digest and slot, and receipt-only mode. Adds business_books.invoice_corrections, raviion_demo.guest_invoice_events and raviion_demo.document_dispatch. These histories have restricted access and mutation guards. Existing recurring series remain manual.

0106 extends the document kind constraint with order, adds order_id and supplier_reference, limits duplicate order conversions and supplier references, and adds details and archived to items. business_books.fulfilments stores referenced, attributed quantity and cost events. Existing invoices remain invoices. No historical movement, payment or identity is rewritten. Structured people use encrypted registration answers under versioned forms, with no change to legacy form rows. See [24](24-orders-and-invoice-lifecycle.md) for migration and compatibility checks.

Salesperson ID and the verified workspace employee name are snapshotted in the existing private document body. Linked direct expenses use the 0106 order_id field. No separate migration is needed for these changes.

## 28 December 2026 · Operations and payroll through 0108

0107_business_operations.sql extends the current documents and item records. It adds stock checks, location balances, supplier decisions, expense metadata, projects, budgets, encrypted evidence, test payees and plans, employment, pay terms and cycles. The conversion index keeps one invoice and one non-rejected supplier bill per source. 0108_workforce_cycles.sql adds employment states, append-only encrypted revisions and payment attempts, with at most one confirmation per test payslip. Review RLS, existing roles, grants and triggers before shared use.
