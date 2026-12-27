# Integration boundaries

The existing gateway, NGN and foreign account adapters, card adapters, payout, KYC, eSIM and vending controls remain separate. The release regression exercises disabled paths. Existing simulation-only commerce flows remain behind their existing checks. No external settlement, card issuance, FX, filing, SMS, WhatsApp or email delivery was verified. No test credential was promoted.

CAC preparation hands off to the official portal. The business owner supplies issued details and evidence for review. This does not issue certificates or accounts. A mail link opens the operator's client. Printed receipts attest only to manual bookkeeping entries.

Before a separate provider phase obtain the approved sandbox, scope, credentials and webhook verification material through the existing secret manager. Test signatures, retries, reconciliation, fees and reversals in isolation. Never derive a wallet credit from a books entry.

## VTpass airtime follow-up

Migration 0091_vtpass_airtime.sql registers the provider without credentials or customer funds. Only personal NGN airtime uses the live adapter. It requires VERCEL_ENV production, ENABLE_MOCKS false, VTPASS_AIRTIME live, VTPASS_API_KEY and VTPASS_SECRET_KEY, with neither KONEK_PROVIDER_DISABLED nor KONEK_PROGRAMME_REVOKED set to true. The vendor must be enabled, healthy and outside maintenance. Clear the release flag or pause the vendor to stop new submissions. Leave verification credentials available to review existing holds. Never put credentials in client variables or commits.

The app stores the Lagos timestamp and transaction UUID as the request ID inside the same database transaction as the hold. It calls the pay endpoint once. Unconfirmed outcomes stay held. An authenticated owner can requery from a pending receipt. Existing reservation recovery can requery the same ID when the scheduler is configured. CRON_SECRET was absent at initial inspection. Check the broader cron jobs before configuring automatic scheduling. The credentialed provider response and available provider float require external verification. The customer must have real wallet funds. The demo never meets this requirement.

References used for the adapter are the official VTpass documentation for [authentication](https://vtpass.com/documentation/), [request IDs](https://vtpass.com/documentation/how-to-generate-request-id/), [airtime](https://vtpass.com/documentation/mtn-airtime-vtu-api/), [requery](https://vtpass.com/documentation/re-query-services/) and [response codes](https://vtpass.com/documentation/response-codes/).
