# Security and data handling

Drafts use the existing PII envelope keyed to the applicant. Staff registration disclosure requires a reason. Books use server-side company filters, transaction locks and immutable operation history. A per-company config lock serialises writes. Reads use a consistent snapshot. Public schema access is revoked. Exports quote fields, escape embedded quotes and guard leading spreadsheet formula characters.

Books contacts, amounts, notes, payroll details and document snapshots are database fields without application-level encryption. Do not store secrets, identity documents, PANs or credentials in these fields. Test with synthetic data. Require a retention policy, role and export review, encryption assessment, audit access review and recovery drill before real records. History shows recent actions only. Downloaded PDFs and CSV files leave the app's access controls. Current full-workspace reads need performance testing and server pagination before large deployments.

Quotation links use a random 32-byte capability in a URL fragment and a digest at rest. A valid link can be viewed until expiry or revocation. One decision is accepted under a database row lock. Anyone possessing the link can respond. This demonstrates possession only and is unsuitable for verified signatures. Terms and item names are shared. Keep sensitive material out of them.

## Workspace and contact controls

Only known Business page paths survive authentication. Query strings and fragments are excluded at the login boundary. No user-supplied remote URL is accepted. Expiry, organisation change and removal invalidate the rendered view. Background rechecks never retry a financial request. The Business selector uses private no-store requests. Contact exports use the existing CSV formula guard and should be stored privately. Imported files stay in the browser and only validated rows enter the Business request. Private file attachments, tax-ID handling, data retention and export policy still need review.


## 27 December 2026 · Customer controls and assisted registration

Guest links keep only SHA-256 digests, expire after the selected 1–90 days and reset consent on replacement or revocation. Archiving, duplicate linking and recipient changes invalidate affected links. Stored data includes encrypted tax IDs, attachments, CAC answers, ticket text, messages and private files. Customer document reads require owner or finance and a current revision. Registration downloads require fresh application access. Sensitive documents have no public URL. Verify retention, malware scanning, credential rotation, durable private storage and incident clearance before live use.

## 27 December 2026 · 0099

Document bytes are encrypted with the existing PII envelope implementation and associated with the application plus a unique object key. Case and file checks run before payload retrieval. The shared Preview only creates inert sample PDFs. Header, size, trailer and active-content checks do not replace a malware scanner. Keep confidential submissions disabled until retention, scanning, key recovery and operating controls are approved. Preview test access requires prelaunch mode, Vercel Preview, explicit CAC_TEST_MODE, disabled live providers, revoked programmes, ENABLE_MOCKS=false, the restricted Neon role and an active synthetic user with an unexpired grant. These conditions never authorise live financial actions.


## 27 December 2026 · Billing through 0101

The invoice serializer and quotation serializer share an explicit customer field list. Staff notes, employee identifiers, internal references, inventory keys and other invoices are excluded from private responses. Descriptions, customer purchase order number, delivery and payment terms, footer and milestone labels are visible to whoever holds a valid link. Staff must avoid entering secrets in them. Printed business copies continue to contain the printed notes and reference. The customer print view excludes simulated activity. Archived customers cannot be invoiced by any quotation conversion. Recurring billing refuses stale name, address or email snapshots. The failure table contains reason codes, actor and cycle only, with no raw inputs or exception text.

## 27 December 2026 · Billing and development checkout through 0104

Quotation content is encrypted with workspace, quotation and file IDs as associated context. Internal PDF, JPEG and PNG uploads allow only detected types up to 2 MiB. They are unscanned. Downloads use generated names and an octet-stream Blob. Shared content is limited to explicitly approved UTF-8 text up to 32 KiB, rendered as text. A withdrawal supersedes an original file. Draft history is capped at eight files including withdrawals. Keep secrets out of labels and logos.

Logo uploads are decoded locally. The server accepts only fixed RGBA pixels and builds a fresh PNG without source metadata. A printed name does not authenticate a signature. Buyer refund records omit private references and reasons. No genuine payment data is collected. Reminder recovery rechecks the active link, customer eligibility, consent, account restrictions and open balance. Existing provider, preview and deployment gates remain in force.

## 28 December 2026 · Billing and sales orders through 0106

A guest token has a separate random capability and a new test-history slot per link. Only digests are stored for the capabilities. Treat the entire link as private. Rotation revokes the older link. A settled receipt token cannot accept test payments. Reversal permanently invalidates that receipt link, including after repayment. No guest payment is posted into the merchant’s ledger. The customer projection excludes the private correction reason. Never send sample links to actual customers.

Administrator-configured person fields allow only name, email, phone, address and shareholder percentage. Input is bounded to 30 people per group. Incomplete drafts can be saved. Submitted shareholder totals must equal 10,000 hundredths. Existing encrypted application and submission snapshots remain authoritative. Keep unscanned binary files out of buyer downloads.

## 28 December 2026 · Operations and payroll through 0108

Use encrypted private records for personal profile snapshots and evidence. Bind each encrypted file to its business, entity and identifier. Limit uploads to 2 MiB of recognised PNG, JPEG or PDF, with images only for items. Files need production scanning and retention review. Recheck user, workspace, employee, approved beneficiary, period and compensation. Deny resending a confirmed row or starting an unresolved transfer again. Leave provider and release gates closed.
