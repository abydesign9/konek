# Business and unified administration review

29 December 2026 · Release based on 66c7451

## How to read the evidence

The [browser register](38-browser-checks.csv) lists 47 Business destinations and 41 Admin destinations in the pre-merge build. The local accounts included a Lagos owner, an Abuja member, a separate Personal session and a super admin. A loaded page and matching viewport width establish reachability only. Some screens had no records. The browser run did not prove every button, permission combination or hosted session.

The framework and trial controls on main changed during review. The register covers the browser build before that merge. The later database rehearsal includes the newer migrations. The test harness substitutes a private loopback PostgreSQL instance and validates its data directory in place of local socket checks. Production guards are unchanged. No buyer, provider, payroll or registration payment was submitted.

## Business

| Area | Evidence and changes | Remaining acceptance work |
|---|---|---|
| Dashboard, notifications, activity | OverviewClient requests a summary instead of directories and batch history. BusinessPerformance uses Books access, authorised roles, period comparisons, per-browser company, member and branch selections, and invoice task links. A selected branch persisted across reload. The first Books response fell from 15,243 to 1,002 decoded bytes in comparable small fixtures. | Measure hosted cold and warm percentiles. Full HR and employee landing pages, cross-device settings and record-level search are incomplete. Branch is a document filter, never a permission grant. |
| Accounts and wallet | The balance read joins ledger_accounts and account_balances without creating accounts. Missing provider balances remain unavailable. | Independently confirm pending, reserved and unsettled amounts. Verify currency-specific issuance, account ownership, FX quotes, fees and payout finality. |
| Sales, orders, quotations | Books service and document history track sources, milestones, credits and allocations. Tests include staged conversion, refunds, disputed payments and repeated requests. | Exercise every cancellation after partial fulfilment, excess receipts and reusable credit balances. General credit notes are not proof of a transferable customer balance. |
| Customers and suppliers | Contacts, assignments, imports, private files, customer statements and follow-ups have separate handlers. | Verify a complete consolidated timeline and statement after merges, credits and multiple currencies. |
| Inventory and purchasing | Items, stock checks, movements and fulfilments track SKUs, quantity and dispatch cost. Tests cover partial deliveries, returns, damage, reservations and supplier rematching. | Reconcile real opening valuations, returns after period close and adjustments for every branch. |
| Invoice Studio | Retains 15 layouts. Saved font and spacing are copied to new sales documents and buyer responses. History identifies receipt, method, date, actor role and balance. Applied deposit is part of net paid. Browser print yielded five A4 pages with each of 35 distinct lines once. | Test each layout, browser and currency with long documents, verified collection accounts, replacements and buyer PDF equivalence. An issued invoice can include payments recorded outside this platform. |
| Expenses, analytics, reports | Document costs, split allocations, budgets, commissions and recognition use existing Books calculations. Dashboard compares document dates and current document state. | Period comparisons are not closed-period ledger snapshots. Verify statutory tax rules, accrued commissions, credit carry-forward and financial statement tie-outs. |
| People, payroll, approvals, bulk payments | Workforce history, compensation, pay cycles, payees and attempts exist. Payroll batches, provider outcomes and reconciliation include lab-only controls. | Verify bank matches, approver line details, independent monthly payslips, Word, legacy spreadsheets and scanned document review. No proof of live disbursement. |
| Cards and reconciliation | Card service, expense matching and cost-centre controls are distinct from Personal. Tests cover closed-card state and imported settlement matching. | Issuer funding, replacement, termination, disputes, departmental enforcement and full Personal parity require separate acceptance. |
| CAC and identity | Assisted registration stores case answers, captured pricing, supporting evidence and assignment history. Route tests cover staff separation, reassignment, revoked officer access and catalogue permissions. | Verify official registry responses, date-effective fee schedules, every replacement request and independent bank activation. |
| Staff benefits, recurring, campaigns, vendors | Pages and scoped reports checked. Delivered spend now excludes failed and pending items in batches created this month. | Confirm real delivery receipts and schedules only with approved non-production providers. |
| Settings, security, organisation, API and billing | Workspace separation, draft ownership, independent logout, member role filtering and session checks exercised. Trial offers and subscriptions use the synthetic lab. | Verify each role and deep link, signed-in hosted sessions, client API expiry and billed subscriptions independently. |

## One unified Admin

| Module | Evidence | Outstanding |
|---|---|---|
| Dashboard | Sales comparison uses an immediately preceding interval of equal duration. | Custom dates, timezone boundaries and historical snapshots. |
| Transactions | Transaction and operations routes load. | Settlement, provider evidence, reversal and dispute lifecycle. |
| Revenue | Gross fees and delivery comparisons are distinct from product sales. | Provider costs, versioned fee attribution, refunds and net earnings. |
| Product sales | Independent product ranking, failures and volume. | Verify returns and discounts against underlying documents. |
| Finance | Reconciliation and finance views exist. | Prove liability, reservation and settlement tie-outs against providers. |
| Customers | Both scopes and approvals are accessible in one console. | Exercise all lifecycle restrictions with permitted roles. |
| Businesses | KYB, company review and operations screens exist. | Confirm all distribution exceptions and account-opening handoffs. |
| CAC | Staff checks, evidence access and history tests. | Verify officer permissions across every document and amendment. |
| Agents | Programme, network and performance screens load. | Reconcile eligible commissions and settlement reversals. |
| Support | Ticket workspace and statistics screens load. | Match SLA clocks, conversations and reopened ticket counts. |
| Roles | Session and revocation tests exist. | Confirm every permission change across active sessions. |
| Marketing | Pages, promotions and notification tools load. | Verify audience approval, publication lifecycle and delivery analytics without sending to customers. |
| Release controls | Existing programme guards remain in force. | Test all real adapters in provider sandboxes before release. |
| Audit | Immutable action history and review tests cover selected paths. | Verify before and after values and accountable actor for every privileged mutation. |

## References used for workflow review

The supplied FedaCash references informed the task links and invoice settings. Public references include [FedaCash](https://www.fedacash.com/about), [Prospa](https://getprospa.com/help/), [Bumpa POS](https://support.getbumpa.com/support/solutions/articles/150000182975), [Moniepoint expense cards](https://moniepoint.com/ng/business/expense-card) and [Stripe dashboard search](https://docs.stripe.com/dashboard/search). No competitor account was accessed. No competitor balances, pricing, referrals or accounting pass indicators were imported.
