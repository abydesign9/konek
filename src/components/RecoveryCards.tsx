import type {CSSProperties} from "react";

export type Order={id:string;kind:string;status:string;when:string;currency:string;minor:number;outstanding:boolean;reason:string|null;ending:string|null};
export type Case={id:string;kind:string;reason:string;since:string;assignment:string};
export type Check={customerName:string;checkId:string;feeMinor:number;totalMinor:number;expiresAt:string};
const types:Record<string,string>={esim:"Travel eSIM",esim_topup:"eSIM top-up",airtime:"Airtime",electricity:"Electricity",data:"Mobile data",cable:"TV subscription"};
const reasons:Record<string,string>={delivery_pending:"Awaiting delivery",cancel_pending:"Cancellation pending",credit_pending:"Supplier credit pending",finance_review:"Refund under review",missing_token:"Token pending",missing_reference:"Awaiting confirmation"};
const card:CSSProperties={display:"flex",flexDirection:"column",padding:18,border:"1px solid #e1e6ee",borderRadius:16,backgroundColor:"white",color:"#22315c",fontSize:15,width:"100%",boxSizing:"border-box"};
const badge:CSSProperties={display:"flex",alignSelf:"flex-start",fontWeight:600,fontSize:13,padding:"6px 10px",borderRadius:12,backgroundColor:"#fff3db",color:"#794005"};
const heading:CSSProperties={display:"flex",marginTop:14,marginBottom:5,fontSize:20,fontWeight:700};
const body:CSSProperties={display:"flex",marginTop:8,fontSize:14,lineHeight:1.5,color:"#465577"};
const action:CSSProperties={display:"flex",alignItems:"center",justifyContent:"center",minHeight:48,padding:"10px 12px",marginTop:16,borderRadius:14,fontWeight:600,backgroundColor:"#22315c",color:"#fff",textDecoration:"none",fontSize:15};
const money=(value:number,currency="NGN")=>currency+" "+(value/100).toLocaleString("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2});
const stamp=(iso:string)=>new Date(iso).toUTCString().slice(5,22)+" UTC";
export function OrderCard({item}:{item:Order}) {
  const label=(item.reason&&reasons[item.reason])||(item.outstanding?"Processing":item.status==="delivered"?"Delivered":item.status==="refunded"?"Refunded":item.status==="failed"?"Failed":"Check receipt");
  return <article style={card}>
    <span style={item.outstanding?badge:{...badge,backgroundColor:"#edf2fa",color:"#22315c"}}>{label}</span>
    <h2 style={heading}>{types[item.kind]||"Payment"}</h2>
    <strong style={{display:"flex",fontSize:22}}>{money(item.minor,item.currency)}</strong>
    <p style={body}>{stamp(item.when)}</p>
    <p style={body}>{"Order "+item.id.slice(0,8)+(item.ending?" · Ends "+item.ending:"")}</p>
    {item.outstanding && <p style={body}>Keep this receipt. Check the original order before paying again.</p>}
    <a style={action} href={(item.kind==="esim"?"/esim/":"/wallet/receipt/")+item.id}>{item.kind==="esim"?"View eSIM order":"View original receipt"}</a>
  </article>;
}
export function BillSummary({check}:{check:Check}) {
  return <section style={card}>
    <span style={{...badge,color:"#166246",backgroundColor:"#e4f7ee"}}>Verified · Simulation</span>
    <h2 style={heading}>{check.customerName}</h2>
    <p style={body}>{"Service fee · "+money(check.feeMinor)}</p>
    <strong style={{display:"flex",fontSize:18,marginTop:12}}>{"Total · "+money(check.totalMinor)}</strong>
    <p style={body}>{"Valid until "+stamp(check.expiresAt)}</p>
    <p style={body}>Check the recipient and amount before you enter your PIN.</p>
  </section>;
}
export function CaseCard({item,claim,busy}:{item:Case;claim:()=>void;busy:boolean}){
  return <article style={card}>
    <span style={badge}>{reasons[item.reason]||"Review required"}</span>
    <h3 style={heading}>{types[item.kind]||"Payment"}</h3>
    <p style={body}>{"Since "+stamp(item.since)}</p>
    <p style={body}>{"Order "+item.id.slice(0,8)}</p>
    <p style={body}>{item.reason==="finance_review"?"Match the supplier credit in the refund panel. A different reviewer must approve.":"Check the original supplier instruction. Keep the hold until the outcome is confirmed."}</p>
    {item.assignment==="open"?<button style={action} onClick={claim} disabled={busy}>Take this case</button>:
    <span style={body}>{item.assignment==="mine"?"Assigned to you":"Assigned to another reviewer"}</span>}
  </article>;
}
