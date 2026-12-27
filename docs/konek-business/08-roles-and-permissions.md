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
