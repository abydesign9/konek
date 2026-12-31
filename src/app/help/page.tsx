import Link from "next/link"
import {meta, Frame, Picture, Glyph} from "@/components/marketing/Showcase"
export const viewport={width:"device-width",initialScale:1,maximumScale:5}
export const metadata=meta("Help centre | Raviion","Find a payment reference, check your account details or contact the right support team. Never share your PIN or password.","/help","family")

export default function Page(){
 return <Frame b={false}>
 <section className="rv-hero rv-guide"><div>
 <small>Help centre</small><h1>How can we help?</h1>
 <p>Find a payment reference, check your account details or contact the right support team. Never share your PIN or password.</p><Link className="rv-pill" href="/faq">Browse questions</Link>
 </div><Picture priority photo="family"/></section>
 <section className="rv-block"><h2>Choose a topic</h2>
 <nav className="rv-grid" aria-label="Help topics">{[["Transfers","/personal/transfers"],["Virtual cards","/personal/cards"],["eSIM","/personal/esim"],["Video guides","/help/videos"],["Security","/company/blog/keep-your-raviion-account-secure"],["Personal support","/login?next=%2Fsupport"],["Business support","/business-login?next=%2Fbusiness%2Fsupport"],["Business verification","/business-solutions/registration"]].map(([label,url],i)=><Link prefetch={false} key={url} href={url}><Glyph slug={["transfers","cards","esim","videos","security","support","team","registration"][i]}/>{label}</Link>)}</nav></section>
 </Frame>
}
