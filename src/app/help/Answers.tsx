"use client"
import {useState} from "react"
const topics=[
 ["Transfers","My transfer is pending. Should I send it again?","Check the latest status in your activity first. If it still says pending, keep the reference and contact support before sending again."],
 ["Cards","I don’t recognise a card payment. What should I do?","Open the card controls and freeze the card. Check the merchant, date and amount, then report the transaction through your account."],
 ["Bills","Where can I find my electricity token?","Open the payment in your activity and check its receipt. If a completed prepaid payment has no token, send support the payment reference and provider name."],
 ["Travel","My eSIM is installed but I can’t get online.","Check that your plan covers your location and has data left. Select the eSIM for mobile data and check its activation instructions."],
 ["Business","How do I follow up on an unpaid invoice?","Check the due date and outstanding balance. Match recent payments to the invoice reference before sending a reminder."],
 ["Access","I can’t log in. Where do I start?","Choose the sign-in page for your account type. Check your email address and use the password recovery link if needed. Never share a PIN, password or verification code."],
 ["Business","Which details help with a payroll query?","Include the pay period, batch reference and the status shown in your workspace. Leave staff bank details out of the message."],
 ["Transfers","My recipient hasn’t received the money. What should I check?","Open the receipt and compare the destination, currency and amount with what you intended to send. If the status says completed, give support the reference and date."]
]
export function Answers(){
 const [query,setQuery]=useState("")
 const matches=topics.filter(row=>query.toLowerCase().trim().split(/\s+/).every(word=>row.join(" ").toLowerCase().includes(word)))
 return <section className="rv-block jr-answers" id="answers"><div><h2>Find an answer</h2>
 <input type="search" aria-label="Search help topics" placeholder="Try pending transfer or eSIM" value={query} onChange={e=>setQuery(e.target.value)}/>
 <p role="status">{matches.length?matches.length+" matching "+(matches.length===1?"answer":"answers"):"Try another term or choose a support team below."}</p></div>
 <div>{matches.map(([category,q,a])=><details key={q}><summary><small>{category}</small>{q}</summary><p>{a}</p></details>)}</div></section>
}
