import Link from "next/link"
import Image from "next/image"
import type {Metadata} from "next"
import {personal,business,siteBase,type Product} from "@/lib/marketing/products"
import {SiteHeader} from "./SiteHeader"
import {SiteFooter} from "./SiteFooter"
import {Campaign} from "./Campaign"
import TransferEstimate from "@/app/landing/TransferEstimate"
import "./marketing.css"
import {Motion} from "./Motion"

const biz="/business-solutions"
const base=(b:boolean)=>b?biz:"/personal"
const list=(b:boolean)=>b?business:personal
const alts={
 "journal/pricing":"Checking a receipt against a phone",
 "journal/about":"Two colleagues reviewing a sketch",
 "journal/help":"Support specialist wearing a headset",
 "journal/blog":"Writer reading in a café",
 "journal/artist":"Designer using a tablet",
 "journal/airport":"Traveller checking his phone",
 "journal/security":"Reviewing a phone at home",
 "journal/ceramics":"A ceramicist packing a customer order",
 "journal/videos":"Watching a tutorial on a laptop",
 "journal/faq":"Making a phone call",
 "journal/careers":"Two colleagues working together",
 "journal/referrals":"Friends sharing a phone",
 "journal/ambassadors":"Student walking on campus",
 "journal/influencers":"Recording a podcast",
 "journal/creator":"Setting up a camera",
 "journal/quote":"Reviewing an invoice in a workshop",

 family:"A couple sharing a laugh over a phone at home",
 shop:"A shop owner reviewing an order on her tablet",
 student:"A student with her phone and books on campus",
 travel:"A traveller checking his phone at the airport"
}
type Photo=keyof typeof alts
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
 return <Link prefetch={false} className="rv-pill" href={b?"/business-signup":"/signup"}>{b?"Start your application":"Get started"}</Link>
}
const labels:Record<string,string>={
 transfers:"Send to Nigeria",wallets:"Currency wallets",cards:"Virtual cards",bills:"Pay bills",
 receive:"Receive money",exchange:"Exchange currency",local:"Local transfers",education:"School fees",
 esim:"Travel eSIM","top-ups":"Global top-ups",airtime:"Airtime",data:"Mobile data",electricity:"Electricity",tv:"TV subscriptions",internet:"Broadband",exams:"Exam PINs",
 accounts:"Collections",invoicing:"Invoices",inventory:"Inventory",accounting:"Books",payroll:"Payroll",reports:"Reports",
 registration:"CAC registration",customers:"Customers",expenses:"Expenses",payments:"Bulk payments",team:"Team access",partners:"Partnerships"
}
function Grid({b,items=list(b)}:{b:boolean;items?:Product[]}){
 const groups=items===list(b)?b?[
  ["Sales and stock","invoicing customers inventory accounts"],
  ["Money and records","payments expenses accounting reports"],
  ["People and growth","payroll team registration partners"]
 ]:[
  ["Everyday money","wallets local cards receive"],
  ["Across borders","transfers exchange esim top-ups"],
  ["Phone and internet","airtime data internet tv"],
  ["Bills and education","bills electricity education exams"]
 ]:[["",items.map(p=>p.slug).join(" ")]]
 return <div className="rv-directory">{groups.map(([title,keys])=>
 <div key={keys}>{title&&<h3>{title}</h3>}
 <div className="rv-grid rv-tiles">{keys.split(" ").map(slug=>
 <Link prefetch={false} key={slug} id={slug==="wallets"?"accounts":slug} href={base(b)+"/"+slug}>
 <Glyph slug={slug}/>{labels[slug]}</Link>)}</div></div>)}</div>
}
export function Trio({title,rows}:{title:string;rows:string[][]}){
 return <section className="rv-block"><h2>{title}</h2><div className="rv-trio">{rows.map(([heading,body,url],i)=><article key={heading}>
 <small>0{i+1}</small><h3>{heading}</h3><p>{body}</p>{url&&<Link prefetch={false} href={url}>{labels[url.split("/").pop()||""]||"View pricing"}</Link>}</article>)}</div></section>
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
 <Link prefetch={false} href={b?"/business-login?next=%2Fbusiness%2Fsupport":"/#transfer-estimate"}>{b?"Sign in to contact sales":"Use the calculator"}</Link>
 </section>
}
const views=[
 ["Overview","business-preview"],["Invoicing","newinvoice"],["Inventory","inventory"],["Books","summary"],["Reports","reports"]
]
function Workspace({first="business-preview"}:{first?:string}){
 return <fieldset className="rv-workspace">
 <legend>Explore the workspace</legend>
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
 ["What is Raviion?","Raviion brings together wallets, online spending, bills and travel services."],
 ["Who can sign up?","New accounts are currently for residents of Nigeria. Registration includes age and identity checks."],
 ["Do I need a subscription?","No. Check the fee for each service separately."],
 ["Can I send or receive international payments?","Use the UK to Nigeria calculator to plan a transfer. International payments and receiving accounts are not live."],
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
const networks=[["mtn","MTN"],["airtel","Airtel"],["glo","Glo"],["9mobile","9mobile"]]
function Networks(){
 return <ul className="rv-networks" aria-label="Mobile networks">{networks.map(([key,name])=>
 <li key={key}><Image unoptimized width={68} height={68} src={"/brand/telco_"+key+".png"} alt=""/>{name}</li>)}</ul>
}
type Scene=[string,string,string,string,string,string]
const personalScenes:Scene[]=[
 ["Receive","Get paid for your work abroad.","Keep a client’s payment, currency and project reference together.","receive","creator","A music producer working in his studio"],
 ["Wallets","Different currencies, one view.","Plan for spending in naira, pounds and dollars without mixing up your balances.","wallets","travel","A traveller at the airport"],
 ["Cards","A card for your online life.","Manage your online purchases, subscriptions and spending limits.","cards","portrait","A woman checking her phone"],
 ["Transfers","Bring payday closer to home.","Plan a transfer from the UK around the amount your family needs in Nigeria.","transfers","family","A couple looking at a phone together"],
 ["Education","Stay on top of school fees.","Keep your fee notice and student reference with each payment.","education","student","A student checking her phone on campus"]
]
const businessScenes:Scene[]=[
 ["Inventory","Know what’s on the shelf.","Track stock from a supplier’s delivery to your customer’s order.","inventory","retail","A shop owner counting ceramics"],
 ["Invoices","Turn a quote into an invoice.","Record a deposit and show your buyer exactly what’s left to pay.","invoicing","studio","Two founders reviewing an order"],
 ["Payroll","Get ready for payday.","Bring salaries, deductions and commissions together for a second person to review.","payroll","shop","A business owner preparing payroll"],
 ["Reports","See how the month went.","Compare income and expenses with the balances your customers still owe.","reports","creator","A producer reviewing his studio accounts"]
]
const people:Scene[]=[
 ["Freelancers","Working with overseas clients","Give each project its own payment reference, from the first deposit to the final balance.","receive","creator","A freelance producer in a recording studio"],
 ["Travellers","Connected from touchdown","Choose an eSIM for your destination and the number of days you’ll be away.","esim","travel","A traveller checking his flight"],
 ["Students","Planning for a new term","Organise tuition payments and find the details you need for registration.","education","student","A student on her way to class"],
 ["Families","A little extra for home","Buy a data bundle or renew a subscription for the people you love.","bills","family","Two people laughing over a phone"]
]
const industries:Scene[]=[
 ["Design studios","From brief to final balance","Follow up on unpaid invoices and see which clients have settled their bills.","customers","studio","A creative team working together"],
 ["Retailers","Restock with confidence","Compare stock on hand with your latest sales before placing the next order.","inventory","retail","Ceramics on a shop display"],
 ["Creative teams","Pay the whole crew","Prepare a payment batch and check each recipient before it goes for approval.","payments","creator","An independent recording artist"]
]
function Reel({scenes,b=false,audience=false}:{scenes:Scene[];b?:boolean;audience?:boolean}){
 const title=audience?(b?"Built for your business":"Raviion for everyone"):(b?"Your business in one place":"Everyday money, across borders")
 return <section className={"rv-reel rv-stack"+(audience?" rv-audience":"")} aria-label={title}>
 <h2>{title}</h2>
 <div className="rv-rail">
 {scenes.map(([label,heading,copy,slug,file,alt])=>
 <article key={label} data-image={file} aria-label={label}>
 <Image src={"/landing/"+file+".jpg"} alt={alt} width={1600} height={900} sizes="(max-width: 760px) 100vw, 1240px"/>
 <div><small>{label}</small><h3>{heading}</h3><p>{copy}</p>
 <Link prefetch={false} className="rv-pill" href={base(b)+"/"+slug}>{labels[slug]}</Link></div>
 </article>)}</div>
 </section>
}
function PersonalHome(){
 return <Motion>
 <section className="rv-intro">
 <div><div className="rv-currencies" aria-label="Pounds, naira and dollars">
 <span>🇬🇧 GBP</span><span>🇳🇬 NGN</span><span>🇺🇸 USD</span></div>
 <h1>Money for the life <em>you’re building.</em></h1>
 <p>Manage money across borders, send support home and pay for the things you use every day.</p>
 <div className="rv-actions"><Start b={false}/><Link href="/personal">All services</Link></div></div>
 <div className="rv-face"><Image src="/landing/portrait.jpg" alt="A woman in an indigo jacket smiling at her phone" width={1122} height={1402} priority sizes="(max-width:760px) 100vw, 600px"/>
 <div className="rv-floating"><Card/></div>
 <div className="rv-pocket"><b>My wallets</b><span>🇳🇬　🇬🇧　🇺🇸</span></div></div>
 </section>
 <Reel scenes={personalScenes}/>
 <section className="rv-chapter" id="experience">
 <div id="coverage"><small>International transfers</small><h2>Start with what they need at home.</h2>
 <p>Have a school bill in naira and a budget in pounds? Enter either amount to check the other side of the transfer.</p>
 <div className="rv-reading"><Link id="transfers" href="/personal/transfers">UK to Nigeria transfers</Link><Link id="local" href="/personal/local">Local transfers</Link></div></div>
 <TransferEstimate/></section>
 <section className="rv-chapter rv-ink" id="cards">
 <Card/><div id="accounts"><small>Wallets and cards</small><h2>One card for your online spending.</h2>
 <p>Keep subscriptions and online orders on a separate budget. Review your card settings and see which wallet you’re spending from.</p>
 <div className="rv-reading"><Link href="/personal/cards">Virtual cards</Link><Link href="/personal/wallets">Currency wallets</Link></div></div>
 </section>
 <section className="rv-chapter" id="connectivity">
 <div id="bills"><small>Mobile and bills</small><h2>Keep the conversation going.</h2>
 <p>Top up your own line or buy a data bundle for someone back home.</p>
 <div className="rv-reading"><Link id="airtime" href="/personal/airtime">Airtime</Link><Link id="data" href="/personal/data">Mobile data</Link><Link href="/personal/bills">All bills</Link></div></div>
 <Networks/></section>
 <Reel audience scenes={people}/>
 <Campaign/>
 </Motion>
}
function BusinessHome(){
 return <Motion>
 <section className="rv-founders">
 <Image priority width={1672} height={940} sizes="100vw" src="/landing/studio.jpg" alt="Two founders reviewing a design in their studio"/>
 <div><small>Raviion Business</small><h1>Built for the business <em>you’re building.</em></h1>
 <p>Manage sales, stock and payroll from one workspace. See what’s been paid and what’s still due.</p>
 <div className="rv-actions"><Start b/><Link href="#pricing">Business pricing</Link></div></div>
 </section>
 <Reel b scenes={businessScenes}/>
 <section className="rv-dash"><h2>Inside your workspace</h2><Workspace/></section>
 <section className="rv-chapter" id="experience"><Picture photo="shop"/>
 <div id="accounts"><small>Sales and stock</small><h2>Know what’s selling and who’s paid.</h2><p>Follow an order from the first quote to the final payment. Check what’s left on the shelf before you reorder.</p>
 <div className="rv-reading"><Link id="invoicing" href={biz+"/invoicing"}>Invoicing</Link><Link id="inventory" href={biz+"/inventory"}>Inventory</Link><Link href={biz+"/accounts"}>Collections</Link></div></div></section>
 <section className="rv-chapter rv-ink"><div><small>People and finance</small><h2>Plan for payday.</h2><p>Review salaries, commissions and deductions alongside outstanding invoices before approving a payment batch.</p>
 <div className="rv-reading"><Link id="payroll" href={biz+"/payroll"}>Payroll</Link><Link href={biz+"/payments"}>Bulk payments</Link><Link id="reports" href={biz+"/reports"}>Reports</Link></div></div>
 <ProductVisual b p={business.find(p=>p.slug==="payroll")!}/></section>
 <section className="rv-chapter"><Film card={false}/><div><small>Business tools</small><h2>Build a record of every sale.</h2><p>Bring quotes, invoices and customer payments into your books so your team can follow the figures.</p>
 <div className="rv-reading"><Link id="accounting" href={biz+"/accounting"}>Accounting</Link><Link id="registration" href={biz+"/registration"}>CAC registration</Link><Link href={biz+"/partners"}>Partnerships</Link></div>
 <details><summary>All business services</summary><nav className="rv-reading">{business.map(p=><Link key={p.slug} href={biz+"/"+p.slug}>{labels[p.slug]}</Link>)}</nav></details></div></section>
 <Reel b audience scenes={industries}/>
 <Fees b/>
 </Motion>
}
export function Showcase({b=false}:{b?:boolean}){
 return <Frame b={b}>
 {b?<BusinessHome/>:<PersonalHome/>}
 <section className="rv-block rv-tint"><small>Why {b?"Raviion Business":"Raviion"}</small>
 <h2>{b?"A clear trail for every decision.":"Know the cost before you decide."}</h2>
 <p>{b?"Follow a sale from quotation to outstanding balance. Give staff only the access they need and keep preparation separate from approval.":"Check costs before you commit. Keep a reference for each transaction so you know what to ask about if something looks wrong."}</p>
 {!b&&<><h3>Keep your account safe</h3><p>Keep your password, PIN and one-time codes private. If you spot unfamiliar activity, contact support.</p><Link prefetch={false} href="/help">Get help</Link></>}</section>
 <div id="start-personal"><Trio title="How to get started" rows={b?[
 ["Create a workspace","Start with your trading name and the details of the person applying."],
 ["Prepare your documents","Check the requirements for a new or registered business.","/business-solutions/registration"],
 ["Invite your team","After review, check your access and decide who prepares and approves work."]]:[
 ["Create your account","Use an email address and phone number you control."],
 ["Verify your identity","Follow the checks shown for your place of residence."],
 ["Check prices","Review availability and pricing before making plans.","/pricing"]]}/></div>
 <section id="questions" className="rv-block"><h2>Frequently asked questions</h2>{(b?businessQuestions:questions).map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
 <section className="rv-block rv-end"><h2>{b?"Create your business profile":"Create your Raviion account"}</h2><Start b={b}/></section>
 {!b&&<Link prefetch={false} id="business" href={biz}>Looking for Raviion Business?</Link>}
 </Frame>
}
export function Directory({kind}:{kind:string}){
 const travel=kind==="connectivity"
 return <Frame b={false}>
 <section className="jr-hero"><div><small>{travel?"Connectivity":"Personal services"}</small>
 <h1>{travel?"Data for the journey.":"What’s on your list today?"}</h1>
 <p>{travel?"Check coverage before you fly, choose a data plan or send airtime to someone back home.":"Send money, pay a household bill or plan your next trip. Choose a service to check costs and availability."}</p>
 <a href="#services" className="rv-pill">Browse services</a></div><Picture priority photo={travel?"journal/airport":"journal/referrals"}/></section>
 <section id="services" className="rv-block"><h2>{travel?"Mobile and internet":"Personal services"}</h2>
 {travel&&<Networks/>}<Grid b={false} items={travel?personal.filter(p=>["esim","top-ups","airtime","data","internet"].includes(p.slug)):personal}/></section></Frame>
}
const symbols:Record<string,string>={
 videos:"M4 4h16v16H4zM10 8l6 4-6 4z",security:"M12 2L3 6v5q1 8 9 11 8-3 9-11V6zM8 12l3 3 5-6",
 support:"M3 15v-4a9 9 0 0118 0v6q0 4-6 4h-3M3 12h4v6H3zM21 12h-4v6h4",
 team:"M9 4a4 4 0 100 8 4 4 0 000-8M2 21a7 6 0 0114 0M16 5a4 4 0 010 7m1 3q5 1 5 6",
 payments:"M3 5h12M3 10h9M3 15h6M17 12a5 5 0 100 10 5 5 0 000-10M15 17l2 2 3-4",

 transfers:"M3 7h13v12H3zM7 7V4h14v12h-5M7 13a2.5 2.5 0 105 0 2.5 2.5 0 10-5 0",wallets:"M21 8H5a2 2 0 010-4h13v4M3 6v12q0 2 2 2h16V8m0 5h-5v3h5",
 cards:"M3 5h18v14H3zM3 10h18M7 15h3",bills:"M5 3h14v18l-4-2-3 2-3-2-4 2zM9 8h6m-6 5h4",
 education:"M2 9l10-5 10 5-10 5zM6 11v6q6 5 12 0v-6m4-2v8",esim:"M5 3h9l5 5v13H5zM9 11h6v6H9z",
 receive:"M3 12v8h18v-8M8 7h8m-4-4v8M3 13h5l2 3h4l2-3h5",exchange:"M9 3a6 6 0 100 12A6 6 0 009 3M9 17a6 6 0 107-8M7 9h4M9 7v4m5 7h4",
 local:"M2 9l10-6 10 6zM6 12v6m6-6v6m6-6v6M3 21h18","top-ups":"M12 2a10 10 0 100 20 10 10 0 000-20M2 12h20M12 2q-9 10 0 20 9-10 0-20",
 airtime:"M6 3h12v18H6zM10 17h4",data:"M4 19v-3m5 3v-7m5 7V8m5 11V4",
 electricity:"M14 2L4 14h7l-1 8 10-12h-7z",tv:"M2 6h20v12H2zM8 21h8",
 internet:"M2 8q10-9 20 0M5 12q7-6 14 0M8 16q4-4 8 0m-4 4h.1",exams:"M6 3h12v18H6zM9 11l2 2 4-4",
 inventory:"M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10M8 5l9 5",
 accounting:"M3 4h18v16H3zM8 4v16m4-11h5m-5 5h3",reports:"M3 4v16h18M6 15l5-6 4 3 6-8",
 customers:"M12 3a4 4 0 100 8 4 4 0 000-8M4 21a8 7 0 0116 0",
 partners:"M10 9l3-3a5 5 0 017 7l-3 3M14 15l-3 3a5 5 0 01-7-7l3-3m2 6 6-6"
}
export function Glyph({slug}:{slug:string}){
 const aliases:Record<string,string>={accounts:"local",invoicing:"bills",registration:"exams",payroll:"wallets",expenses:"cards"}
 return <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round"><path d={symbols[aliases[slug]||slug]}/></svg>
}

function ProductVisual({p,b}:{p:Product;b:boolean}){
 if(p.slug==="cards")return <Card/>
 const bars=["reports","inventory","accounts","expenses","team"].includes(p.slug)
 const max=bars?Math.max(...p.rows.map(([,v])=>Number(v.replace(/\D/g,"")))):1
 const variant=["esim","top-ups"].includes(p.slug)?"px-travel":["invoicing","education","electricity","exams"].includes(p.slug)?"px-receipt":""
 return <div className={"px-scene "+(b?"px-desk ":"px-mobile ")+variant}>
 <div className="px-device">
 <div className="px-chrome"><b>raviion</b><span>{b?"Business":"Personal"}</span></div>
 <div className="px-total"><Glyph slug={p.slug}/>{p.panel}<strong>{p.value}</strong></div>
 {["transfers","exchange"].includes(p.slug)&&<div className="px-route" aria-hidden><span>GBP</span><i/><Glyph slug={p.slug}/><i/><span>NGN</span></div>}
 {p.rows.map(([k,v])=><div className="px-line" key={k}><span>{k}</span><b>{v}</b>
 {bars&&<i style={{width:Number(v.replace(/\D/g,""))*100/max+"%"}}/>}</div>)}
 </div></div>
}

const portraits:Record<string,string>={
 transfers:"A woman calling home from London",wallets:"An architect working at his desk",cards:"A shopper using a card online",bills:"Reviewing household bills on a phone",
 education:"A university student on campus",esim:"A traveller using her phone at the airport",receive:"An illustrator working on a client project",exchange:"A businessman checking his phone in London",
 local:"Shopping at a market stall", "top-ups":"Calling home while travelling",airtime:"Talking on the phone outside a café",data:"Listening to music on a phone",
 electricity:"Checking a prepaid electricity meter",tv:"Friends watching a match together",internet:"A home broadband connection",exams:"A graduate checking results",
 accounts:"Checking a payment at the counter",invoicing:"A designer and client reviewing a quote",inventory:"Counting stock in a warehouse",accounting:"Checking the books at a desk",
 payroll:"Reviewing payroll with a colleague",reports:"Checking company reports",registration:"Entrepreneurs opening their shop",customers:"A tailor helping a customer",
 expenses:"Checking receipts",payments:"Preparing supplier payments",team:"A team planning together",partners:"Two partners shaking hands"
}
function ProductPortrait({slug,priority=false}:{slug:string;priority?:boolean}){
 return <Image className="rv-product-photo" src={"/landing/products/"+slug+".jpg"} width={610} height={610} priority={priority} sizes="(max-width:760px) 95vw, 590px" alt={portraits[slug]}/>
}
function Related({b,p}:{b:boolean;p:Product}){
 const items=list(b).filter(x=>p.related.includes(x.slug))
 return <section className="rv-reel rv-more" aria-label="Related services" aria-roledescription="carousel">
 <h2>More from Raviion{b?" Business":""}</h2>
 <div className="rv-rail" tabIndex={0} aria-label="Related services">
 {items.map((x,i)=><article key={x.slug} aria-roledescription="slide" aria-label={x.name} data-current={i===0}>
 <ProductPortrait slug={x.slug}/><div><small>{x.name}</small><h3>{x.headline}</h3>
 <Link prefetch={false} href={base(b)+"/"+x.slug} className="rv-pill" tabIndex={i===0?0:-1}>{labels[x.slug]}</Link></div>
 </article>)}</div>
 <div className="rv-selectors"><output>1 / {items.length}</output>{items.map((x,i)=><button key={x.slug} type="button" data-index={i} aria-pressed={i===0} aria-label={x.name}><span>{labels[x.slug]}</span></button>)}</div>
 </section>
}
export function ProductPage({b,p}:{b:boolean;p:Product}){
 const {slug}=p
 const work=({invoicing:"newinvoice",inventory:"inventory",accounting:"summary",reports:"reports",accounts:"business-preview"} as Record<string,string>)[slug]
 const services=["airtime","data","electricity","tv","internet","exams"]
 const contact=slug==="partners"
 const action=contact?<Link className="rv-pill" href="/business-login?next=%2Fbusiness%2Fsupport">Contact sales</Link>:<Start b={b}/>
 return <Frame b={b}>
 <section className={"px-hero rv-product "+(b?"px-business":services.includes(slug)||slug==="bills"?"px-services":"")}>
 <div><small>{p.name}</small><h1>{p.headline}</h1><p>{p.intro}</p>
 <div className="rv-actions">{action}<a href="#discover">{slug==="transfers"?"Estimate a transfer":slug==="bills"?"Browse services":"How it works"}</a></div></div>
 <div className="rv-product-art"><ProductPortrait slug={slug} priority/>
 <div className="rv-caption"><Glyph slug={slug}/><div><span>{p.name}</span><strong>{p.benefits[0][0]}</strong></div></div></div></section>
 <div id="discover"/>
 {contact&&<Partnership/>}
 {["airtime","data","bills"].includes(slug)&&<section className="rv-block rv-carriers"><h2>Mobile networks</h2><Networks/></section>}
 {slug==="bills"&&<section className="rv-block"><h2>What needs paying?</h2><Grid b={false} items={personal.filter(x=>services.includes(x.slug))}/></section>}
 <section className="rv-block rv-pair px-story">
 {slug==="transfers"?<TransferEstimate/>:slug==="cards"||slug==="invoicing"?<Film card={slug==="cards"}/>:<ProductVisual b={b} p={p}/>}
 <div><h2>{p.story}</h2><p>{p.body}</p>
 {p.benefits.map(([title,copy],i)=><details key={title} id={"check-"+(i+1)} open={i===0}><summary>{title}</summary><p>{copy}</p></details>)}
 {slug==="registration"&&<a href="https://icrp.cac.gov.ng/public-search">Search CAC records</a>}</div></section>
 {work&&<section className="rv-block"><h2>Inside Raviion Business</h2><Workspace first={work}/></section>}
 <section className="rv-block px-question"><h2>{p.question}</h2><p>{p.answer}</p></section>
 <Motion key={slug}><Related b={b} p={p}/></Motion>
 <section className="rv-block rv-end"><h2>{contact?"Talk to our team":b?"Bring your team to Raviion":"Get started with Raviion"}</h2>{action}</section>
 </Frame>
}

function Partnership(){
 const options=[
  ["Retail","One stock view across branches","A buyer can compare supplier orders with deliveries and see which locations need stock before reordering.","inventory","Inventory tools"],
  ["Professional services","From signed quote to settlement","An agency can follow a customer from estimate to invoice and see the balance left after a deposit.","invoicing","Invoicing tools"],
  ["Employers","A second pair of eyes on payroll","Operations prepares a batch. Finance reviews commissions, deductions and missing details before approval.","payroll","Payroll tools"]
 ]
 return <section className="rv-block"><h2>Where could we work together?</h2>
 <fieldset className="px-options"><legend>Choose your industry</legend>
 {options.map(([title,headline,description,path,label],i)=><div key={path}>
 <label><input name="sector" type="radio" defaultChecked={i===0}/>{title}</label>
 <article><h3>{headline}</h3><p>{description}</p><Link href={biz+"/"+path}>{label}</Link></article></div>)}
 </fieldset></section>
}
