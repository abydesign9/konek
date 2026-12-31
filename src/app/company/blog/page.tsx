import Link from "next/link"
import {meta, Frame, Picture} from "@/components/marketing/Showcase"
import {BLOG_POSTS} from "@/lib/marketing/blogPosts"
export const viewport={width:"device-width",initialScale:1,maximumScale:5}
export const metadata=meta("Raviion journal | Raviion","Read about working with overseas clients, staying connected on a trip and protecting your account.","/company/blog","travel")

export default function Page(){
 return <Frame b={false}>
 <section className="rv-hero rv-guide"><div>
 <small>Raviion journal</small><h1>Practical guides</h1>
 <p>Read about working with overseas clients, staying connected on a trip and protecting your account.</p><Link className="rv-pill" href="#articles">Read the articles →</Link>
 </div><Picture priority photo="travel"/></section>
 <section id="articles" className="rv-block"><h2>Articles</h2><div className="rv-trio">{BLOG_POSTS.map(p=><article key={p.slug}><small>{p.category}</small><h3><Link href={"/company/blog/"+p.slug}>{p.title}</Link></h3><p>{p.excerpt}</p></article>)}</div></section>
 </Frame>
}
