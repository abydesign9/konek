# Raviion V2 engineering progress • 1 January 2027

Owner approved GitHub publication, staging in konek and release of verified phases in konekapp. No authorisation to transact during tests.

## Phase 1

Merged wallet and consumer checkout work 31cec949 with marketing revision fe5c866b in 586ee957. GitHub comparison showed 29 Phase 1 files and retained the other branch's 110 changed paths. No database migration or provider activation in the release. Existing Business and Admin access paths retained.

The isolated Phase 1 run passed 398 unit and 263 integration tests, TypeScript, ESLint and the webpack build. Synthetic signed-in captures covered seven screens at seven widths. This evidence predates the marketing merge. The combined staging deployment dpl_98KtrzPrEt4UesVMM5Mmn5szkwYr built successfully. Public entry, pricing, login and wallet returned 200. Personal demo returned 404 with private, no-store caching. No signed-in production claims.

Production deployment dpl_C9UCo9jU445chPRKjKVzM6FtEiEb reached READY on konekapp.vercel.app at 586ee957. Home, pricing and login returned 200. Anonymous statement requests returned 401 and Personal demo returned 404. Both API responses were private and no-store. Previous deployment dpl_EGkqMDUURBzzd53su1EBCU9PdvaU is the rollback reference.

## Phase 2 • Residence selection only

PersonalAccess uses a searchable ISO 3166-1 list of 249 codes with English CLDR labels. The existing server pilot remains Nigeria only. Kept the marketing Link change. No changes to account records, verification or provider policy.

Ten intake and residence tests passed. Offline Chromium exercised the isolated React component at 320, 360, 390, 430, 768, 1024 and 1440 pixels. Ghana led to the unavailable state. An empty result disabled selection. A changed query cleared the country. Nigeria and education invoked the expected callback. These checks do not establish full application layout or email delivery.

Next, connect progressive name, international phone, email, residence, password and consent steps. The email signup path currently leaves phone null. Keep unverified numbers separate from login and recovery identity. Test challenges, retries, consent, setup and recovery against synthetic accounts before promotion. Phases 3 through 10 remain open.
