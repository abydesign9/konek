import Link from "next/link"
import {meta, Frame, Picture} from "@/components/marketing/Showcase"
import {ApplicationForm} from "@/components/marketing/ApplicationForm"
export const viewport={width:"device-width",initialScale:1,maximumScale:5}
export const metadata=meta("Influencer programme | Raviion","Show us how you explain money to your audience. Include the channels you use and an example of a campaign you have run.","/influencers","journal/influencers")

export default function Page(){
 return <Frame b={false}>
 <section className="jr-hero"><div>
 <small>Influencer programme</small><h1>Work with Raviion</h1>
 <p>Show us how you explain money to your audience. Include the channels you use and an example of a campaign you have run.</p><Link className="rv-pill" href="#apply">Start application</Link>
 </div><Picture priority photo="journal/influencers"/></section>
 <section className="rv-block rv-tint"><h2>Pitch a campaign</h2><p>Choose a topic your audience asks about often. Outline your opening line, the format you would use and how you would measure the response.</p></section>
 <section className="rv-block" id="apply"><h2>Application</h2><p>We’ll review your details before discussing a role or any reward terms.</p><ApplicationForm program="influencer"/></section>
 </Frame>
}
