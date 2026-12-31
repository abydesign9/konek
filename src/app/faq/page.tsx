import Link from "next/link"
import {meta, Frame, Picture, questions} from "@/components/marketing/Showcase"
import {FaqList} from "./FaqList"
export const viewport={width:"device-width",initialScale:1,maximumScale:5}
export const metadata=meta("FAQs | Raviion","Check who can open an account, how pricing works and where to get help with a payment.","/faq","family")

export default function Page(){
 return <Frame b={false}>
 <section className="rv-hero rv-guide"><div>
 <small>FAQs</small><h1>Frequently asked questions</h1>
 <p>Check who can open an account, how pricing works and where to get help with a payment.</p><Link className="rv-pill" href="/help">Help centre →</Link>
 </div><Picture priority photo="family"/></section>
 <section className="rv-block"><h2>Personal accounts</h2>{questions.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}<FaqList/><Link href="/business-solutions#questions">Business questions →</Link></section>
 </Frame>
}
