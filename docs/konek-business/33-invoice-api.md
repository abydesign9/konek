# Business Books invoice API

This read-only trial operates in the isolated PostgreSQL fixture. It does not connect to Vercel, send payments, create a receivable, change an invoice or start a paid subscription. Existing businesses retain their current Books access.

## Grant and revoke access

1. Sign in as the verified workspace owner. Create a sandbox key under Business → API. Save the value in a secret manager when it is first displayed.
2. Open Business Books → Preferences. Choose an owner-created sandbox key and start a 30-day trial. Only one key has this access at a time. The trial does not renew or charge. No public plan price has been set.
3. From a server-side test client, call GET /api/v1/business/books/invoices?page=1 with an Authorization header using the Bearer scheme. Never send the key in a URL or in browser code.
4. Cancel from Preferences to end access. For rotation, create a new key, cancel the old grant, revoke the old key and start a new grant with the new key. Expect a brief interval without API access. Cancelling this grant does not revoke other permissions on the same key.

Owner grant requests use the existing Books command endpoint. The sandboxPlan action requires the last seen integer version and a credential UUID to activate or null to cancel. Include the active workspace and one unique Idempotency-Key. Reuse the key with the same content for a retry. A version conflict requires a fresh read. The server records the grant, action and audit event in one transaction. A read-only plan or operational restriction can block changes. Revoking a compromised key takes priority.

## Response

The JSON object contains page, next and invoices. Pages are numbered 1 through 9999. Each contains up to 25 non-draft invoices ordered by descending creation time and ID. The next field is null at the end or at the page cap. Offset pagination can shift when the workspace changes. Do not use this export as a settlement feed. Each row has number, currency, total_minor, paid_minor, state and due. Amounts are base-10 strings in minor units. Customer details, attachments, line-item notes and staff data are omitted.

The server returns 400 for invalid page filters, 401 for an invalid key, 403 for a missing grant or restricted account, 429 for depleted budgets and 503 for disabled or unavailable service. Respect Retry-After where present. The pilot admits bursts of 60 requests per key and 300 per company, refilling over a minute. The pre-authentication network bucket holds 120. Multiple keys do not increase company quota. Deployment is blocked until host limits, delegated access, additional scopes and provider requirements are reviewed.

[OpenAPI 3.1 contract](33-invoice-api.openapi.json) uses an intentionally non-resolving server name.
