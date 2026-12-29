# People, payroll and unified Admin

29 December 2026 · GitHub base 2b053d8

## How to use the changes

In Business → People, select a name by touch, mouse or keyboard. The profile shows status, date added, department, phone and network. Owners and Business admins can edit it. Employment and pay links to the exact employee for authorised payroll users. An unknown employee ID produces a warning instead of selecting a different person. Directory membership does not grant login access or change bank details.

Existing phone numbers in an import update the corresponding directory record. Duplicates in one upload are rejected. An individual profile edit cannot take another employee’s number. Reload before retrying a stale edit. Records with dependent history may require deactivation instead of removal.

The directory now returns management and payroll capabilities without an additional browser request for the company profile. Mutations still check server permissions. Employee changes and audit events commit together. Unified Admin → Audit trail → Business shows status changes and edited field names without exposing phone values.

## Local Business checks

All nine roles used separate synthetic sessions against the same populated company. All opened an employee profile. The owner also selected between companies. Each management role edited a department, reloaded, rejected a stale write, exported the directory, created a second record, deactivated, reactivated and removed it. Each other role was denied creation, update and removal. An additional owner run imported two employees, opened a non-first employee in payroll and checked a missing ID.

| Role | Directory changes | Employment and pay link | Books read | Statements | API key list |
|---|---|---|---|---|---|
| Owner | Yes | Yes | Yes | Yes | Yes |
| Admin | Yes | No | Yes | Yes | Yes |
| Finance | No | Yes | Yes | Yes | No |
| Finance viewer | No | No | Yes | Yes | No |
| HR | No | No | No | No | No |
| Marketing | No | No | No | No | No |
| Viewer | No | No | No | No | No |
| Preparer | No | No | Yes | No | No |
| Approver | No | No | Yes | No | No |

Statements were requested in NGN, GBP, EUR and USD. Account, team and general report reads were also tested. A successful read does not establish that an account was issued or an external transfer settled.

## Local Admin checks

The [access register](40-admin-role-checks.csv) records authenticated GET requests against each role’s database grants. Each staff session used the normal password and authenticator challenge. The CAC page was opened for staff with CAC grants. The super admin also located an employee status transition in Business audit history.

## Limits

615 automated tests passed in 121 files on 8f1cd12 plus this work. The two subsequent UI file changes were checked separately. The [route register](39-admin-business-checks.csv) was rechecked for 88 destinations on the employee build. The migration runner applied 132 migrations to an isolated local database and found no pending work on the repeat run. This release adds no schema changes. The integration copy required a specific isolated database, role, loopback address, port and data directory in place of a local Unix socket. No such changes are in the deployed code.

The local browser used the available Next 14 compatibility build, with the proxy mounted as middleware and all prelaunch preview requests denied. The deployed application retains the repository proxy and tester gate. See the [earlier workflow register](39-unified-review.md) for remaining limitations. These results cover the specified scenarios, not every possible combination of account state, role, workflow and device. No production customer data was edited. No real payment, card issuance, payroll payout or vending request was submitted.
