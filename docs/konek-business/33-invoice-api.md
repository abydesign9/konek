# Business Books invoice API

This read-only trial operates in the isolated PostgreSQL fixture. It does not connect to Vercel, send payments, create a receivable, change an invoice or start a paid subscription. Existing businesses retain their current Books access.

## Grant and revoke access

1. Sign in as the verified workspace owner. Create a sandbox key under Business → API. Save the value in a secret manager when it is first displayed.
2. Open Business Books → Preferences. Choose an owner-created sandbox key. For a workspace with approved offers select a plan and a trial, monthly or annual period. Trial length follows the approved terms and is available once per workspace. Without approved offers the legacy 30-day grant remains available. Only one key has this access at a time. The trial does not renew or charge. No public plan price has been set.
3. From a server-side test client, call GET /api/v1/business/books/invoices?page=1 with an Authorization header using the Bearer scheme. Never send the key in a URL or in browser code.
4. Cancel from Preferences to end access. For rotation, create a new key, cancel the old grant, revoke the old key and start a new grant with the new key. Expect a brief interval without API access. Cancelling this grant does not revoke other permissions on the same key.

Owner grant requests use the existing Books command endpoint. The sandboxPlan action requires the last seen integer version and a credential UUID to activate or null to cancel. For an approved offer include its revision and cadence (trial, monthly or annual) at activation. See [trial operating instructions](35-hardening-and-plans.md). Changing keys ends the current grant and does not restore a spent trial. Include the active workspace and one unique Idempotency-Key. Reuse the key with the same content for a retry. A version conflict requires a fresh read. The server records the grant, action and audit event in one transaction. A read-only plan or operational restriction can block changes. Revoking a compromised key takes priority.

## Response

The JSON object contains page, next and invoices. Pages are numbered 1 through 9999. Each contains up to 25 non-draft invoices ordered by descending creation time and ID. The next field is null at the end or at the page cap. Offset pagination can shift when the workspace changes. Do not use this export as a settlement feed. Each row has number, currency, total_minor, paid_minor, state and due. Amounts are base-10 strings in minor units. Customer details, attachments, line-item notes and staff data are omitted.

The server returns 400 for invalid page filters, 401 for an invalid key, 403 for a missing grant or restricted account, 429 for depleted budgets and 503 for disabled or unavailable service. Respect Retry-After where present. The pilot admits bursts of 60 requests per key and 300 per company, refilling over a minute. The pre-authentication network bucket holds 120. Multiple keys do not increase company quota. Deployment is blocked until host limits, delegated access, additional scopes and provider requirements are reviewed.

[OpenAPI 3.1 contract](33-invoice-api.openapi.json) uses an intentionally non-resolving server name.

## Validate a distribution

POST /api/v1/business/distributions uses the same Bearer format and an active sandbox credential. This endpoint validates input only. It cannot send a product, debit a wallet or create a distribution job. An invoice grant is separate. Use synthetic numbers and no recipient names.

```json
{
  "purpose": "Synthetic validation exercise",
  "items": [
    {"serviceType": "airtime", "network": "mtn", "phone": "00000000000", "amountMinor": 50000}
  ]
}
```

Send at most 128,000 encoded bytes and 1–500 rows. Use a nonblank purpose of at most 160 characters. Supply phone as a string of 10–15 digits with an optional leading plus sign. Preserve leading zeros. Use positive safe integers in minor units. Supported services are airtime and data. Network names are mtn, glo, airtel and 9mobile. The key selects the workspace. Additional fields are refused.

Success returns HTTP 200 with sandbox true, accepted equal to the validated count and a message. Never treat this as provider confirmation. A single invalid row rejects the entire request with 400. Reduce oversized requests on 413. Check the credential on 401. Respect Retry-After on 429 or 503 and avoid automatic retries when the programme is disabled. Network and key buckets allow bursts of 120 and 30 respectively. The 300-request company bucket is shared with the invoice endpoint. All three refill over one minute.

## Updated subscription rehearsal

Approved monthly and annual offers now require a payment object. Use the current plan revision and version. Send expected as an integer in minor units and currency as NGN, USD, EUR or GBP, with method card and scenario approve or decline, or method wallet and scenario approve. The amount and currency must both match the approved revision. Omitting currency implies NGN for legacy requests. A declined card records a failed test invoice and preserves access. An HTTP success for the command means it was recorded. Inspect the payment outcome before showing success. Monthly and annual changes with the same active credential replace the period immediately. Trials and cancellations omit payment. The sandbox owner can test the internal payment webhook in Preferences. [Report 36](36-framework-and-subscriptions.md) describes retry, scope and rollback.

## Optional reports and filters in 1.2

Use `GET /api/v1/business/books/invoices?currency=NGN` to narrow the list. Use `?view=summary&currency=USD` to aggregate the same non-draft invoice records. Omit currency to return each currency separately. The summary groups by currency and state, without combining currencies. Each row contains currency, state, count, total_minor and paid_minor. The last three are decimal integer strings. Face amounts include documents in their respective states. They do not represent recognised revenue or a settlement balance. No exchange rate is applied.

A previously issued list grant alone cannot request a report. Two authorised staff must propose and approve a plan including invoice API reports. The verified owner must activate the approved revision for a sandbox key. A successful query consumes one shared request regardless of view. Invalid or repeated parameters and a page on a summary are rejected with 400. A missing reporting entitlement, revoked grant or exhausted period returns 403. This endpoint stays disabled outside the synthetic fixture.

## Additional sandbox records

Admin chooses resources when proposing an offer. A different reviewer must approve it. In Preferences the owner selects the key, reviews the listed resources and confirms access. For a direct grant request, send the approved revision’s ordered array as `acceptedRecords`. Missing, extra or reordered entries fail with 409. A legacy invoice grant gives no access to these records.

Send `GET /api/v1/business/books/records?resource=inventory&currency=NGN&page=1` with the same server-side authentication as invoices. Supply exactly one resource. Currency and page are optional. Pages start at 1 and stop at 9999. Each response includes resource, page, next and up to 25 records. Stop when next is null. A changing workspace can shift pages. Do not use this feed as an accounting snapshot.

| Resource | Contents |
| --- | --- |
| products | Active SKUs, currency, kind and unit price in minor units |
| inventory | Active stock SKUs, currency, quantity, reserved and available units |
| quotations, orders, purchases, bills, expenses | Non-draft document number, currency, total in minor units, state and due date |
| receipts | Unreversed receipts for issued invoices, with invoice number, currency, amount, balance after payment and timestamp |

Monetary quantities are decimal strings of minor units. Never add amounts across currencies. The response omits names, addresses, payment references, payroll and private documents. The endpoint shares rate limits and the plan allowance with invoice requests. Unknown resources or repeated parameters return 400. A missing entitlement or cancelled grant returns 403. The deployed runtime returns 503. See the [OpenAPI description](33-invoice-api.openapi.json).
