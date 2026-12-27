# Database changes

0089_cac_onboarding.sql adds an encrypted, owner-specific draft in raviion_personal and a nullable brand_name on business_accounts. The prior onboarding work applied 0089 to Supabase. Verify its migration record before rollout. Legal names remain separate.

0090_business_books.sql adds a private Postgres schema with RLS and public access revoked. Config stores a company sequence, preferences and read-only state. Contacts, items, documents, payments, movements and actions use company-scoped keys. Documents hold issue-time party, template and line snapshots. Unique indexes cover conversion, stock receipt and delivery, employee month, expense reference and recurring cycle. Payments retain reversal information. Actions and stock movements reject updates and deletes. The migration grants books.manage to super_admin. No customer data is copied. Only disposable databases received 0090 in this work.

The application connection must be able to access this private schema and its RLS-protected tables. Validate the deployment role separately. Never grant direct access to anonymous or authenticated browser roles.
