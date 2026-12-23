"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import styles from "./LandingPage.module.css";

const products = [
  {
    id: "earn",
    name: "Earn",
    copy: "Get paid by international clients and track incoming payments.",
    amount: "USD 2,500",
    detail: "Illustrative client payment",
  },
  {
    id: "move",
    name: "Move",
    copy: "Send money home or convert between supported currencies.",
    amount: "NGN 350,000",
    detail: "Illustrative family transfer",
  },
  {
    id: "spend",
    name: "Spend",
    copy: "Manage online purchases, everyday bills and school fees.",
    amount: "GBP 500",
    detail: "Illustrative monthly spend",
  },
  {
    id: "connect",
    name: "Connect",
    copy: "Find travel data or top up a phone back home.",
    amount: "UK travel",
    detail: "Illustrative data plan",
  },
] as const;

const faqs = [
  ["What is Raviion?", "Raviion is an app in development for international payments, everyday spending and travel connectivity for individuals and businesses."],
  ["Can I receive payments from overseas clients?", "We’re planning international receiving accounts for eligible customers. Supported currencies, countries and payment types will be confirmed before launch."],
  ["Will I be able to send money from the UK to Nigeria?", "This is our proposed first transfer route. Join the waitlist for updates on availability."],
  ["How much will Raviion cost?", "Fees will depend on the service and currency. We plan to show applicable fees and exchange rates before you confirm a payment."],
  ["How will travel eSIMs work?", "Choose a plan for your destination, check your phone’s compatibility and follow the installation instructions. Your plan will explain when activation begins."],
  ["Can my family contribute to tuition?", "We’re designing a way for sponsors to contribute where the school allows it. A pledge won’t count as a completed payment."],
  ["Can I use Raviion for my business?", "We’re developing a separate business workspace for invoicing, collections, spending controls and team payments. Access will depend on verification and availability."],
  ["When will Raviion launch?", "We’ll introduce services in stages. Join the waitlist for updates about your country and the products you’re interested in."],
] as const;

function Wordmark() {
  return (
    <span className={styles.wordmark} aria-label="Raviion">
      <span className={styles.wordmarkDots} aria-hidden="true"><i /><i /></span>
      <strong>Raviion</strong>
    </span>
  );
}

export default function RaviionHomePage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeProduct, setActiveProduct] = useState(0);
  const [transferView, setTransferView] = useState<"send" | "receive">("send");
  const [accountType, setAccountType] = useState("Personal");
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

  const active = products[activeProduct];

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link className={styles.brand} href="/" aria-label="Raviion home"><Wordmark /></Link>
        <nav className={styles.desktopNav} aria-label="Primary navigation">
          <Link href="/personal">Personal</Link>
          <Link href="/business-solutions">Business</Link>
          <Link href="#travel">Connectivity</Link>
          <a href="#education">Education</a>
          <Link href="/pricing">Pricing</Link>
          <Link href="/about">Company</Link>
        </nav>
        <div className={styles.headerActions}>
          <Link className={styles.login} href="/login">Log in</Link>
          <a className={styles.waitlistButton} href="#waitlist">Join the waitlist</a>
          <button
            ref={menuButtonRef}
            className={styles.menuButton}
            type="button"
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            onClick={() => setMenuOpen((open) => !open)}
          ><span /><span /></button>
        </div>
        {menuOpen && (
          <nav id="mobile-navigation" className={styles.mobileNav} aria-label="Mobile navigation">
            <Link href="/personal" onClick={() => setMenuOpen(false)}>Personal</Link>
            <Link href="/business-solutions" onClick={() => setMenuOpen(false)}>Business</Link>
            <a href="#travel" onClick={() => setMenuOpen(false)}>Connectivity</a>
            <a href="#education" onClick={() => setMenuOpen(false)}>Education</a>
            <Link href="/pricing" onClick={() => setMenuOpen(false)}>Pricing</Link>
            <Link href="/about" onClick={() => setMenuOpen(false)}>Company</Link>
            <Link href="/login" onClick={() => setMenuOpen(false)}>Log in</Link>
            <a href="#waitlist" onClick={() => setMenuOpen(false)}>Join the waitlist</a>
          </nav>
        )}
      </header>

      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>Global payments &amp; connectivity</p>
          <h1>Your money.<br />Your world. <span>Connected.</span></h1>
          <p className={styles.heroBody}>We’re building Raviion so you can get paid by clients abroad, send money home and stay online when you travel. All in one app.</p>
          <div className={styles.heroActions}>
            <a className={styles.primary} href="#waitlist">Join the waitlist</a>
            <a className={styles.secondary} href="#explore">Explore Raviion <span aria-hidden="true">↓</span></a>
          </div>
          <p className={styles.microcopy}>For individuals and businesses. Services will vary by country.</p>
        </div>

        <div className={styles.heroVisual} aria-label="Illustrative Raviion app preview">
          <span className={styles.previewLabel}>Illustrative preview</span>
          <div className={styles.phone}>
            <div className={styles.phoneTop}><Wordmark /><button type="button" aria-label="Notifications">○</button></div>
            <p className={styles.phoneHello}>Good morning</p>
            <h2>What would you like to do?</h2>
            <div className={styles.quickActions}><span>Earn</span><span>Move</span><span>Spend</span><span>Connect</span></div>
            <div className={styles.paymentCard}>
              <div><span>Incoming payment</span><strong>USD 2,500</strong></div>
              <small>Planned · Illustrative</small>
            </div>
            <div className={styles.phoneRows}>
              <div><span className={styles.iconMint}>↗</span><p><strong>Family transfer</strong><small>NGN 350,000</small></p><em>Planned</em></div>
              <div><span className={styles.iconBlue}>◉</span><p><strong>UK travel data</strong><small>Plan preview</small></p><em>Planned</em></div>
            </div>
          </div>
          <div className={styles.pointLine} aria-hidden="true"><i /><i /></div>
        </div>
      </section>

      <section className={styles.productSection} id="explore">
        <div className={styles.sectionIntro}>
          <p className={styles.kicker}>Explore what’s planned</p>
          <h2>What would you like to do?</h2>
        </div>
        <div className={styles.productLayout}>
          <div className={styles.productTabs} role="tablist" aria-label="Explore Raviion products">
            {products.map((product, index) => (
              <button
                key={product.id}
                type="button"
                role="tab"
                aria-selected={activeProduct === index}
                aria-controls="product-preview"
                id={`product-tab-${product.id}`}
                onClick={() => setActiveProduct(index)}
              >
                <strong>{product.name}</strong>
                <span>{product.copy}</span>
              </button>
            ))}
          </div>
          <div className={styles.productPreview} role="tabpanel" id="product-preview" aria-labelledby={`product-tab-${active.id}`}>
            <p className={styles.previewTag}>Planned preview</p>
            <h3>{active.name}</h3>
            <div className={styles.previewAmount}><span>{active.detail}</span><strong>{active.amount}</strong></div>
            <div className={styles.curveMotif} aria-hidden="true"><i /><i /></div>
            <p>{active.copy}</p>
            <a href="#waitlist">Join the waitlist <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </section>

      <section className={styles.editorial} id="payments">
        <div className={styles.editorialCopy}>
          <p className={styles.kicker}>Transfers, receiving &amp; exchange</p>
          <h2>From a client abroad to your account at home.</h2>
          <p>Working from Lagos for a client in London? Raviion is being built to help you track a payment, see what you’ll receive in naira and withdraw to your verified bank account.</p>
          <div className={styles.segmented} aria-label="Transfer preview">
            <button type="button" aria-pressed={transferView === "send"} onClick={() => setTransferView("send")}>Send money home</button>
            <button type="button" aria-pressed={transferView === "receive"} onClick={() => setTransferView("receive")}>Receive &amp; convert</button>
          </div>
          {transferView === "send" ? (
            <p className={styles.subcopy}>See the rate, fee and amount your family would receive before you confirm a transfer.</p>
          ) : (
            <p className={styles.subcopy}>A separate receiving and conversion view for supported international payments, local conversion and withdrawal.</p>
          )}
          <a className={styles.textLink} href="#availability">Check availability <span aria-hidden="true">→</span></a>
        </div>

        <div className={styles.quoteCard} aria-label="Read-only illustrative transfer quote">
          <div className={styles.quoteHeader}><p>UK to Nigeria <small>Proposed route</small></p><span>Illustrative</span></div>
          {transferView === "send" ? (
            <>
              <dl>
                <div><dt>You send</dt><dd>GBP 500</dd></div>
                <div><dt>Exchange rate</dt><dd>Available at launch</dd></div>
                <div><dt>Transfer fee</dt><dd>Available at launch</dd></div>
                <div><dt>Recipient gets</dt><dd>Available at launch</dd></div>
                <div><dt>Estimated arrival</dt><dd>Available at launch</dd></div>
              </dl>
            </>
          ) : (
            <div className={styles.receivePreview}><span>USD receiving</span><strong>Separate product</strong><p>Receiving, conversion and verified local withdrawal details will appear when confirmed.</p></div>
          )}
          <p className={styles.readOnly}>Read-only preview. No live quote is provided.</p>
        </div>
      </section>

      <section className={styles.cardsSection}>
        <div className={styles.cardVisual} aria-label="Illustrative Raviion card">
          <div className={styles.raviionCard}>
            <Wordmark />
            <div className={styles.cardChip} />
            <p>•••• •••• •••• 4821</p>
            <span>Illustrative card</span>
          </div>
          <div className={styles.controlPanel}>
            <p>Spending controls</p>
            <div><span>Monthly limit</span><strong>Planned</strong></div>
            <div><span>Freeze card</span><strong>Planned</strong></div>
            <div><span>Transactions</span><strong>Review</strong></div>
          </div>
        </div>
        <div className={styles.editorialCopy}>
          <p className={styles.kicker}>Cards &amp; everyday payments</p>
          <h2>From monthly subscriptions to mobile top-ups.</h2>
          <p>We’re bringing virtual cards, airtime, mobile data and supported bills together so you can manage everyday spending in one place.</p>
          <a className={styles.primaryCompact} href="#waitlist">Join the cards waitlist</a>
        </div>
      </section>

      <section className={styles.travelSection} id="travel">
        <div className={styles.editorialCopy}>
          <p className={styles.kicker}>Travel eSIM</p>
          <h2>Land connected.</h2>
          <p>Choose a data plan for your destination and install your eSIM on a compatible phone before you travel.</p>
          <ol className={styles.steps}>
            <li><span>1</span><div><strong>Find a plan.</strong><p>Check destination availability when inventory is confirmed.</p></div></li>
            <li><span>2</span><div><strong>Check your device and install.</strong><p>Receiving a QR code and installing the eSIM are separate steps.</p></div></li>
            <li><span>3</span><div><strong>Activate as instructed.</strong><p>Activation begins according to the plan’s instructions.</p></div></li>
          </ol>
          <a className={styles.primaryCompact} href="#waitlist">Get travel data updates</a>
        </div>
        <div className={styles.destinationPreview}>
          <div className={styles.destinationTop}><span>Travel destination</span><strong>Search unavailable</strong></div>
          <div className={styles.emptyState}><span aria-hidden="true">◎</span><strong>No confirmed inventory yet</strong><p>We haven’t published a sellable destination catalogue. You can join for travel data updates.</p></div>
        </div>
      </section>

      <section className={styles.educationSection} id="education">
        <div className={styles.editorialCopy}>
          <p className={styles.kicker}>Education</p>
          <h2>Bring the family together around tuition.</h2>
          <p>Share a tuition request with family, track contributions and see what’s still outstanding. Raviion Education is designed for students and sponsors paying supported institutions.</p>
          <a className={styles.primaryCompact} href="#waitlist">Join the education waitlist</a>
        </div>
        <div className={styles.tuitionCard}>
          <div className={styles.tuitionHeader}><p>Tuition goal <strong>GBP 5,000</strong></p><span>Illustrative</span></div>
          <div className={styles.progressTrack}><i /></div>
          <div className={styles.tuitionStats}><div><strong>GBP 3,000</strong><span>Confirmed by school</span></div><div><strong>GBP 2,000</strong><span>Outstanding</span></div></div>
          <p className={styles.pledgeNote}>60% progress · Pledges are separate and do not count until credited by the school.</p>
        </div>
      </section>

      <section className={styles.businessSection}>
        <div className={styles.sectionIntro}>
          <p className={styles.kicker}>Raviion Business</p>
          <h2>Get paid by clients. Keep team spending in sight.</h2>
          <p>From your first overseas invoice to your next team trip, Raviion Business will bring collections, approvals and expenses into a separate workspace for your company.</p>
        </div>
        <div className={styles.dashboard}>
          <div className={styles.dashboardHeader}><Wordmark /><span>Planned workspace</span></div>
          <div className={styles.dashboardGrid}>
            <div><span>Invoice status</span><strong>Draft / pending</strong></div>
            <div><span>Pending approvals</span><strong>Illustrative</strong></div>
            <div><span>Team expenses</span><strong>Review</strong></div>
          </div>
        </div>
        <div className={styles.businessTools}>
          <div><strong>Collect</strong><p>Invoices, payment links and supported international collections.</p></div>
          <div><strong>Manage</strong><p>Team cards, spending limits, approvals and statements.</p></div>
          <div><strong>Pay and connect</strong><p>Contractor payments, bulk payouts and team airtime, data and eSIMs.</p></div>
        </div>
        <p className={styles.disclaimer}>Airtime and data distribution are separate from cash payroll.</p>
        <a className={styles.primaryCompact} href="#waitlist">Join the business waitlist</a>
      </section>

      <section className={styles.peopleSection}>
        <div className={styles.sectionIntro}>
          <p className={styles.kicker}>People &amp; trust</p>
          <h2>How would Raviion fit into your day?</h2>
        </div>
        <div className={styles.scenarios}>
          <article><div className={styles.personMark}>01</div><h3>A freelancer in Lagos</h3><p>Checks what an overseas invoice may be worth in naira.</p><small>Example journey</small></article>
          <article><div className={styles.personMark}>02</div><h3>A parent in Manchester</h3><p>Coordinates school fees with family and tracks progress.</p><small>Example journey</small></article>
          <article><div className={styles.personMark}>03</div><h3>A business owner</h3><p>Reviews a team travel request before moving ahead.</p><small>Example journey</small></article>
        </div>
        <div className={styles.trustPanel}>
          <h3>Know where your money stands.</h3>
          <p>The planned experience is to review fees before confirming, follow pending transactions and find help using a transaction reference.</p>
          <p>Only protections that are independently verified should be considered active.</p>
        </div>
      </section>

      <section className={styles.availabilitySection} id="availability">
        <div className={styles.editorialCopy}>
          <p className={styles.kicker}>Availability</p>
          <h2>What’s coming to your country?</h2>
        </div>
        <div className={styles.availabilityControls}>
          <label>Country of residence<select defaultValue="" aria-label="Country of residence"><option value="" disabled>Select country</option><option>Nigeria</option><option>United Kingdom</option><option>Other country</option></select></label>
          <fieldset>
            <legend>Account type</legend>
            {["Personal", "Business", "Both"].map((type) => <button type="button" key={type} aria-pressed={accountType === type} onClick={() => setAccountType(type)}>{type}</button>)}
          </fieldset>
        </div>
        <div className={styles.availabilityResult}>
          <strong>Unconfirmed availability</strong>
          <p>We haven’t confirmed availability here yet. Product availability is planned, early access, available or unavailable only when approved.</p>
        </div>
      </section>

      <section className={styles.faqSection}>
        <div className={styles.sectionIntro}><p className={styles.kicker}>Frequently asked questions</p><h2>Questions, plainly answered.</h2></div>
        <div className={styles.faqList}>
          {faqs.map(([question, answer]) => (
            <details key={question}><summary>{question}<span aria-hidden="true">+</span></summary><p>{answer}</p></details>
          ))}
        </div>
      </section>

      <section className={styles.waitlistSection} id="waitlist">
        <div>
          <p className={styles.kicker}>Join the waitlist</p>
          <h2>Where will you go with Raviion?</h2>
          <p>Tell us where you live and what you’d like to use. We’ll let you know when Raviion is ready for you.</p>
        </div>
        <div className={styles.waitlistUnavailable} role="status">
          <strong>Waitlist signup is not available here yet.</strong>
          <p>No details are being collected. Our approved waitlist integration and persistence service are still required.</p>
          <a href="#explore">Explore Raviion</a>
        </div>
      </section>

      <footer className={styles.footer}>
        <div className={styles.footerMain}>
          <div><Link href="/" aria-label="Raviion home"><Wordmark /></Link><p>Your money. Your world. Connected.</p></div>
          <nav aria-label="Footer navigation">
            <div><strong>Personal</strong><Link href="/personal">Overview</Link><Link href="/pricing">Fees</Link></div>
            <div><strong>Business</strong><Link href="/business-solutions">Overview</Link></div>
            <div><strong>Connectivity</strong><a href="#travel">Travel eSIM</a></div>
            <div><strong>Education</strong><a href="#education">Overview</a></div>
            <div><strong>Company</strong><Link href="/about">About</Link><Link href="/company/careers">Careers</Link><Link href="/company/blog">Blog</Link></div>
            <div><strong>Help &amp; Legal</strong><Link href="/help">Help</Link><Link href="/faq">FAQ</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></div>
          </nav>
        </div>
        <p className={styles.footerLegal}>Services depend on your location, eligibility and product availability.</p>
      </footer>
    </main>
  );
}
