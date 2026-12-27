# Architecture

Next.js 14 App Router and React 18 use TypeScript, Tailwind, npm, pg and ordered SQL migrations. A server session identifies the actor. The workspace header selects an organisation. Each service must verify membership. Staff sessions are separate. CSRF checks run in middleware. The personal and business apps share users, the session layer, navigation gate, ledger and service controls.

The existing wallet uses journals, entries and reservations. Commerce uses policy, role and environment checks for simulated invoices and payout runs. The new books describe external transactions, not gateway settlement. No new money movement provider is registered. See the audit for route locations and the handover document for historical context.
