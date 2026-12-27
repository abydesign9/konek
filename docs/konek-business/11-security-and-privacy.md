# Security and data handling

Drafts use the existing PII envelope keyed to the applicant. Staff registration disclosure requires a reason. Books use server-side company filters, transaction locks and immutable operation history. A per-company config lock serialises writes. Reads use a consistent snapshot. Public schema access is revoked. Exports quote fields, escape embedded quotes and guard leading spreadsheet formula characters.

Books contacts, amounts, notes, payroll details and document snapshots are database fields without application-level encryption. Do not store secrets, identity documents, PANs or credentials in these fields. Test with synthetic data. Require a retention policy, role and export review, encryption assessment, audit access review and recovery drill before real records. History shows recent actions only. Downloaded PDFs and CSV files leave the app's access controls. Current full-workspace reads need performance testing and server pagination before large deployments.

Quotation links use a random 32-byte capability in a URL fragment and a digest at rest. A valid link can be viewed until expiry or revocation. One decision is accepted under a database row lock. Anyone possessing the link can respond. This demonstrates possession only and is unsuitable for verified signatures. Terms and item names are shared. Keep sensitive material out of them.
