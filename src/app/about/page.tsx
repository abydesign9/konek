import Link from "next/link"
import {meta, Frame, Picture} from "@/components/marketing/Showcase"
export const viewport={width:"device-width",initialScale:1,maximumScale:5}
export const metadata=meta("About Raviion | Raviion","Raviion is a product of Topton Global Consult. We build tools for people managing money across borders and for businesses keeping track of their work.","/about","journal/about")

export default function Page(){
 return <Frame b={false}>
 <section className="jr-hero jr-night"><div>
 <small>About Raviion</small><h1>Money for the life <em>you’re building.</em></h1>
 <p>Raviion is a product of Topton Global Consult. We build tools for people managing money across borders and for businesses keeping track of their work.</p><Link className="rv-pill" href="/personal">Personal services</Link>
 </div><Picture priority photo="journal/about"/></section>
 <section className="rv-block jr-split"><Picture photo="journal/artist"/><div><small>Why we build</small><h2>One project, two sides of the payment.</h2>
 <p>A designer in Lagos sends an invoice to a client overseas. The client needs a clear amount and a reference. The designer needs to know which currency will arrive, which fees apply and how to match the payment to the job.</p>
 <p>That’s why we bring payment details, invoices and transaction records into the same conversation.</p><Link href="/company/blog/how-to-receive-usd-in-nigeria">Read the freelancer’s guide</Link></div></section>
 <section className="rv-block"><h2>Where Raviion fits</h2><div className="jr-choices">
 <article><small>Personal</small><h3>Across borders</h3><p>Compare a transfer home, plan for school fees or find mobile data for the journey.</p><Link href="/personal">Explore Personal</Link></article>
 <article><small>Business</small><h3>From order to receipt</h3><p>Send an itemised invoice, follow up on the balance and keep a record of what your customer paid.</p><Link href="/business-solutions">Explore Business</Link></article>
 </div></section>
 <section className="rv-block rv-end"><h2>Bring Raviion to your customers</h2><Link className="rv-pill" href="/business-solutions/partners">Partnerships</Link></section>
 </Frame>
}
