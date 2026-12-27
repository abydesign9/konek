# HTTP interface

Use same-origin requests with the existing session and CSRF controls. No public API keys grant access to these routes.

|Route|Method and contract|
|---|---|
|/api/workspaces and /api/business/me|GET for selection, registration and brand context|
|/api/business/cac|GET current draft. POST version and draft, using null to clear. Use x-konek-workspace set to apply and x-raviion-applicant matching the session user.|
|/api/business/apply|POST the registration and authority evidence reference with the same applicant headers. Creates a pending review.|
|/api/admin/business/[id]/cac|POST reason to reveal a pending registration for staff review|
|/api/business/books|GET the role-filtered workspace. POST a JSON command with x-konek-workspace and a UUID Idempotency-Key. Both methods require the selected business.|
|/api/admin/business/[id]/books|GET plan. POST plan and reason to change access. Requires a staff session.|

Books returns id and replay on success. Retry the identical serialized request with the same key. A reused key with changed content or actor fails. After an ambiguous response check Activity before submitting again. Amounts are integer minor units. Percentages are basis points. Dates use YYYY-MM-DD.

Example external payment body

```json
{"action":"payment","id":"<invoice UUID>","amount":70000000,"reference":"<unique external reference>","method":"Bank transfer"}
```

Use contact, archive, restore, item and settings for setup. Create quote, invoice or purchase with contact, currency, due and lines of item, quantity, price and discount. Status commands are send, accept, decline, cancel, convert, approve, reject, bill, receive, reserve, release, deliver, dispute, resolve and void. Use payment on the document and reverse on the payment with a reason. Expense and payroll have separate inputs. Schedule requires first, generate requires cycle and due. Pause, resume and stop use the original invoice ID. See src/lib/books/service.ts and model.ts for contracts. No webhooks are consumed.

400 means invalid input, 401 missing session, 403 insufficient access, 404 disabled or unavailable, 409 state conflict, 413 oversized document, 429 throttled and 503 service failure. Reload the current state before another decision.

For a sent quotation use share to return a new one-time-displayed token or revoke to invalidate it. The customer opens /review-quote with a fragment. POST /api/review-quote with token and action view, accept or decline. A decision consumes the link. The public response excludes internal notes, project, commission and recipient contact details. Do not log tokens. Reissue if a share response was lost.

## Follow-up commands

Use correct with the original contact id, version, kind, name and details fields to edit. The old document snapshots stay unchanged. importContacts accepts rows with a type,name,email,phone,address header and up to 100 data rows. A duplicate aborts the batch. A quote with revises set to the old ID replaces a draft, sent or rejected quotation for the same customer. Accepted quotations are protected.

POST /api/purchases accepts the personal VTpass airtime request only with provider vtpass and serviceType airtime when enabled. Use the existing PIN, session and idempotency conventions. POST /api/purchases/airtime/[id] performs status lookup only for the owner's held VTpass airtime order. Never submit a second purchase to check status.
