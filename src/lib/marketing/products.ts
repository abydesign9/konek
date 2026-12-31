export type Product = {
  slug: string
  name: string
  headline: string
  intro: string
  panel: string
  value: string
  rows: [string,string][]
  story: string
  body: string
  benefits: [string,string][]
  question: string
  answer: string
  related: string[]
}

export const personal: Product[] = [
  {
    "slug": "transfers",
    "name": "Send money",
    "headline": "Closer to home, even from the UK.",
    "intro": "Plan family support in pounds or naira. Start with what they need at home and see what it means for your budget in the UK.",
    "panel": "Family support",
    "value": "GBP to NGN",
    "rows": [
      [
        "From",
        "United Kingdom"
      ],
      [
        "To",
        "Nigeria"
      ],
      [
        "Purpose",
        "Family support"
      ]
    ],
    "story": "Start with the school bill",
    "body": "When the school sends a bill in naira, that’s the number that matters. A reverse estimate works back to pounds so you can plan for the whole amount.",
    "benefits": [
      [
        "Two ways to start",
        "Enter pounds or naira in the calculator."
      ],
      [
        "The cost in pounds",
        "See the rate and fee beside the total when a quote is available."
      ],
      [
        "A fresh price",
        "An expired estimate needs a new quote before you can continue."
      ]
    ],
    "question": "Can I send the amount shown here?",
    "answer": "The calculator is for test estimates. It cannot send money or reserve an exchange rate.",
    "related": [
      "wallets",
      "local",
      "education"
    ]
  },
  {
    "slug": "wallets",
    "name": "Multi-currency wallets",
    "headline": "Different currencies. One home.",
    "intro": "Keep everyday spending in naira separate from funds for a trip or an international invoice. Follow each balance in its own currency.",
    "panel": "My wallets",
    "value": "₦248,600",
    "rows": [
      [
        "Nigerian naira",
        "NGN"
      ],
      [
        "US dollar",
        "USD"
      ],
      [
        "Pound sterling",
        "GBP"
      ]
    ],
    "story": "A travel budget that stays separate",
    "body": "Set aside travel money and keep an eye on what remains for bills at home. The currency view helps you tell the two apart without adding unlike amounts together.",
    "benefits": [
      [
        "Your own view",
        "Switch between currencies to see individual balances."
      ],
      [
        "Available money",
        "Distinguish pending activity from funds available to spend."
      ],
      [
        "Trace a payment",
        "Follow the date and reference back to the original entry."
      ]
    ],
    "question": "Does every wallet include receiving details?",
    "answer": "No. A balance and a receiving account are separate services. Eligibility depends on your account and currency.",
    "related": [
      "receive",
      "exchange",
      "cards"
    ]
  },
  {
    "slug": "cards",
    "name": "Virtual cards",
    "headline": "A card for your online life.",
    "intro": "Put subscriptions, creative tools and online orders on a separate spending budget. Keep your card controls within reach.",
    "panel": "Card settings",
    "value": "Virtual card",
    "rows": [
      [
        "Spending limit",
        "Monthly"
      ],
      [
        "Online payments",
        "Managed"
      ],
      [
        "Card controls",
        "Freeze"
      ]
    ],
    "story": "Keep renewals in sight",
    "body": "A software subscription can renew on the same day as a music plan. A dedicated card makes those charges easier to spot and budget for.",
    "benefits": [
      [
        "Separate spending",
        "Keep your online purchases together."
      ],
      [
        "Limit your exposure",
        "Set a spending limit that leaves room for planned renewals."
      ],
      [
        "A quick response",
        "Freeze a card while you investigate unfamiliar activity."
      ]
    ],
    "question": "Does freezing a card end a subscription?",
    "answer": "No. Cancel the subscription with the merchant and keep its confirmation for your records.",
    "related": [
      "wallets",
      "exchange",
      "bills"
    ]
  },
  {
    "slug": "bills",
    "name": "Bills and top-ups",
    "headline": "The bills that keep home running.",
    "intro": "Find the right service for a prepaid meter, a family phone or the TV package everyone wants to watch. Keep references together for next time.",
    "panel": "Home services",
    "value": "My bills",
    "rows": [
      [
        "Electricity",
        "Prepaid"
      ],
      [
        "Mobile data",
        "Monthly"
      ],
      [
        "Television",
        "Renewal"
      ]
    ],
    "story": "A receipt you can find again",
    "body": "A household bill often needs a second look. A meter token, a decoder renewal and a phone bundle each have a different reference worth keeping.",
    "benefits": [
      [
        "For your phone",
        "Choose airtime or a data allowance."
      ],
      [
        "For your home",
        "Separate the meter, broadband and TV accounts."
      ],
      [
        "For your records",
        "Find the right reference before contacting support."
      ]
    ],
    "question": "What if a bill still shows as pending?",
    "answer": "Keep the payment reference and contact support before repeating the order.",
    "related": [
      "electricity",
      "data",
      "tv"
    ]
  },
  {
    "slug": "education",
    "name": "Education payments",
    "headline": "From application to graduation.",
    "intro": "Plan tuition, application fees and accommodation around each school deadline. Keep student details with the fee they belong to.",
    "panel": "School fees",
    "value": "Tuition",
    "rows": [
      [
        "Student ID",
        "••• 024"
      ],
      [
        "Study period",
        "Term 2"
      ],
      [
        "Document",
        "Fee notice"
      ]
    ],
    "story": "When family helps with tuition",
    "body": "A parent can work from the same fee notice as the student. The institution, term and student reference tell both people what the money is for.",
    "benefits": [
      [
        "Applications",
        "Separate the application fee from later tuition."
      ],
      [
        "Accommodation",
        "Keep housing costs tied to the correct reference."
      ],
      [
        "School records",
        "Pair the fee notice with evidence for the bursary."
      ]
    ],
    "question": "Does a payment receipt mean the school has credited my record?",
    "answer": "Only the institution can confirm allocation to the student account. A receipt alone cannot confirm admission or a visa.",
    "related": [
      "exams",
      "transfers",
      "esim"
    ]
  },
  {
    "slug": "esim",
    "name": "Travel eSIM",
    "headline": "Touch down with a data plan.",
    "intro": "Compare destinations, data and validity before your flight. Plan the first call home while there’s still Wi-Fi at the gate.",
    "panel": "Travel data",
    "value": "10 GB",
    "rows": [
      [
        "Coverage",
        "Regional"
      ],
      [
        "Validity",
        "30 days"
      ],
      [
        "Device",
        "eSIM ready"
      ]
    ],
    "story": "One trip, several stops",
    "body": "A week in one city and a route through several countries call for different plans. See which destinations a regional option covers before you choose.",
    "benefits": [
      [
        "One country",
        "Focus on the local allowance for a short stay."
      ],
      [
        "Several stops",
        "Compare a regional package with separate plans."
      ],
      [
        "Your own phone",
        "Check the exact handset model and network lock."
      ]
    ],
    "question": "When does a plan start?",
    "answer": "Some plans start at installation and others at the first connection. The start rule belongs to the plan you select.",
    "related": [
      "data",
      "top-ups",
      "cards"
    ]
  },
  {
    "slug": "receive",
    "name": "Receive money",
    "headline": "Give every client payment a reference.",
    "intro": "Keep the currency, approved receiving details and invoice reference together when you work with clients abroad.",
    "panel": "Incoming payments",
    "value": "USD",
    "rows": [
      [
        "Client",
        "Studio West"
      ],
      [
        "Reference",
        "INV 104"
      ],
      [
        "Status",
        "Awaiting funds"
      ]
    ],
    "story": "From final edit to final payment",
    "body": "When the same client pays for two different projects, the reference tells you which invoice to close. Keep the other one open until its payment arrives.",
    "benefits": [
      [
        "Currency first",
        "Agree the invoice currency before work starts."
      ],
      [
        "A clear reference",
        "Match each project to its own invoice."
      ],
      [
        "A reliable record",
        "Use credited wallet activity to confirm receipt."
      ]
    ],
    "question": "Can I send my PIN to someone who wants to pay me?",
    "answer": "No. Share only the receiving details issued for that currency. Keep security codes and passwords private.",
    "related": [
      "wallets",
      "exchange",
      "local"
    ]
  },
  {
    "slug": "exchange",
    "name": "Currency exchange",
    "headline": "See both sides of a conversion.",
    "intro": "Compare the balance you’re using with the currency you need. Read the fee and the amount after conversion together.",
    "panel": "Currency exchange",
    "value": "GBP to NGN",
    "rows": [
      [
        "From",
        "GBP wallet"
      ],
      [
        "Into",
        "NGN wallet"
      ],
      [
        "Rate",
        "At quotation"
      ]
    ],
    "story": "Budget for the amount you need",
    "body": "Planning a naira bill with income in pounds starts with the amount due. What matters is the balance left after conversion and any charges.",
    "benefits": [
      [
        "Clear direction",
        "Keep the source and destination in view."
      ],
      [
        "Total cost",
        "Compare the fee alongside the amount received."
      ],
      [
        "Quote timing",
        "Check the latest terms when a quote expires."
      ]
    ],
    "question": "Is the family transfer estimate a wallet exchange rate?",
    "answer": "No. A family transfer and a wallet conversion have separate terms. Use the quote for the service you choose.",
    "related": [
      "wallets",
      "transfers",
      "receive"
    ]
  },
  {
    "slug": "local",
    "name": "Local transfers",
    "headline": "Rent, shared bills and the people you pay often.",
    "intro": "Plan a naira transfer with the bank, recipient name and payment description in one place.",
    "panel": "Local transfer",
    "value": "₦65,000",
    "rows": [
      [
        "Recipient",
        "Ada O."
      ],
      [
        "Description",
        "June rent"
      ],
      [
        "Stage",
        "Review"
      ]
    ],
    "story": "A rent payment with a name and a month",
    "body": "A clear description makes it easier to settle a question weeks later. Find the month, amount and reference in the same record.",
    "benefits": [
      [
        "Recipient details",
        "Compare the account name with the person you intend to pay."
      ],
      [
        "Your total",
        "Review the amount and fee before confirmation."
      ],
      [
        "Follow-up",
        "Use the reference to check a pending transfer."
      ]
    ],
    "question": "What if the account name looks wrong?",
    "answer": "Stop and confirm the details with the recipient through a channel you already trust.",
    "related": [
      "bills",
      "wallets",
      "transfers"
    ]
  },
  {
    "slug": "top-ups",
    "name": "International top-ups",
    "headline": "Keep a familiar number connected abroad.",
    "intro": "Choose airtime or data for a friend or relative overseas. Compare the local value with your own cost before deciding.",
    "panel": "Global recharge",
    "value": "Airtime",
    "rows": [
      [
        "Country code",
        "+233"
      ],
      [
        "Recipient",
        "••• 875"
      ],
      [
        "Value",
        "Local currency"
      ]
    ],
    "story": "A call home on a familiar line",
    "body": "When someone changes networks but keeps their number, the prefix alone can be misleading. A separate network check helps you select the right recharge.",
    "benefits": [
      [
        "Destination",
        "Use the international prefix and local number."
      ],
      [
        "Recharge type",
        "Separate call credit from a data bundle."
      ],
      [
        "Local value",
        "Compare what arrives with the total you would pay."
      ]
    ],
    "question": "Can a recharge always be reversed?",
    "answer": "No. Confirm the recipient and network carefully before ordering. A completed top-up may be final.",
    "related": [
      "airtime",
      "data",
      "esim"
    ]
  },
  {
    "slug": "airtime",
    "name": "Airtime",
    "headline": "A little more time to talk.",
    "intro": "Choose call credit for your own line or a family member’s number. Keep the amount and mobile network together at review.",
    "panel": "Airtime",
    "value": "₦2,000",
    "rows": [
      [
        "For",
        "Family"
      ],
      [
        "Mobile",
        "••• 420"
      ],
      [
        "Type",
        "Call credit"
      ]
    ],
    "story": "A recharge for someone else",
    "body": "A parent’s line and your own can use different networks. Pairing the number with the network gives you one last chance to catch a mix-up.",
    "benefits": [
      [
        "Your line",
        "Keep a regular recharge easy to recognise."
      ],
      [
        "Another number",
        "Check the recipient before choosing a value."
      ],
      [
        "Order status",
        "See which reference belongs to each line."
      ]
    ],
    "question": "Is airtime the same as mobile data?",
    "answer": "Airtime adds credit to a mobile line. A data bundle has a specific allowance and validity period.",
    "related": [
      "data",
      "top-ups",
      "bills"
    ]
  },
  {
    "slug": "data",
    "name": "Mobile data",
    "headline": "Enough data for the way you use your phone.",
    "intro": "Compare allowance and expiry side by side, from a day of maps to a month of video calls.",
    "panel": "Mobile data",
    "value": "5 GB",
    "rows": [
      [
        "Line",
        "••• 281"
      ],
      [
        "Validity",
        "30 days"
      ],
      [
        "Bundle",
        "Monthly"
      ]
    ],
    "story": "A week of work away from Wi-Fi",
    "body": "A large bundle that expires tomorrow may be less useful than a smaller one that lasts the week. Compare the time window as closely as the price.",
    "benefits": [
      [
        "Daily access",
        "Plan for a short gap in coverage."
      ],
      [
        "Weekly plans",
        "Match the allowance to the days you’ll be away."
      ],
      [
        "Monthly use",
        "Compare regular bundles for your main line."
      ]
    ],
    "question": "Will unused data roll over?",
    "answer": "That depends on the network and bundle terms. Check the expiry and renewal conditions for your selected plan.",
    "related": [
      "airtime",
      "internet",
      "esim"
    ]
  },
  {
    "slug": "electricity",
    "name": "Electricity",
    "headline": "Keep the lights on at home.",
    "intro": "Bring your electricity provider, meter number and recharge reference together. Find the token when you’re back at the meter.",
    "panel": "Electricity",
    "value": "Prepaid",
    "rows": [
      [
        "Meter",
        "••• 3902"
      ],
      [
        "Account",
        "Home"
      ],
      [
        "Token",
        "After fulfilment"
      ]
    ],
    "story": "Buy at work, enter it at home",
    "body": "The person paying for power may be miles from the meter. A clear receipt gives them the reference to follow up and a place to find a prepaid token once issued.",
    "benefits": [
      [
        "Meter type",
        "Choose prepaid or postpaid before entering details."
      ],
      [
        "Supply address",
        "Check the returned customer details against the property."
      ],
      [
        "Token history",
        "Look up the receipt for the right meter."
      ]
    ],
    "question": "Do postpaid accounts get a token?",
    "answer": "Postpaid payments go towards a bill. Prepaid meters use a recharge token where the provider requires one.",
    "related": [
      "tv",
      "internet",
      "bills"
    ]
  },
  {
    "slug": "tv",
    "name": "Television",
    "headline": "Know what you’re renewing before match day.",
    "intro": "Match the smartcard to the household, compare the package and keep the renewal reference for the next billing cycle.",
    "panel": "TV subscription",
    "value": "Family plan",
    "rows": [
      [
        "Smartcard",
        "••• 614"
      ],
      [
        "Cycle",
        "Monthly"
      ],
      [
        "Action",
        "Renewal"
      ]
    ],
    "story": "Two decoders, two different homes",
    "body": "When you handle subscriptions for more than one address, it’s easy to pick the wrong decoder. The smartcard number gives each renewal a clear destination.",
    "benefits": [
      [
        "Account match",
        "Review the subscriber name for the decoder."
      ],
      [
        "Package choice",
        "Compare package details before renewal."
      ],
      [
        "Renewal history",
        "Find previous references for the same household."
      ]
    ],
    "question": "Will changing a package restore channels immediately?",
    "answer": "Activation and channel access depend on the TV provider. Keep the reference if you need to follow up.",
    "related": [
      "internet",
      "electricity",
      "bills"
    ]
  },
  {
    "slug": "internet",
    "name": "Internet",
    "headline": "Broadband for work and home.",
    "intro": "Keep a home router or office broadband plan separate from mobile data. Compare the allowance, renewal period and subscriber details.",
    "panel": "Broadband",
    "value": "100 GB",
    "rows": [
      [
        "Account",
        "Home router"
      ],
      [
        "Period",
        "Monthly"
      ],
      [
        "Renewal",
        "Review"
      ]
    ],
    "story": "When your office travels home",
    "body": "A router can have a subscriber ID that looks nothing like a phone number. The right account reference keeps a renewal tied to the connection you use.",
    "benefits": [
      [
        "Router details",
        "Match the service ID to the device."
      ],
      [
        "Plan comparison",
        "Read the allowance and fair-use terms together."
      ],
      [
        "Renewal record",
        "Keep the invoice period with the receipt."
      ]
    ],
    "question": "Can I use my regular phone number for a router?",
    "answer": "Use the subscriber ID or line specified by the broadband provider. It may differ from your personal number.",
    "related": [
      "data",
      "tv",
      "electricity"
    ]
  },
  {
    "slug": "exams",
    "name": "Exam PINs",
    "headline": "The right PIN for the right exam.",
    "intro": "Separate registration from result checking. Match the exam body, year and purpose before choosing a PIN.",
    "panel": "Exam services",
    "value": "Result check",
    "rows": [
      [
        "Purpose",
        "Results"
      ],
      [
        "Exam year",
        "Selected year"
      ],
      [
        "PIN",
        "Private"
      ]
    ],
    "story": "A result check for the family",
    "body": "The person buying a PIN and the candidate using it may be different. Keep the receipt for support and share the PIN only with its intended recipient.",
    "benefits": [
      [
        "Correct product",
        "Distinguish a result checker from registration."
      ],
      [
        "Academic year",
        "Match the examination session."
      ],
      [
        "Private access",
        "Keep issued codes away from public messages."
      ]
    ],
    "question": "Can I reuse an exam PIN?",
    "answer": "Usage limits depend on the exam body and the specific product. Check those terms before sharing a code.",
    "related": [
      "education",
      "data",
      "bills"
    ]
  }
]

export const business: Product[] = [
  {
    "slug": "accounts",
    "name": "Accounts and collections",
    "headline": "See what’s paid and what’s still due.",
    "intro": "Put each collection beside the sale it belongs to. Keep deposits, outstanding balances and customer references in one workspace.",
    "panel": "Collections",
    "value": "₦420,000",
    "rows": [
      [
        "Invoice 108",
        "₦180,000"
      ],
      [
        "Invoice 109",
        "₦140,000"
      ],
      [
        "Invoice 110",
        "₦100,000"
      ]
    ],
    "story": "One customer, two instalments",
    "body": "A deposit keeps an order moving. The remaining balance still needs attention. A record against the original invoice gives the next person on your team the full picture.",
    "benefits": [
      [
        "Business identity",
        "Keep the trading name and legal account holder clear."
      ],
      [
        "Payment references",
        "Connect a collection to an order or payment link."
      ],
      [
        "Settlement review",
        "Compare the credited amount with charges and dates."
      ]
    ],
    "question": "Does opening a workspace activate collections?",
    "answer": "Payment services require separate approval. Business registration alone does not activate collections.",
    "related": [
      "invoicing",
      "accounting",
      "reports"
    ]
  },
  {
    "slug": "invoicing",
    "name": "Invoices and sales",
    "headline": "Turn an agreed price into a clear invoice.",
    "intro": "Write an itemised quote, carry it into an invoice and follow the balance through deposits, credits and reminders.",
    "panel": "Invoice 024",
    "value": "₦185,000",
    "rows": [
      [
        "Design work",
        "₦150,000"
      ],
      [
        "Printing",
        "₦35,000"
      ],
      [
        "Payment terms",
        "14 days"
      ]
    ],
    "story": "An invoice that looks like your business",
    "body": "A design studio can price creative work and printing separately. The buyer sees what changed, what’s included and how much remains after their deposit.",
    "benefits": [
      [
        "Your branding",
        "Bring a logo and terms to the buyer’s copy."
      ],
      [
        "Flexible lines",
        "Type in a service or reuse a saved customer."
      ],
      [
        "Payment follow-up",
        "Review credits and receipts before sending reminders."
      ]
    ],
    "question": "Can I attach a document to an invoice?",
    "answer": "Attachment options depend on workspace access. Review the buyer’s copy before sharing any supporting files.",
    "related": [
      "customers",
      "accounts",
      "accounting"
    ]
  },
  {
    "slug": "inventory",
    "name": "Inventory and purchasing",
    "headline": "From the supplier’s order to the last item on the shelf.",
    "intro": "Track stock by product, compare deliveries with purchase orders and see which items need attention before you reorder.",
    "panel": "Stock on hand",
    "value": "124 units",
    "rows": [
      [
        "Stoneware cups",
        "62"
      ],
      [
        "Serving bowls",
        "48"
      ],
      [
        "Water jugs",
        "14"
      ]
    ],
    "story": "What arrived on the van?",
    "body": "A supplier invoices for 24 bowls. Two arrive cracked. Recording the accepted quantity keeps the shelf count accurate while the purchasing team follows up on the difference.",
    "benefits": [
      [
        "Product catalogue",
        "Give each item a consistent code and cost."
      ],
      [
        "Supplier orders",
        "Keep agreed quantities and prices together."
      ],
      [
        "Stock movement",
        "Separate deliveries, sales and returns."
      ]
    ],
    "question": "How do I handle a partial delivery?",
    "answer": "Record what arrived against the order. Keep the outstanding quantity visible until it arrives or the supplier confirms a change.",
    "related": [
      "expenses",
      "accounting",
      "reports"
    ]
  },
  {
    "slug": "accounting",
    "name": "Expenses and accounting",
    "headline": "See what your business keeps.",
    "intro": "Bring sales, bills and supplier balances into the same set of books. Trace an unexpected number back to the entry that changed it.",
    "panel": "Profit and loss",
    "value": "₦340,000",
    "rows": [
      [
        "Sales",
        "₦860,000"
      ],
      [
        "Cost of sales",
        "₦400,000"
      ],
      [
        "Expenses",
        "₦120,000"
      ]
    ],
    "story": "A profitable month with a tight bank balance",
    "body": "An unpaid invoice can increase recorded sales before any cash arrives. Read receivables alongside the bank balance to understand the difference.",
    "benefits": [
      [
        "Double-entry books",
        "Follow both sides of a journal entry."
      ],
      [
        "Bank reconciliation",
        "Match statement lines to the ledger and investigate exceptions."
      ],
      [
        "Period reports",
        "Read income and expenses over the same date range."
      ]
    ],
    "question": "Does Raviion replace my accountant?",
    "answer": "Your accountant can use the records to review classifications, corrections and filing obligations. Professional decisions stay with your advisers.",
    "related": [
      "reports",
      "expenses",
      "accounts"
    ]
  },
  {
    "slug": "payroll",
    "name": "Payroll and teams",
    "headline": "A clearer payday for everyone.",
    "intro": "Prepare salaries, benefits, commissions and deductions together. Give an independent reviewer the detail behind each person’s pay.",
    "panel": "Payroll review",
    "value": "₦1,240,000",
    "rows": [
      [
        "Base salaries",
        "₦1,120,000"
      ],
      [
        "Commissions",
        "₦150,000"
      ],
      [
        "Deductions",
        "₦30,000"
      ]
    ],
    "story": "Why did this month’s total change?",
    "body": "A new starter, a salary change and a sales commission can all land in one pay period. Compare the breakdown with last month before handing the run to a reviewer.",
    "benefits": [
      [
        "Employment history",
        "Keep effective dates with salary changes."
      ],
      [
        "Variable pay",
        "Separate recurring benefits from one-off adjustments."
      ],
      [
        "Independent approval",
        "A different authorised person reviews the batch."
      ]
    ],
    "question": "Does approval mean everyone has been paid?",
    "answer": "No. Preparation, approval and payment are separate stages. Live payouts are not available in this preview.",
    "related": [
      "team",
      "payments",
      "expenses"
    ]
  },
  {
    "slug": "reports",
    "name": "Financial reports",
    "headline": "Read the story behind the balance.",
    "intro": "Compare sales, costs and cash over the same period. Follow a figure from the report to the records that explain it.",
    "panel": "Quarterly sales",
    "value": "₦2,460,000",
    "rows": [
      [
        "January",
        "₦680,000"
      ],
      [
        "February",
        "₦810,000"
      ],
      [
        "March",
        "₦970,000"
      ]
    ],
    "story": "When sales rise faster than cash",
    "body": "More orders can mean more money tied up in stock and unpaid invoices. Review the movement in cash before committing to the next order.",
    "benefits": [
      [
        "Profit and loss",
        "See where margin changed."
      ],
      [
        "Balance sheet",
        "Compare assets, liabilities and equity."
      ],
      [
        "Cash flow",
        "Identify the periods when cash came in or went out."
      ]
    ],
    "question": "Which report shows what customers owe?",
    "answer": "Use receivables ageing for unpaid customer balances. Compare the total against the ledger for the same date.",
    "related": [
      "accounting",
      "accounts",
      "inventory"
    ]
  },
  {
    "slug": "registration",
    "name": "Business registration",
    "headline": "Give your business a registered name.",
    "intro": "Prepare a Nigerian Business Name or limited company application. Keep proposed names, ownership details and document requests together.",
    "panel": "Registration centre",
    "value": "Business Name",
    "rows": [
      [
        "Proposed names",
        "Draft"
      ],
      [
        "Owner details",
        "In progress"
      ],
      [
        "Documents",
        "To add"
      ]
    ],
    "story": "Start with what you already have",
    "body": "A first-time founder may begin with a proposed name. A registered company can start with its certificate and the people authorised to act for it.",
    "benefits": [
      [
        "Two registration paths",
        "Choose a Business Name or limited company."
      ],
      [
        "Document review",
        "Keep requests for corrections with your application."
      ],
      [
        "Clear status",
        "Distinguish a saved draft from a filed application."
      ]
    ],
    "question": "Where can I see the fee and intake status?",
    "answer": "The Registration Centre shows the terms for each service when intake opens. A saved draft does not constitute filing with CAC.",
    "related": [
      "accounts",
      "team",
      "invoicing"
    ]
  },
  {
    "slug": "customers",
    "name": "Customer records",
    "headline": "Every order tells you more about a customer.",
    "intro": "Keep a customer’s contact details, quotations and outstanding invoices together. Pick up the conversation where the last person left it.",
    "panel": "Customer account",
    "value": "Studio West",
    "rows": [
      [
        "Order value",
        "₦240,000"
      ],
      [
        "Deposit",
        "₦90,000"
      ],
      [
        "Outstanding",
        "₦150,000"
      ]
    ],
    "story": "A repeat customer calls about a deposit",
    "body": "One customer may have two open orders. Matching the deposit to its invoice makes it clear which balance to discuss and which reminder can wait.",
    "benefits": [
      [
        "One contact",
        "Keep the billing contact with the name on the invoice."
      ],
      [
        "Order history",
        "Find the quote that shaped a sale."
      ],
      [
        "Open balances",
        "Review payments and credit notes before following up."
      ]
    ],
    "question": "Can I add a new customer while invoicing?",
    "answer": "The invoice editor supports new customer details as well as saved contacts. Check for an existing record first.",
    "related": [
      "invoicing",
      "accounts",
      "reports"
    ]
  },
  {
    "slug": "expenses",
    "name": "Expenses and budgets",
    "headline": "Know where this month’s budget went.",
    "intro": "Bring receipts, team spending and supplier bills into one review. Compare actual costs with the limits you set for the period.",
    "panel": "Monthly spend",
    "value": "₦365,000",
    "rows": [
      [
        "Stock",
        "₦240,000"
      ],
      [
        "Transport",
        "₦80,000"
      ],
      [
        "Utilities",
        "₦45,000"
      ]
    ],
    "story": "A second delivery changes the budget",
    "body": "When a supplier splits an order, another transport fee can tip a category over budget. Keep the receipt and the reason for the change together.",
    "benefits": [
      [
        "Spending categories",
        "Group similar costs by period."
      ],
      [
        "Evidence",
        "Match each receipt to the correct entry."
      ],
      [
        "Budget review",
        "Compare planned and recorded spending."
      ]
    ],
    "question": "How do I avoid recording an expense twice?",
    "answer": "Match the receipt, date and amount against existing entries before adding a second record from the statement.",
    "related": [
      "inventory",
      "accounting",
      "reports"
    ]
  },
  {
    "slug": "payments",
    "name": "Bulk payments",
    "headline": "Review the whole batch. Follow every row.",
    "intro": "Bring supplier or staff payment instructions together for review. Keep each recipient’s reference so one exception doesn’t obscure the rest.",
    "panel": "Batch review",
    "value": "18 recipients",
    "rows": [
      [
        "Ready for review",
        "15"
      ],
      [
        "Missing details",
        "2"
      ],
      [
        "Possible duplicate",
        "1"
      ]
    ],
    "story": "When one payment needs another look",
    "body": "If one supplier’s account has changed, the reviewer needs to know which entry to investigate. Individual references protect the rest of the batch from accidental resubmission.",
    "benefits": [
      [
        "Prepare",
        "Compare the list with invoices and approved pay."
      ],
      [
        "Review",
        "Flag incomplete details and duplicates."
      ],
      [
        "Reconcile",
        "Match each result to its own statement entry."
      ]
    ],
    "question": "Can I send a live batch here?",
    "answer": "This preview covers preparation and review. Live bulk payments require separate service activation.",
    "related": [
      "payroll",
      "team",
      "accounts"
    ]
  },
  {
    "slug": "team",
    "name": "Team access and imports",
    "headline": "Share the work. Keep approvals independent.",
    "intro": "Bring staff records into one workspace and set clear responsibilities for the people who prepare, review and reconcile work.",
    "panel": "Workspace roles",
    "value": "12 members",
    "rows": [
      [
        "Operations",
        "7"
      ],
      [
        "Finance",
        "3"
      ],
      [
        "Reviewers",
        "2"
      ]
    ],
    "story": "A new location opens on Monday",
    "body": "The store manager needs stock records, finance needs receipts and a reviewer needs approval access. Give each person their own sign-in and the permissions their role requires.",
    "benefits": [
      [
        "Imports",
        "Match column names and preview rows before saving."
      ],
      [
        "Individual access",
        "Keep work tied to named team members."
      ],
      [
        "Changing roles",
        "Review permissions when responsibilities change."
      ]
    ],
    "question": "Should two people share an owner account?",
    "answer": "No. Use individual invitations and grant only the access each role requires.",
    "related": [
      "payroll",
      "inventory",
      "payments"
    ]
  },
  {
    "slug": "partners",
    "name": "Partners and integrations",
    "headline": "Build a partnership around the work your customers do.",
    "intro": "Bring us the payment, reporting or operational problem your customers face. Define the scope, responsibilities and commercial terms with our team.",
    "panel": "Partnership scope",
    "value": "Retail network",
    "rows": [
      [
        "Locations",
        "6"
      ],
      [
        "Use case",
        "Stock reporting"
      ],
      [
        "Stage",
        "Discovery"
      ]
    ],
    "story": "A retail network needs one view of stock",
    "body": "Start with the branches, the records each team owns and the report the head office needs. That gives both teams a concrete way to assess the proposed integration.",
    "benefits": [
      [
        "Distribution",
        "Describe the audience and how introductions would work."
      ],
      [
        "Integrations",
        "Map systems, data fields and update frequency using fictional records."
      ],
      [
        "Enterprise",
        "Outline locations, permissions and support requirements."
      ]
    ],
    "question": "Are referral commissions or API connections automatic?",
    "answer": "No. Confirm technical scope, eligibility and written commercial terms before promising access or rewards.",
    "related": [
      "team",
      "reports",
      "accounts"
    ]
  }
]

export const siteBase=(process.env.NEXT_PUBLIC_APP_URL || "https://konekapp.vercel.app").replace(/\/$/,"")
