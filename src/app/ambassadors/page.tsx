import Link from "next/link"
import {meta, Frame, Picture} from "@/components/marketing/Showcase"
import {ApplicationForm} from "@/components/marketing/ApplicationForm"
export const viewport={width:"device-width",initialScale:1,maximumScale:5}
export const metadata=meta("Campus ambassadors | Raviion","Show other students how to check payment details and plan for school fees. Tell us about your campus and the first event you would organise.","/ambassadors","student")

export default function Page(){
 return <Frame b={false}>
 <section className="rv-hero rv-guide"><div>
 <small>Campus ambassadors</small><h1>Bring Raviion to your campus</h1>
 <p>Show other students how to check payment details and plan for school fees. Tell us about your campus and the first event you would organise.</p><Link className="rv-pill" href="#apply">Start application →</Link>
 </div><Picture priority photo="student"/></section>
 <section className="rv-block" id="apply"><h2>Application</h2><p>We’ll review your details before discussing a role or any reward terms.</p><ApplicationForm program="ambassador"/></section>
 </Frame>
}
