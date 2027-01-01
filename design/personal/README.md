# Raviion Personal wallet review

Run `python3 -I -S design/personal/build.py` from the repository root. Open the generated Raviion-Four-Wallets.html in a browser. Use fictional data only. The walkthrough runs locally, keeps changes in memory and uses 1234 for offline approval.

Open Home, Wallets or Send abroad. The direct review addresses end with #/home, #/wallet, #/international, #/convert, #/request-payment and #/wallet/history. The statement fixtures use December 2026.

## Editing

- Front.js contains the four wallet choices, test balances, funding, receiving and statements.
- Money.js handles requests, cross-currency quotes, review, PIN and simulated ledger movements. Local.js contains the domestic naira flow.
- front.css contains the component styles. frame.js manages navigation, session state and offline exports.
- runtime.html is a generated shell with the existing compiled UI components and embedded resources. Rebuild after changing the source files. Do not serve the runtime template directly.

## Scope and checks

The review supports GBP, USD, EUR and NGN in twelve ordered pairs. Rates and fees are test terms. Foreign wallet funding uses conversion. Receiving account approval is separate from wallet availability. Local bank withdrawals remain NGN only.

The isolated browser checked each conversion pair, one conversion through its receipt, a GBP to USD bank transfer through the tracking screen, a euro request through payer review, and four currency options on home, wallets, add money and statements. These are offline checks. The server still enforces its own currency, provider and eligibility rules. Further work requires integrating the UI with authenticated pricing, handling each approved corridor and verifying settlement and reversals. No real bank instructions or transactions are provided by this preview.
