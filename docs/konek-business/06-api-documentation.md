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

## Contacts and quotations · continuation

Use the existing POST /api/business/books route with the selected workspace, signed-in session and a fresh UUID Idempotency-Key for each logical action. Reuse the key and identical body on retry. The existing 64,000-character request limit applies. GET contacts now includes revision and created_at.

- editContact requires id, kind, revision, name and the full editable contact form. Missing optional values clear those fields. A stale, archived or unavailable contact returns 409. Identity, kind and previous financial documents cannot be changed.
- importCustomers accepts rows of 1–50 customer records. It returns the first new id. Every row uses the contact validation rules. The whole transaction rolls back on a duplicate active name or invalid row. An actor and record ID are audited per imported contact. No raw contact body is added to the audit detail.
- reviseQuote accepts the current quotation id, expectedState and the new quotation form. It requires the same customer and currency and a draft, sent or rejected source. It creates a separate numbered draft linked through source. Accepted or converted offers cannot be revised. Duplication uses the existing quote command without a source.
- The sales enquiry link opens the existing user support form with topic Other. It has no external delivery or automated routing guarantee.

## Service invoice commands

The existing session-authenticated Books endpoint accepts the following commands with a workspace and an idempotency key. The caller must have editor access in a writable organisation.

- schedule takes id, first, optional end, and frequency of weekly, monthly, quarterly, yearly or custom. For custom schedules supply integer days from 1 through 365. The default is monthly for older clients.
- generate requires the exact due cycle and new invoice due date. A successful request returns the newly generated document ID. A duplicate request with the same key and body returns its original result. A new key cannot regenerate an old cycle. Pausing or stopping remains available when the customer is archived or the source is disputed.
- splitQuote takes an accepted service quotation id, due and finalDue. The deposit must be positive and below the total. The balance must fall due after the deposit. The request creates both issued documents atomically and returns the deposit ID. GET includes both children with the same source and distinct body.stage values. Existing single conversion remains available before conversion. Neither command sends money or starts an automatic debit.


## 27 December 2026 · Customer controls and assisted registration

POST /api/business/books now supports credit, reverseCredit, requestInvoice, revokeInvoice, reminders and mergeCustomer. Assignment uses contact or editContact. Restricted saveTax, clearTax, addFile and readFile use contact revision checks. POST /api/review-invoice accepts view, subscribe or unsubscribe. A private link carries its opaque token in the URL fragment. Responses use no-store. The authenticated cron tick processes eligible test reminders.

POST /api/business/apply accepts registered=false and a trading name for management access. Existing company applications continue through the original contract. GET /api/business/me reports management_only. Employee list, mutation and export routes use the narrower directory gate. POST /api/business/registration and POST /api/admin/registration share the server implementation. The customer scope is taken from x-konek-workspace. An empty object lists authorised records. Supply id to open an application. Write actions require the current revision, except start, existingProof and publish which use separate uniqueness or version controls. Actions and grants are listed in 20.

## 27 December 2026 · 0099

The existing registration POST handlers support testCheckout (applicant, exact quoted minor units, outcome, consent and revision), testDecision (verification officer after completion and any required authorisation), feedback (one rating from 1 to 5 and optional comment per resolved ticket), and ticket references on message file uploads. The protected Preview only accepts a server-generated sample. The invoice review POST accepts a testCommand on view for a signed-in eligible tester with an active link. Include a new UUID reference, integer amount, expected test balance and either a prior charge ID to reverse or null. A link alone gives no test payment authority. No live settlement endpoint was added.


## 27 December 2026 · Billing through 0101

Use the existing scoped `POST /api/business/books` session route and a unique `Idempotency-Key`. `issueMilestones` accepts an accepted service quotation ID and an ordered `plan` array with 2–12 objects. Each has a customer-visible `label` of up to 64 characters, an integer `amount` in minor units and a `due` calendar date. The result identifies the first invoice. A repeat of the same successful request returns its original ID. A conflicting key or second conversion is rejected. All children expose the parent as `source` in the workspace response. Existing `splitQuote` and `convert` remain supported.

Line `description` accepts 300 characters. Sales documents accept `customerOrder` up to 80 characters and `paymentTerms` and `deliveryTerms` up to 300 each. Only the owner can update the 180-character `footer` via `settings`. Existing private review routes return these customer-facing fields. Invoice review includes the current milestone position, count, label and quotation number when applicable. Private links still do not provide a list of sibling invoices.

The `generate` command retains its existing payload. On a blocked due cycle it can return 400 with a safe explanation and persist the reason. Editors see `generationFailures` via the existing GET. Successful corrections generate a single invoice. Stale cycles, missing sessions and permission failures do not add a failure event.

## 27 December 2026 · Billing and development checkout through 0104

The existing `/api/business/books` endpoint accepts `replaceInvoice` (original ID, corrected invoice fields and reason), `refund` (invoice ID, payment ID, positive minor units, reference, reason and explicit confirmation), `addQuoteFile` (draft ID, label, value, binary and shared booleans), `withdrawQuoteFile` and `readQuoteFile` (quotation and file IDs). Preserve the workspace header and idempotency key. A file read returns content and type after a fresh access check. The standard read returns filtered metadata, logo images by digest, refund rows, replacement links and reminder delays. Owner `settings` accepts logoPixels, ink and signer. Omit logoPixels to retain a mark or pass an empty string to remove it from future documents.

`/api/review-quote` returns explicitly shared text only. `/api/review-invoice` returns limited refund and receipt fields. Its authorised test command accepts a new reference, amount, expected balance, adapter, scenario and optional resolution or reversal target. Send `reverses: null` for new attempts. The server derives results, validates existing events under lock and returns test history separately. `/api/business/registration` accepts an adapter and scenario on `testCheckout`. No new URL, provider callback or unauthenticated write path was added.

## 28 December 2026 · Billing and sales orders through 0106

No new public route. GET and POST `/api/business/books` retain session, workspace, rate limiting and idempotent command checks. Read results include corrections, fulfilment, archive and lab capabilities. Use `saveDraft` with optional prior id and revision, `issueDraft`, `cancelInvoice` with expected state, revision and reason, `markSent` and `correctDetails` with the next correction revision, field, value and reason. `requestInvoice` can issue a read-only settled receipt or an explicit guest simulation link. `testDispatch` records a test channel and optional receipt. `importCustomers` accepts up to 250 rows and a 786432-character request. Other request limits remain unchanged.

Use `order` for standalone drafts or `createOrder` against an accepted quote. `orderStage` checks expectedState and next. `billOrder` issues the linked invoice. `purchase` accepts orderId. `fulfil` takes item, reference, kind, quantity and expected cumulative quantity. `bill` checks supplierReference and supplierTotal on linked purchases. `archiveItem` and `restoreItem` retain old history.

POST `/api/review-invoice` accepts the opaque token in the request body. Test commands use an independent guest secret or the existing authorised tester. Receipt-only views cannot accept test commands. The existing guarded cron tick can generate opted-in synthetic cycles. The existing registration publish, save and submit routes support optional personDetails in versioned forms.

Sales, quote and invoice creation and revision accept optional `salespersonId`. The server resolves the employee from the active workspace. A supplied name cannot override the assigned employee. The previous `agent` text remains available without an assignment. The expense command accepts `orderId` for Delivery and Direct cost only. The server checks order kind, state and currency and takes the project and branch from the order.

## 28 December 2026 · Operations and payroll through 0108

GET /api/business/books adds operations, subject to existing membership and role checks. POST uses the existing session, x-konek-workspace and Idempotency-Key for ordinary commands. Added stockCheck, purchaseStage, resolveReturn, reviewClaim, expenseCycle, budget, project, projectStage, proposePayee, reviewPayee, planPayment, paymentDecision, employment, employmentState, compensation, payCycle, cycleStep and cyclePay. Extended item, purchase, bill, fulfil, expense, approve, payment and reverse. addEvidence and readEvidence follow a separate authenticated path. Uploads include kind, id, expected count and base64 value. Reads require kind, id and file ID. Never log bodies. See report 25 for preconditions and test-only results.

## Business expense drafts

Use the existing signed-in `POST /api/business/books` route with `x-konek-workspace` and `Idempotency-Key`. To save a split, send `saveExpenseDraft` with the ordinary expense fields and an `allocations` array of active department or cost-centre names and integer minor amounts. The sum can be below the total. The command returns the draft ID. A draft reserves its reference and appears in the workspace document register.

To update, include the draft `id` and its latest `draft_revision` as `revision`. To submit, send the `expense` action with those fields and a complete allocation. The author can also send `discardExpenseDraft` with the ID and revision. A successful submission moves the same record to pending approval. An older revision returns 409. For an interrupted connection, repeat the identical request with its original idempotency key. Use a new key after changing the request body.

## Payroll roster and replacement cards

`payCycle` through the scoped Books route accepts `roster` for the reviewed CSV and optional `originalRoster` for the uploaded source. The original is supporting evidence. Only the reviewed roster and effective compensation are used to calculate payroll. After a successful calculation, the existing Books response exposes the retained source and submitted roster to authorised finance users in the isolated workspace. Older cycles still return their single submitted roster. Never include either roster in application logs.

The scoped Business card service keeps the card profile ID on replacement. Its `generation` increments after confirmation by the test issuer. Captured purchases carry the generation they were originally authorised against. A settled purchase's open dispute remains on that purchase. Pending authorisations and refunds must clear before replacement. A previous generation cannot start purchases. Card closure still requires outstanding disputes to be resolved.

## Business wallet statements

The Business reports page calls `GET /api/business/reports?view=statement&currency=NGN&from=2026-12-01&to=2026-12-29` through the existing workspace client. This is a session endpoint. It requires a verified business, the selected workspace header and a current owner, admin, finance or finance_viewer membership. Never pass an account ID in place of membership. The full reports view returns `canReadStatement` to control visibility. The server checks access again on each statement and download request.

- Use NGN, USD, EUR or GBP and two inclusive UTC calendar dates. The maximum window is 93 days. A malformed date or unsupported currency returns HTTP 400. Disallowed roles receive 403.
- The JSON contains currency, from, to, opening, closing and entries. Each entry contains at, reference, kind, amount and balance. References are journal IDs. All monetary fields are signed base-ten strings in minor units. Keep them as integers, including values above the JavaScript safe integer range. The statement excludes descriptions, other accounts and counterparties.
- Opening is the sum of entries before the first UTC midnight. Closing includes the entire final day. Ordering uses timestamp then entry ID. Windows over 1,000 rows return 422. Reduce the period instead of treating an incomplete list as a full statement.
- Add `format=csv` for a fresh read. The CSV includes opening, movements and closing. Text cells beginning with spreadsheet operators are escaped, including negative amounts. The preview shows the five most recent movements. Later entries may appear in a new download.
- Distribution exports remain a separate report. The CSV masks phone numbers outside the detailed finance roles, replaces raw error strings with a delivery issue label and uses the shared spreadsheet escaping routine. Both report types request private, non-cacheable responses.

These reads create no accounts, reservations, payments or provider calls. The existing subscription and invoice API credentials confer no statement access.

Print / PDF uses the statement already loaded in the browser. Choose all movements, credits or debits before preview. The filter affects the rows printed. Opening, closing and running balances always reflect the complete ledger for that wallet and period. No print data goes to a rendering service.
