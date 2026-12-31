import Link from "next/link"
import Image from "next/image"
import type {Metadata} from "next"
import {personal,business,siteBase,type Product} from "@/lib/marketing/products"
import {SiteHeader} from "./SiteHeader"
import {SiteFooter} from "./SiteFooter"
import {Campaign} from "./Campaign"
import TransferEstimate from "@/app/landing/TransferEstimate"
import "./showcase.css"

const biz="/business-solutions"
const base=(b:boolean)=>b?biz:"/personal"
const list=(b:boolean)=>b?business:personal
const alts={
 family:"A couple sharing a laugh over a phone at home",
 shop:"A shop owner reviewing an order on her tablet",
 student:"A student with her phone and books on campus",
 travel:"A traveller checking his phone at the airport"
}
type Photo=keyof typeof alts
function art(b:boolean,slug?:string):Photo{
 if(slug==="esim"||slug==="top-ups")return "travel"
 if(slug==="education")return "student"
 return b?"shop":"family"
}
export function meta(title:string,description:string,path:string,photo:Photo):Metadata{
 const url=siteBase+path
 const images=[{url:siteBase+"/landing/"+photo+".jpg",alt:alts[photo]}]
 return {title,description,alternates:{canonical:url},openGraph:{title,description,url,images,type:"website"},twitter:{card:"summary_large_image",title,description,images}}
}
export function Picture({photo,priority=false}:{photo:Photo;priority?:boolean}){
 return <Image className="rv-photo" width={1536} height={1024} sizes="(max-width: 760px) 100vw, 620px" priority={priority} src={"/landing/"+photo+".jpg"} alt={alts[photo]}/>
}
export function Film({card}:{card:boolean}){
 const src="/landing/"+(card?"card":"invoice")
 const caption=card?"Check the currency, set a limit and freeze the card if needed.":"Agree a price, check the invoice details and track the balance."
 return <figure><video muted controls playsInline preload="none" poster={src+".png"} aria-label={caption}>
 <source src={src+".webm"} type="video/webm"/>
 </video><figcaption>{caption}</figcaption></figure>
}
export function Frame({b,children}:{b:boolean;children:React.ReactNode}){
 return <><SiteHeader business={b} links={list(b).map(p=>[p.name,base(b)+"/"+p.slug])}/>
 <main className="rv-show">{children}</main><SiteFooter business={b}/></>
}
function Start({b}:{b:boolean}){
 return <Link prefetch={false} className="rv-pill" href={b?"/business-signup":"/signup"}>{b?"Start your application":"Get started"} <span aria-hidden>↗</span></Link>
}
function Grid({b,items=list(b)}:{b:boolean;items?:Product[]}){
 return <div className="rv-grid">{items.map(p=><Link prefetch={false} key={p.slug} id={p.slug==="wallets"?"accounts":p.slug} href={base(b)+"/"+p.slug}>{p.name}<span aria-hidden>↗</span></Link>)}</div>
}
export function Trio({title,rows}:{title:string;rows:string[][]}){
 return <section className="rv-block"><h2>{title}</h2><div className="rv-trio">{rows.map(([heading,body,url],i)=><article key={heading}>
 <small>0{i+1}</small><h3>{heading}</h3><p>{body}</p>{url&&<Link prefetch={false} href={url}>Explore {heading.toLowerCase()} →</Link>}</article>)}</div></section>
}
function Fees({b}:{b:boolean}){
 return <section className="rv-block rv-fees" id="pricing">
 <small>{b?"Business pricing":"Personal pricing"}</small>
 <h2>{b?"What goes into your quote?":"What will it cost?"}</h2>
 <div className="rv-trio">{(b?[
 ["Workspace","Tell us how many people and locations you manage and which records you need to import."],
 ["Software","Ask for an itemised quote for invoicing, inventory, reporting and payroll. Confirm any limits before you choose."],
 ["Payments","Transaction fees are separate from software charges. Ask which services your business qualifies for."]]:[
 ["Subscription","No monthly subscription is required for a personal account."],
 ["Exchange rate","Check how much the recipient gets in their currency and when the quoted rate expires."],
 ["Transaction fee","Check the fee and total together. If there’s no quote, the cost is unknown."]
 ]).map(([name,text])=><article key={name}><h3>{name}</h3><p>{text}</p></article>)}</div>
 <Link prefetch={false} href={b?"/business-login?next=%2Fbusiness%2Fsupport":"/#transfer-estimate"}>{b?"Sign in to contact sales":"Use the calculator"} →</Link>
 </section>
}
export function Market({b}:{b:boolean}){
 const facts=b?[["≈90%","of businesses worldwide are small or medium-sized."],["Over 50%","of global employment comes from small and medium-sized businesses."]]:
 [["56%","of adults in Nigeria used formal financial services in 2020."],["64%","used formal financial services in 2023, up eight percentage points."]]
 return <section className="rv-block rv-research">
 <div><small>Market research</small><h2>{b?"Small businesses, worldwide":"Financial access in Nigeria"}</h2>
 <a href={b?"https://www.worldbank.org/ext/en/topic/competitiveness/small-and-medium-enterprises-smes-finance":"https://efina.org.ng/wp-content/uploads/2024/03/A2F-2023-Event-Day-Presentation-Version4-1.pdf#page=14"}>{b?"World Bank · SME finance":"EFInA · Access to Financial Services 2023"} ↗</a></div>
 {facts.map(([value,text])=><div key={value}><strong>{value}</strong><p>{text}</p></div>)}
 </section>
}
const views=[
 ["Overview","business-preview"],["Invoicing","newinvoice"],["Inventory","inventory"],["Books","summary"],["Reports","reports"]
]
function Workspace({first="business-preview"}:{first?:string}){
 return <fieldset className="rv-workspace">
 <legend>Workspace preview · Sample data</legend>
 {views.map(([title,file])=><label key={file}><input type="radio" name="workspace" defaultChecked={file===first}/><span>{title}</span></label>)}
 {views.map(([title,file])=><a key={file} href={"/landing/"+file+".png"} aria-label={"Enlarge "+title+" preview"}>
 <Image priority={file===first} width={1440} height={900} sizes="(max-width:760px) 95vw, 860px" src={"/landing/"+file+".png"} alt={title+" in the Business workspace"}/></a>)}
 </fieldset>
}
function Card(){
 return <div className="rv-matte" role="img" aria-label="Raviion virtual card design in indigo with engraved contour lines">
 <div className="rv-plastic"><svg viewBox="0 0 460 290" fill="none" aria-hidden="true">
 {Array.from({length:48},(_,i)=><ellipse key={i} cx={383-i*2} cy={185+i} rx={57+i*4} ry={168+i*2} transform={"rotate("+(i*1.7-40)+" 330 210)"} stroke="white" strokeOpacity=".34" strokeWidth=".75"/>)}
 </svg><b>raviion</b><span>VIRTUAL</span><i>••••　••••　••••　••••</i></div></div>
}
export const questions=[
 ["What is Raviion?","Raviion brings together wallets, online spending, bills and travel services. You can explore the app before live payments open."],
 ["Who can sign up?","New accounts are currently for residents of Nigeria. Registration includes age and identity checks."],
 ["Do I need a subscription?","No. Check the fee for each service separately."],
 ["Can I send or receive international payments?","The UK to Nigeria calculator offers test estimates only. International payments and receiving accounts are not live."],
 ["How do I compare transfer costs?","Start with what the recipient needs. Compare the total payable, including fees, for that same amount."],
 ["Can I pay tuition or order an eSIM?","You can review school payment requirements and device compatibility here. Purchases are not open yet."],
 ["Why verify my identity?","Identity checks help protect your account and establish which services you can use."],
 ["How do I follow up on a delayed payment?","Check Activity first. Contact support through Help with the reference and date before you try again. Never include a PIN or password."]
]
const businessQuestions=[
 ["Who is Raviion Business for?","From a sole trader managing stock to a team with several approvers, start with the records and permissions your business needs."],
 ["Can I start before registering with CAC?","You can begin with a proposed name. Check the Registration Centre for intake, fees and document requirements."],
 ["How do I apply with an existing certificate?","Use the registered name and number exactly as shown on your certificate. Have ownership and authorisation details ready."],
 ["Is there a free plan for invoicing?","Contact sales to confirm which tools and limits are included. There is no published plan price here."],
 ["Can I customise invoices?","Check your invoice settings for branding, terms and attachment options. Review the buyer’s copy before sharing it."],
 ["How do I manage sales and stock?","Start with a product count. Record deliveries, sales and returns separately so you can trace changes in stock."],
 ["Can my accountant work with my team?","Assign only the access they need. Reports help you prepare for a review with your accountant."],
 ["Can I collect money or run payroll?","You can prepare records and review payroll with a separate approver. Live collections and payouts are not open yet."],
 ["Can I import records or manage multiple locations?","Review your file against the import template. Ask sales to confirm branch access and import limits for your workspace."],
 ["What happens if I change my plan?","Before changing plans, ask Business support to confirm record retention, exports and which team permissions will change."],
 ["How do I discuss a partnership or integration?","Use Contact sales in Resources. Include your industry, the systems you use and the work you need to connect."]
]
export function Showcase({b=false}:{b?:boolean}){
 return <Frame b={b}>
 {b?<section className="rv-hero rv-company">
 <div><small>Raviion Business</small><h1>From the first sale<br/>to the <em>monthly close.</em></h1>
 <p>See what customers owe, what’s in stock and how much you have left for payroll.</p>
 <div className="rv-actions"><Start b/><Link prefetch={false} href="#pricing">Business pricing →</Link></div></div>
 <Workspace/>
 </section>:<section className="rv-cover">
 <div className="rv-lead"><h1>Money for the life <em>you’re building.</em></h1>
 <p>Plan a transfer home, keep track of bills and budget for your next trip.</p>
 <div className="rv-actions"><Start b={false}/><Link prefetch={false} href="/personal/cards">Explore cards →</Link></div></div>
 <div className="rv-stage"><Picture photo="family" priority/><TransferEstimate/></div>
 </section>}
 {b&&<section className="rv-block rv-pair"><Picture photo="shop"/><div><small>Running a business</small><h2>Which invoices are overdue?</h2><p>A busy shop can still be short of cash. Look at unpaid invoices alongside stock orders and salaries before making your next commitment.</p></div></section>}
 <section id="experience" className="rv-block"><small>Product guides</small><h2>{b?"Explore the workspace":"Explore Raviion"}</h2>
<Grid b={b}/></section>
 <div className="rv-stories">{list(b).slice(0,6).map((p,i)=><section key={p.slug} className={"rv-story "+((b?i<2:i>=2)?"rv-wide":"")} id={!b&&i===0?"coverage":!b&&i===3?"connectivity":undefined}>
 <div><small>{p.name}</small><h2>{p.headline}</h2><p>{p.intro}</p>
 <Link prefetch={false} href={base(b)+"/"+p.slug}>Explore {p.name.toLowerCase()} →</Link>
 {!b&&i===0&&<div className="rv-actions"><Link href="/#transfer-estimate">UK to Nigeria calculator →</Link><Link href="/personal/local">Local transfers →</Link></div>}
 {!b&&i===1&&<div className="rv-actions"><Link prefetch={false} href="/personal/receive">Receiving money →</Link><Link prefetch={false} href="/personal/exchange">Exchange →</Link></div>}
 </div>
 {(b&&i===0||!b&&i===3)&&<ul className="rv-list">{(b?[["Track an invoice","invoicing"],["Review the ledger","accounting"],["Check a statement","reports"]]:[["Airtime and data","bills"],["Electricity and TV","bills"],["International top-ups","top-ups"]]).map(([label,slug],n)=><li key={label}><Link prefetch={false} href={base(b)+"/"+slug+(b||n===2?"":"#check-"+(n+1))}>{label} →</Link></li>)}</ul>}
 {!b&&i===2&&<Card/>}{b&&i===1&&<Film card={false}/>}
 {!b&&i>=4&&<Picture photo={i===4?"student":"travel"}/>}
 </section>)}</div>
 {b?<><Trio title="By industry" rows={[
 ["Retail","Check deliveries against purchase orders before putting stock on the shelf.","/business-solutions/inventory"],
 ["Hospitality","Compare supplier costs with your busiest weeks.","/business-solutions/reports"],
 ["Consulting","Turn a client’s agreed scope into an itemised invoice.","/business-solutions/invoicing"]]}/>
 <Fees b/></>:<><Trio title="Everyday money decisions" rows={[
 ["Freelance work","Agree the currency before sending a client your details.","/personal/receive"],
 ["Family support","Start with how much your family needs in naira.","/personal/transfers"],
 ["Study abroad","Keep your student reference with every fee request.","/personal/education"]]}/><Campaign/></>}
 <Market b={b}/>
 <section className="rv-block rv-tint"><small>Why {b?"Raviion Business":"Raviion"}</small>
 <h2>{b?"A clear trail for every decision.":"Know the cost before you decide."}</h2>
 <p>{b?"Follow a sale from quotation to outstanding balance. Give staff only the access they need and keep preparation separate from approval.":"Check costs before you commit. Keep a reference for each transaction so you know what to ask about if something looks wrong."}</p>
 {!b&&<><h3>Keep your account safe</h3><p>Keep your password, PIN and one-time codes private. If you spot unfamiliar activity, contact support.</p><Link prefetch={false} href="/help">Get help →</Link></>}</section>
 <div id="start-personal"><Trio title="How to get started" rows={b?[
 ["Create a workspace","Start with your trading name and the details of the person applying."],
 ["Prepare your documents","Check the requirements for a new or registered business.","/business-solutions/registration"],
 ["Invite your team","After review, check your access and decide who prepares and approves work."]]:[
 ["Create your account","Use an email address and phone number you control."],
 ["Verify your identity","Follow the checks shown for your place of residence."],
 ["Explore your options","Review availability and pricing before making plans.","/pricing"]]}/></div>
 <section id="questions" className="rv-block"><h2>Frequently asked questions</h2>{(b?businessQuestions:questions).map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
 <section className="rv-block rv-end"><h2>{b?"Create your business profile":"Create your Raviion account"}</h2><Start b={b}/></section>
 {!b&&<Link prefetch={false} id="business" href={biz}>Looking for Raviion Business? →</Link>}
 </Frame>
}
export function Directory({kind}:{kind:string}){
 const travel=kind==="connectivity"
 return <Frame b={false}><section className="rv-block"><h1>{kind==="pricing"?"Pricing":travel?"Stay connected.":"Explore Raviion."}</h1>
 {kind==="pricing"?<><Fees b={false}/><Link prefetch={false} href={biz+"#pricing"}>Looking for Business pricing? →</Link></>:<>
 <p>Choose a service to check eligibility, costs and what you’ll need.</p><Grid b={false} items={travel?personal.filter(p=>["bills","esim"].includes(p.slug)):personal}/></>}</section></Frame>
}
export function Guide({b,p}:{b:boolean;p:Product}){
 return <Frame b={b}><section className="rv-hero rv-guide"><div><Link prefetch={false} href={(b?biz:"/")+"#experience"}>← Product guides</Link><small>{p.name}</small><h1>{p.headline}</h1><p>{p.intro}</p></div>
 {b&&p.slug!=="registration"?<Workspace first={({invoicing:"newinvoice",inventory:"inventory",accounting:"summary",reports:"reports"} as Record<string,string>)[p.slug]}/>:p.slug==="cards"?<Card/>:p.slug==="transfers"?<TransferEstimate/>:<Picture priority photo={art(b,p.slug)}/>}</section>
 <section className="rv-block"><h2>What to check</h2>
 {p.steps.map((s,i)=><p id={"check-"+(i+1)} className="rv-step" key={i}><strong>0{i+1}</strong>{s}</p>)}
 {p.slug==="cards"&&<div className="rv-pair"><h2>Card controls</h2><Film card/></div>}
 {p.slug==="invoicing"&&<div className="rv-pair"><h2>From quote to invoice</h2><Film card={false}/></div>}
 <p>{b?"Check your workspace for service eligibility and team permissions.":"This guide covers the product preview. No money moves here."}</p>
 <div className="rv-actions">{p.slug==="partners"&&<Link href="/business-login?next=%2Fbusiness%2Fsupport">Contact sales →</Link>}{p.slug==="registration"&&<a href="https://icrp.cac.gov.ng/public-search">Search CAC records ↗</a>}
 <Link prefetch={false} href={b?biz+"#pricing":p.slug==="transfers"?"/#transfer-estimate":"/pricing"}>{p.slug==="transfers"?"Transfer calculator":"Pricing"} →</Link><Start b={b}/></div></section></Frame>
}
