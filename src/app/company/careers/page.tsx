import Link from "next/link"
import {meta, Frame, Picture} from "@/components/marketing/Showcase"
const ROLES = [
  { team: "Engineering", title: "Software Engineers (Frontend, Backend, Mobile)", type: "Full-time · Hybrid / Remote", body: "Build reliable, secure product surfaces across the raviion app and platform." },
  { team: "Product & Design", title: "Product Manager · Product Designer", type: "Full-time · Hybrid / Remote", body: "Shape features that remove real barriers for people living across borders." },
  { team: "Compliance & Risk", title: "Compliance / KYC & Risk Analyst", type: "Full-time · Hybrid", body: "Keep raviion safe and compliant as we scale across markets." },
  { team: "Operations", title: "Customer & Payment Operations", type: "Full-time · Hybrid / Remote", body: "Deliver fast, caring support and smooth money movement for customers." },
  { team: "Growth & Marketing", title: "Growth · Content · Community", type: "Full-time · Hybrid / Remote", body: "Tell the raviion story and grow our community of users and partners." },
  { team: "Partnerships", title: "Partnerships & Business Development", type: "Full-time · Hybrid", body: "Build the vendor, agent and provider relationships that power raviion." },
];

export const viewport={width:"device-width",initialScale:1,maximumScale:5}
export const metadata=meta("Careers | Raviion","Our teams work on payment records, identity checks and the everyday details of managing a business. Contact support to ask about current openings.","/company/careers","journal/careers")

export default function Page(){
 return <Frame b={false}>
 <section className="jr-hero jr-night"><div>
 <small>Careers</small><h1>Work on Raviion</h1>
 <p>Our teams work on payment records, identity checks and the everyday details of managing a business. Contact support to ask about current openings.</p><Link className="rv-pill" href="#teams">Meet our teams</Link>
 </div><Picture priority photo="journal/careers"/></section>
 <section id="teams" className="rv-block"><h2>Our teams</h2><div className="rv-trio">{ROLES.map(r=><article key={r.team}><h3>{r.team}</h3><p>{r.title}</p><p>{r.body}</p></article>)}</div><Link href="/help">Contact support</Link></section>
<section className="rv-block rv-tint"><h2>What to share with us</h2><p>Tell us which team interests you and describe one problem you solved. Link to a project you’re proud of. Keep client records and private documents out of your introduction.</p></section>
 </Frame>
}
