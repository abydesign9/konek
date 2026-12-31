// Evergreen, hand-written guides for the marketing blog. Plain-text bodies
// ("- " lines become bullets, blank lines split paragraphs, "## " lines are
// subheadings) so there's no HTML-injection surface. Dates reflect when the
// guide was authored/last reviewed.

export interface BlogPost {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  date: string; // ISO
  readMinutes: number;
  body: string;
}

export const BLOG_POSTS: BlogPost[] = [
  {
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
];

export function getPost(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((p) => p.slug === slug);
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}
