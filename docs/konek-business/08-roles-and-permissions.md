# Access rules

The business must be verified, owner and actor active with identity tier at least one. A non-owner needs active membership. The selected workspace header cannot grant membership.

|Role|Books permissions|
|---|---|
|Owner|Edit, review, record payments, access payroll and configure document preferences|
|Finance|Edit, review, access payroll and record or reverse external payments|
|Admin or preparer|Edit non-payroll business records|
|Approver|Review pending records including payroll|
|Finance viewer|Read non-payroll records|
|Other|No books access|

Independent approval is the default. An owner can select Owner operated to approve their own entries. Finance cannot self-approve. Restrict that configuration before enforcing organisation-wide dual control. The access audit uses separate staff sessions, business.approve and books.manage with an independent restorer. Active members and owners cannot administer their own workspace through this control. Existing operational holds still apply.

Read roles can see contacts and export their visible documents. Payroll records are filtered server-side, but activity metadata includes operation types. There is no branch-level isolation.

## Continuation

Contact corrections, imports, quote revisions and duplication require existing editor rights and a writable organisation. A supplied actor, role or company in a row does not confer access. Import creates only customer directory entries. Viewer exports use the contact records visible to that session. Directory entries do not confer payout authority. The selector refreshes on focus, when visible again and every 30 seconds in a visible Business tab. The server still decides access for each request. Role or KYB changes clear the old workspace view.

## Billing controls

Both service billing actions use the existing editor, operational hold, verified organisation and active membership checks. A workspace write lock and a quotation row lock serialize competing conversions. The public buyer response takes the same row lock. The audit entry book_invoice_pair links both numbered invoices to the original quotation. Recording an external payment still requires owner or finance authority.


## 27 December 2026 · Customer controls and assisted registration

Owner and finance roles handle credits, invoice requests, reminder configuration, duplicate links, tax IDs and private attachments. Editors can assign active staff in the same business. Management-only access is restricted to the verified owner. CAC roles and tested limitations are in 20. Assigned registration processors, managers, document reviewers, finance, support and auditors have distinct grants. Staff access requires a linked active user and excludes the owner and active team members. A file uploader cannot approve their own document.


## 27 December 2026 · Billing through 0101

Owners, finance, admins and preparers with current Books write access can convert accepted service quotes and retry due service cycles. Only owners set the document footer. Owners and finance retain receipt recording, reversal and payment-link controls. Viewers cannot issue invoices or inspect the editor-only failure history. No new staff grants. Guest receipt access ends when its invoice request becomes invalid.

## 27 December 2026 · Billing and development checkout through 0104

The owner manages future document branding. Owner and finance can replace eligible invoices and document completed refunds. Owner, finance, admin and preparer can manage draft quotation files and retrieve retained attachments with the active Books write permission. Other Books roles receive no file list or content through the staff file interface. Existing role, plan, business, identity and operations restrictions remain in effect.

A private link grants a redacted view. Invoice test checkout also requires an authorised test session for the issuing owner or the active customer whose email matches both dated invoice and customer record. A signed-in tester sees only their own test events. CAC transfer settlement remains a separate finance decision.

## 28 December 2026 · Billing and sales orders through 0106

Owners, finance, administrators and preparers can edit eligible drafts and record ordinary fulfilment. Owners and finance control customer linking, issued cancellations, corrections, payment links, returns, order completion and item archiving. Owners, finance and approvers review purchases and bills subject to existing independence rules. A schedule runs under its saved issuer, whose authority is checked again. Finance-only access to personal files and tax details is unchanged. A guest link grants access only to a redacted invoice and its shared test history. It carries no workspace or wallet authority.

Only active employees from the same business may be chosen as the salesperson. This records attribution and gives no payment or payroll permission. The customer projection excludes the internal employee ID and salesperson name. Existing review rules apply to order expenses.

## 28 December 2026 · Operations and payroll through 0108

The owner edits or ends employment. Owner and finance users access profiles, pay terms and employee files. Reviewers can inspect pay batches, subject to workspace access. Preparers cannot read salary records. A claimant’s submitter cannot perform the manager or final review. A different finance user must complete final review. Reviewed payee changes and payroll approvals require a second actor. A synthetic payee approval does not verify a real account. Employee status does not revoke login permissions. Review both in Settings.
