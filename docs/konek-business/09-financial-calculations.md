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
