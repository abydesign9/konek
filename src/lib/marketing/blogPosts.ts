// Evergreen, hand-written guides for the marketing blog. Plain-text bodies
// ("- " lines become bullets, blank lines split paragraphs, "## " lines are
// subheadings) so there's no HTML-injection surface. Dates reflect when the
// guide was authored/last reviewed.

export interface BlogPost {
  slug: string;
  photo: "journal/artist" | "journal/airport" | "journal/security" | "journal/ceramics";
  title: string;
  excerpt: string;
  category: string;
  date: string; // ISO
  readMinutes: number;
  body: string;
}

export const BLOG_POSTS: BlogPost[] = [
  {
    photo: "journal/artist",
    slug: "how-to-receive-usd-in-nigeria",
    title: "How to receive USD in Nigeria as a freelancer or creator",
    excerpt: "Agree payment terms and check receiving details before invoicing an overseas client.",
    category: "Getting paid globally",
    date: "2026-07-29",
    readMinutes: 1,
    body: `Agree the payment details before you start a project. The currency of your invoice and the currency you can receive may differ.

## Before agreeing a fee
- Confirm whether the client pays by bank transfer or through a marketplace.
- Ask which side pays the sending fee and any intermediary charges.
- Agree the payment date and a reference for the invoice.

## When you invoice
Use receiving details issued for your own account by an eligible provider. Check the currency and the country of the payer. Never put a password or PIN on an invoice.

## When the client pays
Match the invoice reference and the amount credited. Follow up on short payments and keep a record of any agreed deductions.`,
  },
  {
    photo: "journal/airport",
    slug: "esim-explained-stay-online-abroad",
    title: "Using an eSIM abroad",
    excerpt: "Check device compatibility, plan coverage and start dates before you leave.",
    category: "Travel & eSIM",
    date: "2026-07-29",
    readMinutes: 1,
    body: `An eSIM lets you install a mobile plan on a compatible device without swapping a physical SIM. Coverage varies by plan.

## Before you travel
- Confirm the phone is unlocked and your model supports an eSIM.
- Check every country on your itinerary, including stopovers.
- Compare data allowances and when the plan starts.

## At your destination
Follow the installation instructions from your provider. Select the travel line for mobile data. Check whether your phone can switch between lines automatically before using it abroad.`,
  },
  {
    photo: "journal/security",
    slug: "keep-your-raviion-account-secure",
    title: "Keeping your Raviion account secure",
    excerpt: "What to keep private and what to do if you see an unfamiliar payment.",
    category: "Security & trust",
    date: "2026-07-29",
    readMinutes: 1,
    body: `Treat the device you use for your wallet as carefully as the account itself.

## When you sign in
- Use a unique password and keep your screen lock active.
- Keep verification codes and transaction PINs private.
- Open the app directly instead of following unexpected messages.

## When something looks wrong
Check the activity and note the time and reference. Contact support through the app. Leave passwords, PINs and complete card details out of your message.`,
  },
  {
    slug: "how-to-follow-up-on-an-invoice",
    photo: "journal/ceramics",
    title: "How to follow up on an invoice without losing the customer",
    excerpt: "Three messages for the days before and after a payment is due, including what to say when only part of the money arrives.",
    category: "Running a business",
    date: "2026-12-31",
    readMinutes: 2,
    body: `A shop orders 40 handmade mugs. You deliver them on Tuesday and send an invoice to the buyer. A week later the payment is due, but the person who placed the order is away. Who can move it forward?

## Before the due date
Ask who approves invoices and whether they need a purchase order number or delivery note. Keep the original invoice number in the subject line so a colleague can find it.

“Hi Tola, I’m checking that invoice 042 for the 40 mugs reached your accounts team. It’s due on Friday. Can you confirm they have the delivery note or let me know who I should send it to?”

## When payment is overdue
Check your receipts for the invoice reference and look for transfers under the company’s registered name. If you still can’t match a payment, send a copy of the invoice and ask for a date.

“Hi Tola, invoice 042 was due on Friday. Could you confirm when it’s scheduled for payment? If it’s already gone through, the transaction reference will help me match it.”

## When part of the money arrives
Record the amount received against the original invoice. If the customer returned part of the order, check whether a credit note changes the outstanding amount before sending a reminder.

“Thanks for the ₦60,000 received today. I’ve applied it to invoice 042. That leaves ₦20,000 outstanding. Could you confirm when we should expect the balance?”

## Close the loop
Once the balance clears, send the receipt and close any outstanding reminder. Keep the invoice, delivery note and payment references together so you can answer questions later.`,
  },
];

export function getPost(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((p) => p.slug === slug);
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}
