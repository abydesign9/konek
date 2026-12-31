import Link from "next/link"
import {meta, Frame, Picture} from "@/components/marketing/Showcase"
export const viewport={width:"device-width",initialScale:1,maximumScale:5}
export const metadata=meta("About Raviion | Raviion","Raviion is a product of Topton Global Consult. We build tools for people managing money across borders and for businesses keeping track of their work.","/about","family")

export default function Page(){
 return <Frame b={false}>
 <section className="rv-hero rv-guide"><div>
 <small>About Raviion</small><h1>Money at home and across borders</h1>
 <p>Raviion is a product of Topton Global Consult. We build tools for people managing money across borders and for businesses keeping track of their work.</p><Link className="rv-pill" href="/personal">Personal services</Link>
 </div><Picture priority photo="family"/></section>
 <section className="rv-block rv-end"><h2>Bring Raviion to your customers</h2><Link className="rv-pill" href="/business-solutions/partners">Partnerships</Link></section>
 </Frame>
}
