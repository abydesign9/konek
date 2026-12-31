import Link from "next/link"
import {meta, Frame, Picture, questions} from "@/components/marketing/Showcase"
import {FaqList} from "./FaqList"
export const viewport={width:"device-width",initialScale:1,maximumScale:5}
export const metadata=meta("FAQs | Raviion","Check who can open an account, how pricing works and where to get help with a payment.","/faq","journal/faq")

export default function Page(){
 return <Frame b={false}>
 <section className="jr-hero"><div>
 <small>FAQs</small><h1>Frequently asked questions</h1>
 <p>Check who can open an account, how pricing works and where to get help with a payment.</p><Link className="rv-pill" href="/help">Help centre</Link>
 </div><Picture priority photo="journal/faq"/></section>
 <section className="rv-block"><h2>Personal accounts</h2>{questions.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}<FaqList/><Link href="/business-solutions#questions">Business questions</Link></section>
<section className="rv-block rv-tint"><h2>Need help with a specific payment?</h2><p>Find the reference in your activity and note the time and amount. Sign in to the account you used to pay so the right support team can review it.</p><Link href="/help#contact">Contact support</Link></section>
 </Frame>
}
