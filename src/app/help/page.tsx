import {Answers} from "./Answers"
import Link from "next/link"
import {meta, Frame, Picture, Glyph} from "@/components/marketing/Showcase"
export const viewport={width:"device-width",initialScale:1,maximumScale:5}
export const metadata=meta("Help centre | Raviion","Find a payment reference, check your account details or contact the right support team. Never share your PIN or password.","/help","journal/help")

export default function Page(){
 return <Frame b={false}>
 <section className="jr-hero"><div>
 <small>Help centre</small><h1>How can we help?</h1>
 <p>Find a payment reference, check your account details or contact the right support team. Never share your PIN or password.</p><div className="rv-actions"><a className="rv-pill" href="#answers">Find an answer</a><a href="#contact">Contact support</a></div>
 </div><Picture priority photo="journal/help"/></section>
  <Answers/>
 <section className="rv-block" id="contact"><h2>Talk to the right team</h2><p>Have the date, amount and payment reference ready. Keep passwords, PINs and verification codes private.</p><div className="jr-choices">
 <article><small>Personal</small><h3>Cards, transfers and bills</h3><p>Use the account you made the payment from so support can find the transaction.</p><Link prefetch={false} href="/login?next=%2Fsupport">Sign in for Personal support</Link></article>
 <article><small>Business</small><h3>Invoices, payroll and access</h3><p>Use your Business sign-in and include the workspace name and relevant invoice or batch number.</p><Link prefetch={false} href="/business-login?next=%2Fbusiness%2Fsupport">Sign in for Business support</Link></article>
 </div></section>
 <section className="rv-block"><h2>Choose a topic</h2>
 <nav className="rv-grid" aria-label="Help topics">{[["Transfers","/personal/transfers"],["Virtual cards","/personal/cards"],["eSIM","/personal/esim"],["Video guides","/help/videos"],["Security","/company/blog/keep-your-raviion-account-secure"],["Personal support","/login?next=%2Fsupport"],["Business support","/business-login?next=%2Fbusiness%2Fsupport"],["Business verification","/business-solutions/registration"]].map(([label,url],i)=><Link prefetch={false} key={url} href={url}><Glyph slug={["transfers","cards","esim","videos","security","support","team","registration"][i]}/>{label}</Link>)}</nav><Link href="/faq">Browse all FAQs</Link></section>
 </Frame>
}
