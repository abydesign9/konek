import Link from "next/link"
import {meta, Frame, Picture, Film} from "@/components/marketing/Showcase"
export const viewport={width:"device-width",initialScale:1,maximumScale:5}
export const metadata=meta("Video guides | Raviion","Watch the card controls and invoice previews. Each film is silent and includes a written summary.","/help/videos","journal/videos")

export default function Page(){
 return <Frame b={false}>
 <section className="jr-hero jr-night"><div>
 <small>Video guides</small><h1>Two short product tours</h1>
 <p>Watch the card controls and invoice previews. Each film is silent and includes a written summary.</p><Link className="rv-pill" href="#films">Watch the films</Link>
 </div><Picture priority photo="journal/videos"/></section>
 <section id="films" className="rv-block rv-pair"><div><h2>Virtual cards</h2><Film card/><Link href="/personal/cards">Virtual cards</Link></div><div><h2>Invoicing</h2><Film card={false}/><Link href="/business-solutions/invoicing">Invoicing</Link></div></section>
<section className="rv-block rv-tint"><h2>What to look for</h2><p>In the card tour, look for the controls beside the card. In the invoice tour, compare the line items with the total due. Pause the film to inspect each screen.</p></section>
 </Frame>
}
