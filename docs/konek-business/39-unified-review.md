# Unified Admin and Business review

29 December 2026 · Base commit 479786e

[Route register](39-admin-business-checks.csv) · [Prior workflow inventory and outstanding work](38-operations-review.md)

## What changed

| Area | Behaviour | Boundary |
|---|---|---|
| Finance | Personal and Business wallet balances are derived from ledger entries by owner type and currency. The dashboard compares each wallet with its cached balance and shows the absolute discrepancy, held funds and oldest hold. | Internal checks cannot prove settlement at the bank. |
| Transactions | Expand an NGN spend order to see its transaction journal, reservation amounts, settlement or release journal references and status events. | External provider evidence, disputes and reversals remain separate. |
| Business performance | NGN batches created this month have separate counts for pending items, failures and unmatched deliveries. Rankings use only delivered items linked to a delivered transaction by transaction ID, currency, company and exact batch item key. Businesses with identical names stay separate. | The window uses batch creation time. It does not measure bank settlement dates. |
| Agents | NGN commissions and float exclude other currencies. Rankings group by agent ID. | Foreign currency settlements require their own reconciliation. |
| Support | Dashboard counts link to the corresponding queues. Unresolved includes open, assigned and waiting. SLA breaches sort by oldest deadline. Queue pages contain up to 50 tickets. Stale responses cannot overwrite a newer selection. | SLA calculations use recorded due dates. No outbound provider delivery was exercised. |
| Audit | Resolve and close lock the ticket and commit status, actor, before and after values and timeline together. Simultaneous close requests produce one transition. | This evidence applies to these transitions only. |
| Sales and inventory | When the remainder is cancelled, the invoice leaves outstanding dispatch tasks. Staff with the required permissions can record physical returns up to dispatched quantity less prior returns. | Physical returns do not create a refund or credit. Undelivered units earn no revenue. |

## Verification boundaries

The browser register covers 41 Admin destinations including staff sign-in and both approval scopes, plus 47 Business destinations including Books queries. It records HTTP status, destination, first heading and document width. A successful route check does not exercise every button or verify visual parity. Local Chromium used synthetic PostgreSQL fixtures with a password and authenticator challenge for staff and separate seeded Business and Personal sessions.

The local browser build used the available Next 14 and React 18 dependencies. The proxy was mounted as middleware in that copy. The local edge runtime cannot import Node crypto, so the local compatibility copy denies all prelaunch preview requests. The repository retains the unmodified tester gate. Production uses the repository framework versions. PostgreSQL ran in isolated local clusters. The integration copy required the specific loopback host, port, database, role and data directory in place of a Unix socket. No fixture guard changes are included in this release.

The local walkthrough checked company draft isolation, saved branch and date range, a dashboard task link, period comparison, invoice deposit history, a five-page PDF with 35 distinct lines exactly once, support breach filtering, opening a conversation, returning one unit after a partial cancellation, independent Business logout and denial of Finance and transaction access to a support account. The integration suite covers duplicate closes, ledger separation, cancellations and over-returns. No real funds or live fulfilment were used.

## Read-only production checks

The production migration register already included 0131 and the contact table had row-level security enabled. No production DDL was needed. Four wallet currencies were present. No ledger-to-cache discrepancies, reservation currency mismatches, orphaned dispatch closures, unknown ticket states, tickets without users or unmatched agent commission sources appeared in the queries. These are point-in-time checks.

Three historic bulk deliveries matched transaction, currency, owner and batch key but lacked the company field in the transaction recipient. They predate the reporting month. No historical records were rewritten. Confirm original business ownership against independent evidence before any attribution repair.

## Remaining release work

Keep one Admin portal and independent customer sessions. The earlier inventory remains open outside the changes above. In particular, the review does not certify provider costs and fee histories, chargebacks, every KYB or CAC officer action, customer restrictions, marketing audience approvals, live delivery receipts, cross-role session revocation on every route, every payroll import and uncertain outcome, FX and card issuance, or authenticated hosted sessions. CAC intake and card recovery remained gated in the browser test. Payment and provider release flags are unchanged.
