import Link from "next/link"
import {Frame,meta,Picture} from "@/components/marketing/Showcase"
export const viewport={width:"device-width",initialScale:1,maximumScale:5}
export const metadata=meta("Pricing | Raviion","Compare personal and business pricing, transfer fees and exchange rates.","/pricing","journal/pricing")
const plans=[
 {name:"Personal",title:"No monthly subscription",text:"Choose a service to see which costs to check before you pay.",url:"/#transfer-estimate",label:"Estimate a transfer",rows:[
 ["Money transfers","Compare the total you’ll pay with the amount your recipient gets. Check when the rate expires.","/personal/transfers"],
 ["Currency exchange","Check the rate for the currencies you selected and the balance you’ll receive after fees.","/personal/exchange"],
 ["Travel eSIM","Compare the price, coverage, data allowance and number of days included in the plan.","/personal/esim"],
 ["Bills and airtime","Check the provider, the amount going to the account and any service fee.","/personal/bills"]]},
 {name:"Business",title:"A quote for your business",text:"Tell us about your team, locations and monthly activity so we can price the services you need.",url:"/business-login?next=%2Fbusiness%2Fsupport",label:"Sign in to request a quote",rows:[
 ["Team access","Count the people who need access and list who can prepare, approve and review payments.","/business-solutions/team"],
 ["Invoicing and sales","Estimate how many invoices you send each month. Ask about collection charges separately.","/business-solutions/invoicing"],
 ["Payroll and payments","Include your headcount and how often you pay staff. Request separate software and transaction costs.","/business-solutions/payroll"],
 ["Stock and reporting","List the locations you manage and the stock records you need to import.","/business-solutions/inventory"]]}
]
export default function Page(){
 return <Frame b={false}>
 <section className="jr-hero"><div><small>Pricing</small><h1>Know the cost <em>before you pay.</em></h1>
 <p>Sending money home? Compare what leaves your wallet with what reaches the other account.</p>
 <div className="rv-actions"><Link href="/#transfer-estimate" className="rv-pill">Estimate a transfer</Link><a href="#pricing">Compare services</a></div></div>
 <Picture priority photo="journal/pricing"/></section>
 <section id="pricing" className="jr-prices rv-block"><h2>What will it cost?</h2>
 {plans.map(({name,title,text,rows,url,label},i)=><div key={name} className="jr-plan">
 <input type="radio" name="pricing" id={"plan"+i} defaultChecked={!i}/><label htmlFor={"plan"+i}>{name}</label>
 <div className="jr-price-body"><aside><h3>{title}</h3><p>{text}</p><Link prefetch={false} className="rv-pill" href={url}>{label}</Link></aside>
 <div>{rows.map(([service,description,link])=><article key={service}><h3><Link href={link}>{service}</Link></h3><p>{description}</p></article>)}</div></div></div>)}
 </section>
 <section className="rv-block jr-split"><Picture photo="journal/quote"/><div><small>Business pricing</small><h2>Get an itemised quote</h2><p>Ask for a breakdown of recurring software costs, one-off setup costs and fees per payment. Check which limits apply as your team grows.</p><Link href="/business-solutions#pricing">Business pricing</Link></div></section>
 <section className="rv-block"><h2>Questions about costs</h2>
 <details><summary>Why did my transfer estimate change?</summary><p>Exchange rates can change. If the quote has expired, get a fresh one and compare the total and the recipient amount again.</p></details>
 <details><summary>What if I can’t see a fee?</summary><p>A missing fee doesn’t mean the service is free. Check the final quote or <Link href="/help">ask support</Link> before you continue.</p></details>
 <details><summary>How can I compare two quotes?</summary><p>Use the same currencies and amount. If you want a specific amount to arrive, compare the total cost of delivering that amount with each quote.</p></details></section>
 </Frame>
}
