import type {CSSProperties} from "react";
const box:CSSProperties={display:"flex",flexDirection:"column",width:"100%",borderRadius:16,padding:19,color:"#22315c",backgroundColor:"#fff",fontSize:14};
const line:CSSProperties={display:"flex",flexWrap:"wrap",justifyContent:"space-between",marginTop:12};
const label:CSSProperties={display:"flex",color:"#087052",fontSize:13,marginBottom:9};
const foot:CSSProperties={display:"flex",paddingTop:13,marginTop:14,borderTop:"1px solid #d9e0ec",fontSize:13,color:"#536382"};
const title:CSSProperties={display:"flex",fontSize:23,marginBottom:4};
export function money(code:string,n:string|number){
  const digits=String(n).replace("-","").padStart(3,"0");
  return (String(n).startsWith("-")?"-":"")+code+" "+digits.slice(0,-2).replace(/\B(?=(\d{3})+(?!\d))/g,",")+"."+digits.slice(-2);
}
export function time(s:string){return new Date(s).toISOString().slice(0,16).replace("T"," ")+" UTC";}
export interface Quote {id:string;source:string;gross:string;fee:string;net:string;rate:number;recipient:string|null;ending:string|null;destination:string|null;state:string;expires_at:string;events:{stage:string;at:string}[]|null}
export interface RequestInfo {id:string;txn?:string;token?:string;amount:string;currency:string;purpose:string;payee:string;expires_at:string;state:string}
export interface Account {id:string;currency:string;account_number:string;full_name:string;bank_name:string;routing_number:string;receive_until:string;payer_class:string}
export interface Receipt {id:string;currency:string;gross:string;fee:string;net:string;state:string;type:string}
export const stages:Record<string,string>={reserved:"Funds reserved",converted:"Converted",sent:"Sent to bank",received:"Received by bank recipient",failed:"Conversion failed",payout_failed:"Payout failed",returned:"Returned",expired:"Expired",quoted:"Review quote"};
export function ReceiveCard({a}:{a:Account}){
 return <section style={{...box,backgroundColor:"#20315d",color:"white"}}>
   <span style={{...label,color:"#9eecc8"}}>{a.currency+"  /  Test receiving details"}</span>
   <strong style={title}>{a.full_name}</strong>
   <div style={line}>{a.bank_name}</div><div style={line}>{a.account_number}</div>
   <div style={line}><span>Network</span><span>{a.routing_number}</span></div>
   <div style={line}><span>Allowed sender</span><span>{a.payer_class}</span></div>
   <div style={{...foot,color:"#e1ecff"}}>{"Test only · Expires "+time(a.receive_until)}</div>
 </section>;
}
export function QuoteCard({q}:{q:Quote}){
 return <section style={box}>
  <span style={label}>{q.recipient?"UK to Nigeria · Family support":"Wallet conversion"}</span>
  <strong style={title}>{money(q.source,q.gross)}</strong>
  <div style={line}><span>Test fee</span><span>{money(q.source,q.fee)}</span></div>
  <div style={line}><span>Rate</span><span>{"1 "+q.source+" = "+q.rate+" NGN"}</span></div>
  <div style={line}>{q.recipient?q.recipient+" •••• "+q.ending:"Your NGN wallet"}</div>
  <strong style={{...line,fontSize:20,color:"#087052"}}>{money("NGN",q.net)}</strong>
  <div style={foot}>{"Konek Lab · Wallet · About 3 min"}</div>
  <span style={{display:"flex",marginTop:7,fontSize:13}}>{"Quote ends "+time(q.expires_at)}</span>
 </section>;
}
export function StageCard({q}:{q:Quote}){
 const detail:Record<string,string>={reserved:"Awaiting conversion. Keep this reference and do not resend.",sent:"Bank delivery is still unconfirmed.",payout_failed:"Conversion completed. The NGN is in your wallet.",returned:"The bank returned the NGN to your wallet.",failed:"Your source funds were released.",converted:q.recipient?"NGN held for bank payout.":"NGN added to your wallet.",received:"The test bank confirmed receipt."};
 return <section style={box}><span style={label}>{stages[q.state]}</span>
   <strong style={title}>{money("NGN",q.net)}</strong>
   <div style={line}>{q.recipient?q.recipient+" •••• "+q.ending:"Your NGN wallet"}</div>
   <div style={line}>{money(q.source,q.gross)+" · Fee "+money(q.source,q.fee)}</div>
   <div style={foot}>{detail[q.state]??"Check your payment status."}</div>
   <div style={line}>{"Reference "+q.id.slice(0,8).toUpperCase()}</div>
   <a href="/support" style={{display:"flex",alignItems:"center",minHeight:46,color:"#09654b"}}>Get help with this payment</a>
 </section>;
}
export function RequestCard({r}:{r:RequestInfo}){
 return <section style={box}><span style={label}>{"Payment request · "+(r.state||"open")}</span>
  <strong style={title}>{money(r.currency,r.amount)}</strong><div style={line}>{"For "+r.payee}</div>
  <div style={line}>{r.purpose}</div><div style={foot}>{"Expires "+time(r.expires_at)}</div>
 </section>;
}
export function CreditCard({r}:{r:Receipt}){
 return <section style={box}><span style={label}>{(({dollar_inflow:"International deposit",va_inflow:"Account deposit",request_credit:"Payment received",fund_wallet:"Wallet deposit",withdrawal:"Withdrawal"} as Record<string,string>)[r.type]??r.type)+" · "+r.state}</span>
  <strong style={title}>{money(r.currency,r.net)}</strong>
  <div style={line}><span>Gross</span><span>{money(r.currency,r.gross)}</span></div>
  <div style={line}><span>Fee</span><span>{money(r.currency,r.fee)}</span></div>
  <div style={foot}>{"Net amount · "+money(r.currency,r.net)}</div>
  <a href={"/wallet/receipt/"+r.id} style={{display:"flex",minHeight:46,alignItems:"center",color:"#087052"}}>Open original receipt</a>
 </section>;
}
