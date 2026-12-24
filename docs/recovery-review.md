# Konek Phase 0 recovery review

23 December 2026 · **Static remediation complete for the supplied ZIP. Execution gate closed.**

## Sources and evidence

| Source | Recorded identity and limits |
| --- | --- |
| Supplied `konek-main (5).zip` | ZIP comment identifies `bbf67dfffb334ed25472a5970d50181c4bf6b3fe`. SHA-256 `0eea6aa770af920956ce7fb2416d4a660031995e9b20da9b6aa95699c629af2a`. The comment identifies the source claim. Git ancestry and deployment correspondence remain unverified. |
| Local checkout observed in Downloads | `main` at `747d04edd048210005589dbcf7af30c1b26dffee`. A read-only comparison found 793 HEAD/index files, zero staged changes, zero tracked worktree content changes and no unmerged index entries. Local-only artifacts included environment configuration, dependency and build directories, local data and IDE/deployment settings. Their contents were excluded. The checkout path became unavailable before export or remediation. |
| Earlier historical incident | `docs/HANDOVER.md:384` describes an earlier PostCSS compromise and names a historical fix. The local parent of HEAD also contained a PostCSS appendage. Neither the note nor a parent revision establishes a clean baseline. An independently verified clean revision and production deployment mapping remain open. |

The original ZIP remains in its owner-private Downloads directory and was left intact. A fresh copy of the source tree was created with no Git metadata, local configuration, credentials, dependencies or build outputs. Static inspection used a cleared environment and the managed sandbox, which denied socket connections. Git object and index reads used scratch metadata without loading the checkout's Git configuration, hooks, filters or converters. No package manager, application file, dependency code, original loader, deployment or database operation ran during Phase 0.

## Findings and repair

| Path | Finding | Candidate edit |
| --- | --- | --- |
| `init:30` | Long obfuscated executable content follows a routine that creates `.tmp`. Earlier offline analysis identified a remote-code loader using Ethereum lookups to discover download addresses. The eventual remote code and any actual exposure are unverified. Source references showed no dependency on the directory. | Removed `init` from the candidate. |
| `postcss.config.mjs:13` | Obfuscated executable content follows the Tailwind configuration export and can run when the build loads PostCSS. The surrounding Node module shim has no use in the Tailwind configuration. | Reconstructed the Tailwind-only configuration with the same plugin registration. |
| `package.json:6–8` | Development, build and start all invoke the compromised startup hook. | Each invokes its original Next.js command directly. Other scripts are byte-for-byte preserved. |
| Local HEAD `api.js:1`, `postcss.config.mjs:13`, `package.json:6–8` | A separate obfuscated PostCSS appendage and a one-line obfuscated `api.js` referenced by the three startup scripts. | Findings recorded for this distinct revision. The repair ZIP comes from the attached snapshot. Applying it as a replacement for local HEAD could discard legitimate differences. |

The candidate has two configuration edits, one file removal and two recovery documents. Independent byte comparison covers every other file, including migrations, routes, assets, provider adapters and the lockfile.

### Key SHA-256 values

| Path | Original ZIP | Repair candidate |
| --- | --- | --- |
| `init` | `8388e92ffc7244cbda7d997d03f5b5bfa77dedd0f4708dda1e34fc365b773fe9` | Removed |
| `postcss.config.mjs` | `988321b6b303db9b34f33147349d623ab1cb2bd8cdf35ecbb1ef38c613151e15` | `da1e5e8147fb42cbc582a60607fea0df35171ae60bd5617846c841568bbe2272` |
| `package.json` | `b9ee11583e8c399283022116c0dcc368f4defb766b0ad55c3a14bade7b82fc7b` | `556167ae900e6b38f8f60bab4256f8f89d6522d212a8f52da3da6e73e37313e8` |
| `package-lock.json` | `cb165e547a7d2194cd752842565a0b1dbdd73a1d7aeb85c8836ca6c982005ba2` | Same |

Separate local HEAD evidence digests. `api.js` SHA-256 `c03dce2a0130cf234945be691cf31f126fe9ffa40f76bc10f095f100d8dc4`. `postcss.config.mjs` SHA-256 `216a262af73bac30333137507d88b8dd0ae094deb5fdc2915ccff6250537f085`. `package.json` SHA-256 `8f50fb71076d128fd80fd711605242604257d800336fba3e4230e681ef903785`.

## Related entry points and open risks

- No tracked CI workflow, IDE task files, Git attributes, package registry override, or submodule config were found in either tree listing. Inspect hosting-side build/install overrides, source deployments, production environment inheritance and CI settings independently. Project-local settings and cached outputs were excluded.
- Next config loads `next-pwa`. The supplied worker handles push display and notification navigation. Generated service workers and build outputs require later review in a fresh environment. Tailwind, TypeScript, ESLint and Vitest configs and the middleware's inline-script handling were included in the static sweep.
- Vercel schedules `/api/keepalive` and `/api/cron/tick`. Keepalive GET accepts requests when its secret is unset. Cron can replay webhooks, process recurring instructions and run recovery jobs. Existing schedules and routes were preserved. Keep them disconnected from live providers and data during recovery.
- Migration, reconciliation, local Postgres, cron, seed, provisioning, wallet funding and sync scripts were inventoried for imports and operational effects. The provisioning helper has an unsafe hardcoded PIN fallback. The seed script can remove and recreate its demo ledger entries. Both require scoped review. The `sync` and `update` commands can push, pull, install or migrate and are excluded from recovery. Historical SQL and financial records were not modified.
- The ZIP lockfile is v3 with 851 dependency entries plus the root. Registry URLs and integrity fields are present. Ten packages declare lifecycle scripts, including platform-specific embedded PostgreSQL packages, `fsevents` and `unrs-resolver`. This is lockfile metadata review. Dependency code, dependency advisories, runtime behavior and clean install have not been verified. Review any lifecycle exception individually.
- The accompanying external checker verifies the exact ZIP digest, archive structure, startup scripts, PostCSS configuration, lockfile policy, lifecycle inventory and common credential patterns. Pattern matches only identify paths and lines. A passing scan cannot establish absence of secrets or executable compromise. Compare against trusted source and review fixtures, unsafe defaults, host configuration and deployment evidence independently.

## Owner and independent reviewer checklist

- [ ] Freeze auto-deploys, new transactions and new identity uploads from affected revisions. Preserve independently hosted support, authenticated callbacks and reconciliation for existing obligations. Record the decision and verify its effect.
- [ ] Secure the original ZIP, local checkout evidence, revisions, deployment IDs, UTC incident timeline, and build, access and audit logs off the affected machine. Determine which laptops, CI jobs and deployments built or used the flagged revisions. Isolate affected systems and preserve evidence before cleanup.
- [ ] From a trusted machine, revoke exposed access and rotate repo, hosting, DB, admin/session, webhook and provider credentials. Invalidate affected sessions and review privileged access. Coordinate encryption-key rotation and data recovery with the data owner so existing records remain readable.
- [ ] Review access and egress logs, financial movements and possible customer or identity-data exposure. Reconcile pending obligations and assess notification duties with the appropriate owners. External containment and exposure remain unverified.
- [ ] Establish a clean reference from independent evidence and reconcile it against the chosen source and repair. Confirm the intended branch/revision and exact deployment mapping. If local HEAD is the target, restore its read-only availability and prepare a separate repair from that tree.
- [ ] Independently inspect the exact candidate ZIP digest, sanitized change summary, entry points, dependencies/lifecycle scripts, source and CI/deployment settings. Document unresolved findings and the disposition of any suspicious files before clearance.
- [ ] Record the exact fresh test sandbox, reviewed toolchain, synthetic dataset, local throwaway PostgreSQL, reviewed dependency source, isolated cache and controls that prevent access to production networks, keys and accounts. Require express human clearance for **both the exact candidate digest or reviewed commit and the named isolated test environment** before installation or execution. Keep approvals with the incident record.
- [ ] Restore from a reviewed release revision on trusted machines only after build and regression evidence, finance reconciliation and owner sign-off. Release services independently. Never restore a flagged source tree, cached build or suspect secret as rollback.
