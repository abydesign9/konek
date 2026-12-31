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
export const metadata=meta("Careers | Raviion","Our teams work on payment records, identity checks and the everyday details of managing a business. Contact support to ask about current openings.","/company/careers","shop")

export default function Page(){
 return <Frame b={false}>
 <section className="rv-hero rv-guide"><div>
 <small>Careers</small><h1>Work on Raviion</h1>
 <p>Our teams work on payment records, identity checks and the everyday details of managing a business. Contact support to ask about current openings.</p><Link className="rv-pill" href="#teams">Explore teams →</Link>
 </div><Picture priority photo="shop"/></section>
 <section id="teams" className="rv-block"><h2>Our teams</h2><div className="rv-trio">{ROLES.map(r=><article key={r.team}><h3>{r.team}</h3><p>{r.title}</p><p>{r.body}</p></article>)}</div><Link href="/help">Contact support →</Link></section>
 </Frame>
}
