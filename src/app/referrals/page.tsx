import Link from "next/link"
import {meta, Frame, Picture, Trio} from "@/components/marketing/Showcase"
export const viewport={width:"device-width",initialScale:1,maximumScale:5}
export const metadata=meta("Referrals | Raviion","Check the referral terms in your account before sharing an invitation. Rewards depend on the programme and the qualifying activity.","/referrals","journal/referrals")

export default function Page(){
 return <Frame b={false}>
 <section className="jr-hero"><div>
 <small>Referrals</small><h1>Invite someone you know</h1>
 <p>Check the referral terms in your account before sharing an invitation. Rewards depend on the programme and the qualifying activity.</p><Link className="rv-pill" href="#how">How it works</Link>
 </div><Picture priority photo="journal/referrals"/></section>
 <div id="how"><Trio title="How referrals work" rows={[["Find your link","Sign in and check whether a referral link is available for your account."],["Share it privately","Let your friend register with their own details. Never ask them for a verification code."],["Review eligibility","Check the qualifying steps and reward terms before counting on a payment."]]}/><Link href="/login">Sign in to Raviion</Link></div>
<section className="rv-block rv-tint"><h2>Waiting for a reward?</h2><p>Check the terms that applied when you shared your link. If you believe a qualifying activity is missing, contact support with the date of the invitation. Keep your friend’s account details private.</p><Link href="/help#contact">Contact support</Link></section>
 </Frame>
}
