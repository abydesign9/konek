import Link from "next/link"
import {meta, Frame, Picture} from "@/components/marketing/Showcase"
import {ApplicationForm} from "@/components/marketing/ApplicationForm"
export const viewport={width:"device-width",initialScale:1,maximumScale:5}
export const metadata=meta("Creator Club | Raviion","Share your portfolio and tell us about your work with clients, brands and audiences across borders.","/creator-club","journal/creator")

export default function Page(){
 return <Frame b={false}>
 <section className="jr-hero jr-night"><div>
 <small>Creator Club</small><h1>Join the Creator Club</h1>
 <p>Share your portfolio and tell us about your work with clients, brands and audiences across borders.</p><Link className="rv-pill" href="#apply">Start application</Link>
 </div><Picture priority photo="journal/creator"/></section>
 <section className="rv-block rv-tint"><h2>Choose a portfolio piece</h2><p>Link to work you can share publicly. Tell us who it was for, which parts you made and one thing you changed after hearing from your audience.</p></section>
 <section className="rv-block" id="apply"><h2>Application</h2><p>We’ll review your details before discussing a role or any reward terms.</p><ApplicationForm program="creator_club"/></section>
 </Frame>
}
