import Link from "next/link"
import {meta, Frame, Picture} from "@/components/marketing/Showcase"
import {ApplicationForm} from "@/components/marketing/ApplicationForm"
export const viewport={width:"device-width",initialScale:1,maximumScale:5}
export const metadata=meta("Creator Club | Raviion","Share your portfolio and tell us about your work with clients, brands and audiences across borders.","/creator-club","shop")

export default function Page(){
 return <Frame b={false}>
 <section className="rv-hero rv-guide"><div>
 <small>Creator Club</small><h1>Join the Creator Club</h1>
 <p>Share your portfolio and tell us about your work with clients, brands and audiences across borders.</p><Link className="rv-pill" href="#apply">Start application →</Link>
 </div><Picture priority photo="shop"/></section>
 <section className="rv-block" id="apply"><h2>Application</h2><p>We’ll review your details before discussing a role or any reward terms.</p><ApplicationForm program="creator_club"/></section>
 </Frame>
}
