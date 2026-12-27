# Verification report

Local tests used synthetic accounts, Next.js 14.2.35 and disposable PostgreSQL. No production service or third-party settlement was used. The starting checkout included previously staged registration work.

|Check|Starting point|Review branch|
|---|---|---|
|TypeScript and Next lint|Pass|Pass, no lint warnings|
|Unit tests|286 passed|288 passed in 57 files|
|Database integration|139 passed|146 passed in 33 files|
|Production-mode build|Pass|Pass with BUSINESS_BOOKS enabled and payment providers disabled|
|Personal route inventory|Existing script|71 route checks at 390 and 1440 px. 68 successful page responses. Two nonexistent resource IDs and disabled mock checkout returned expected 404s.|
|Business registration|Carried work|Synthetic applicant accepted for pending review after draft and handoff steps|
|Business books|Absent|Mobile customer, service, quotation, separate buyer acceptance, conversion, 70% payment, numbered receipt, desktop PDF and statement after reload|
|Staff|Existing services|Synthetic operator enrollment required approval, rejected premature verification, accepted the valid factor, opened Sales overview, paused a test business and rejected self-restoration|

## Reproduction and limits

Run npm run check for type checks, lint and non-integration Vitest cases. In an isolated cluster run the migration runner and execute Vitest with file parallelism disabled for integration files. Use only the konek_synthetic database and konek_fixture user. The environment did not provide Unix sockets. For the full run temporary test copies replaced the socket-only network check with a loopback check constrained to 127.0.0.1, port 5759 and a loopback-only listener, retaining user and database guards. The lab configured education, invoices and payroll as internal only in the disposable cluster. No production controls or existing repository guard conditions were changed for the harness. The separate browser server used ENABLE_MOCKS=false, KONEK_PROVIDER_DISABLED=true and KONEK_PROGRAMME_REVOKED=true. The staff review used a second disposable database.

Run scripts/check_business_registration.py on an eligible synthetic account without a company. Use scripts/check_business_books.py with an empty verified business, default numbering and one owner. Run scripts/check_customer_v7.py against a separate synthetic account. Each script uses localhost with V7_PORT, V7_TEST_EMAIL, V7_TEST_PASSWORD and V7_CHROMIUM. No credentials are included. Staff testing used an ephemeral local fixture for the operator decision, not Supabase staff access.

The nine focused cases are in src/lib/books/math.test.ts and books.integration.test.ts. They cover money rounding, deposit and payroll validation, conversion, replay, reversal, ageing, historical receipt balances, stock costing, project contribution, service cycles, inactive employees, access controls, private quotation decisions and organisation isolation. They are included in the totals above.

No unresolved baseline or new failures in these suites. This does not establish production interoperability. PDF generation and visibility were exercised, without an exhaustive visual comparison of every template. No live browser comparison of deployed customer or staff data, formal accessibility audit, stress test, bank reconciliation or complete walkthrough of all ten workflows was performed.
