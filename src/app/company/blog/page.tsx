import Link from "next/link"
import {meta, Frame, Picture} from "@/components/marketing/Showcase"
import {BLOG_POSTS} from "@/lib/marketing/blogPosts"
export const viewport={width:"device-width",initialScale:1,maximumScale:5}
export const metadata=meta("Raviion journal | Raviion","Read about working with overseas clients, getting invoices paid, staying connected and protecting your account.","/company/blog","journal/blog")
export default function Page(){
 return <Frame b={false}>
 <section className="jr-hero jr-night"><div><small>Raviion journal</small><h1>From the first brief to <em>payday.</em></h1>
 <p>Working with a client abroad? Here’s what to agree before you start, what goes on the invoice and how to check the payment.</p>
 <div className="rv-actions"><Link className="rv-pill" href="/company/blog/how-to-receive-usd-in-nigeria">Read the story</Link><a href="#articles">All articles</a></div>
 </div><Picture priority photo="journal/blog"/></section>
 <section id="articles" className="rv-block"><h2>On the journal</h2><div className="jr-stories">{BLOG_POSTS.map(p=><Link key={p.slug} href={"/company/blog/"+p.slug}>
 <Picture photo={p.photo}/><div><small>{p.category} · {p.readMinutes} min read</small><h3>{p.title}</h3><p>{p.excerpt}</p></div></Link>)}</div></section>
 <section className="rv-block rv-end"><h2>Prefer to watch?</h2><p>See how card controls and invoice previews work.</p><Link className="rv-pill" href="/help/videos">Watch the short tours</Link></section>
 </Frame>
}
