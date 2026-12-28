# Calculation policy

All stored amounts use hundredths of the document currency. Inputs reject negative prices, excess precision and overpayment. Percentage multiplication uses BigInt and rounds half up to the nearest minor unit. No currencies are combined.

- Sum quantity × unit price less each line discount, then subtract overall discount. Tax applies to that net. Add delivery and other charges. A fixed or percentage deposit is a request, never a receipt.
- A ₦1,000,000 invoice requesting 70% needs ₦700,000. After that receipt ₦300,000 remains. Reversing the final instalment restores ₦300,000 due.
- Commission uses discounted line value before tax, prorated by payments over total. ₦5 million at 5% gives ₦250,000 potential and ₦175,000 earned at 70% paid. Reporting includes delivered invoices only.
- Receipt adds line cost to stock valuation. Reservation changes available quantity. Delivery consumes a rounded share of existing weighted stock value. A stock bill is excluded from non-stock costs.
- Gross profit is delivered sales including other charges before tax less stock consumed, non-stock approved bill lines and approved direct expenses. Contribution also subtracts earned commission and other ordinary expenses. ₦2m less ₦1.2m stock, ₦100k delivery, ₦100k commission and ₦50k operating expenses leaves ₦550k.
- Gross pay includes basic pay, allowances, bonus and manually entered commission. Net subtracts entered deductions. No automatic statutory calculations.
- Cash flow considers only recorded non-reversed payments. Ageing uses the UTC due date. A disputed invoice remains outstanding.

These are operating indicators. They exclude payroll from contribution, omit tax adjustments and depend on correct cost entry and project labels. Never enter one supplier invoice again as an expense. The books do not consolidate existing wallet, commerce or bank ledgers.

## Contact profile

Only issued invoices for the selected contact and currency enter totals. Outstanding equals invoice total less net recorded payment. Overdue excludes invoices due today. Delivered sales exclude tax and include direct delivery and additional customer charges. Average days to payment is the rounded mean of UTC calendar-day differences between issue and the last unreversed payment on each fully settled invoice. An empty sample has no average. Historical quotations store a deposit amount. Copies and revisions prefill this as a fixed amount and require review if the price changes.

## Staged invoices and calendar rules

For a service quote with a partial deposit, the first total equals the approved deposit. The balance is the agreed total less that amount. Each stage represents a share of service charges after line discounts, not an additional quantity delivered. The calculation splits cumulative net, tax and delivery amounts in integer minor units with half-up rounding, and allocates residual amounts to the second stage. This preserves the agreed tax amount. The overall discount and commission cap are divided once. Commission accrues against each stage's recorded collections and counts in contribution on delivery. Check applicable invoicing and tax requirements with a qualified reviewer before release.

Weekly and custom intervals use UTC calendar days. Monthly, quarterly and annual intervals preserve the first cycle's day, using the last day of a shorter month and restoring the original day later. The optional end is inclusive. Dates beyond 2099 are outside the existing document date range.


## 27 December 2026 · Customer controls and assisted registration

Outstanding equals original total minus unreversed external payments minus net credits. A credit does not add cash. Delivered pre-tax sales and potential commission are scaled from cumulative credits, with integer rounding. A price concession has no stock effect. Credit-adjusted balances are reflected in ageing and statements. Payment-duration statistics use invoices paid fully in cash.

Assisted prices use kobo. Statutory cost equals government, reservation and statutory charges. Direct cost equals partner plus processing. Where enabled, direct and payment costs pass through. Service revenue equals fixed charge plus the configured basis-point rate on statutory and passed-through amounts, less discount. Total equals statutory plus passed-through plus service revenue plus tax. Contribution equals service revenue plus passed-through less direct and payment costs. This is an internal model subject to commercial and tax review.

## 27 December 2026 · 0099

An invoice test balance starts at the real document’s outstanding amount on the isolated fixture. Subtract that tester’s simulated receipts and add linked reversals. Report a negative difference separately as excess. A 100,000,000-kobo invoice was reduced to 30,000,000 and then zero, followed by restoration of 70,000,000 after reversal. The invoice itself retained its original 100,000,000 balance. Never count test activity as settlement, sales, platform fees or a wallet credit. Registration test payments use the quoted application amount and the existing unique confirmation and refund rules.


## 27 December 2026 · Billing through 0101

For a ₦1,000,000 accepted quote with a 70% deposit, the first invoice is fixed at ₦700,000. A ₦200,000 review leaves ₦100,000 for handover. If the deposit and ₦50,000 of the review have been recorded, the open balance is ₦250,000. Reversing that partial payment restores ₦300,000 outstanding. Each receipt retains its original balance at issue.

Allocate each stage from the remaining total using integer minor units and the existing rounded portion function. Allocate net, tax, delivery and other charges by differences of cumulative amounts. Apportion original service line values after their line discounts. Carry each rounding remainder, the remaining overall discount and the remaining commission into the next split. The final invoice gets the remainder. Never tax the rounded stages a second time. Collected, credited and delivered totals are still evaluated per invoice. No wallet, settlement or journal posting occurs.

## 27 December 2026 · Billing and development checkout through 0104

All commands use integer minor units. A ₦1,000,000 invoice paid ₦700,000 has ₦300,000 open. Documenting a completed ₦25,000 return makes net receipts ₦675,000 and credits ₦25,000. The balance remains ₦300,000. A receipt cannot be refunded beyond its unreturned amount. A linked credit cannot be reversed separately. Adjusted sales, tax and commission use cumulative credits and net paid. External receipt exports retain original amounts and reports separately export refunds. Statements distinguish net paid and returned amounts.

Test balance equals the current invoice balance less confirmed test receipts plus their reversals. Pending and declined events count as zero. A later real-world recording may create a test excess. Reverse test receipts to clear it. These entries never enter Books, a wallet or the settlement ledger.

## 28 December 2026 · Billing and sales orders through 0106

Money stays in integer minor units. Only issued invoices contribute receivables. A ₦1,000,000 invoice with a 70% deposit has ₦300,000 outstanding after ₦700,000. Test balances live in separate history. An order or quotation contributes no second sale. The stock test receives three units costing 14,999 kobo in two lots, dispatches them against 30,000 kobo of sales and reports 15,001 kobo gross margin. Cumulative rounding preserves the one-kobo discount. Customer returns restore stock at allocated dispatch cost. Supplier returns use available weighted cost. Complete physical returns do not create an automatic refund. Historical earlier calendar dates are floored at zero days for the payment-duration calculation. New issue dates use UTC.

Order gross profit uses delivered sales before tax less dispatched stock net of returns, approved non-stock supplier lines, and approved delivery and direct expenses explicitly linked to this order. Order contribution subtracts earned commission. Pending and rejected claims are excluded. In a separate test a 100,000-kobo service sale with 15,000 kobo of approved delivery and 5,000 kobo commission gives 85,000 kobo gross profit and 80,000 kobo after commission. Both the order and project report agree. Unallocated overheads remain separate.

## 28 December 2026 · Operations and payroll through 0108

Track stock cost in minor units with one weighted average across locations. A transfer changes no value. For a split supplier credit, apply the difference between rounded cumulative net line amounts. Check the unpaid balance and reconcile tax separately. Do not charge imported settled cards again. Compare approved expenses by month, category and currency. Project contribution excludes capital purchases and payroll. Gross pay includes base, allowances, bonus, overtime and approved commission. Net adds the approved reimbursement after deductions and reviewed statutory amounts. Employer contributions remain separate. No statutory rate is assumed.
