import type {CSSProperties} from "react";
const panel:CSSProperties={display:"flex",flexDirection:"column",padding:18,borderRadius:20,backgroundColor:"white",fontSize:14,color:"#21315b",width:"100%"};
const row:CSSProperties={display:"flex",flexWrap:"wrap",justifyContent:"space-between",gap:6,marginTop:12};
export function Checkpoint({section,title,detail,rows,warning=false,action,onClick}:{section:string;title:string;detail:string;rows:string[][];warning?:boolean;action?:string;onClick?:()=>void}){
 const accent=warning?"#924b0d":"#08624f";
 return <section style={panel}>
 <div style={{display:"flex",alignItems:"center",alignSelf:"flex-start",padding:"6px 10px",fontSize:11,fontWeight:700,letterSpacing:1,borderRadius:20,color:accent,backgroundColor:warning?"#fff2da":"#e2f8ef"}}>{section}</div>
 <strong style={{display:"flex",fontSize:21,marginTop:14,lineHeight:1.3}}>{title}</strong>
 {rows.map(([k,v])=><div key={k} style={row}><span>{k}</span><strong>{v}</strong></div>)}
 <p style={{display:"flex",borderTop:"1px solid #e3e9f0",paddingTop:12,color:"#4c5e78",marginTop:15,marginBottom:0,fontSize:13,lineHeight:1.5,whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{detail}</p>
 {action&&<button type="button" onClick={onClick} style={{display:"flex",minHeight:48,alignItems:"center",justifyContent:"center",backgroundColor:"#20315b",borderRadius:12,marginTop:16,width:"100%",fontWeight:700,color:"white",padding:"10px 12px"}}>{action}</button>}
 </section>;
}
export function Evidence({reference,body}:{reference:string;body:string}){
 return <Checkpoint section="SUPPORTING MEMO" title="Review before approval" rows={[["Reference",reference],["Review window","15 minutes"]]} detail={body}/>;
}
export function Reminder({onClick}:{onClick?:()=>void}){
 return <Checkpoint section="OPTIONAL" title="Invoice reminders" rows={[["Frequency","Daily"],["Delivery","Konek inbox"]]} detail="Sign in to receive a reminder. No automatic debit. Notices stop when the invoice is paid, disputed or cancelled." action="Remind me in Konek" onClick={onClick}/>;
}
export function Restriction({category,scope,due,onClick}:{category:string;scope:string;due:string;onClick?:()=>void}){
 return <Checkpoint warning section="RESTRICTED" title="Review business hold" rows={[["Review area",category],["Blocked",scope],["Review by",due]]} detail="The hold stays active until an independent reviewer releases it. Existing payment records remain accessible." action={onClick?"Review and release hold":undefined} onClick={onClick}/>;
}
export function Terms({service,version,notice,ceiling,fee,enabled}:{service:string;version:number;notice:string;ceiling:number;fee:number;enabled:boolean}){
 const c=service==="payroll"?"NGN":"USD";
 const fmt=(v:number)=>c+" "+(Number(v)/100).toLocaleString("en-GB");
 return <Checkpoint section={"INTERNAL · V"+version} title={service==="payroll"?"Payroll terms":"Invoice terms"} rows={[["Route",c+" fixture"],["Order ceiling",fmt(ceiling)],["Fee",fmt(fee)],["New orders",enabled?"Allowed in lab":"Paused"]]} detail={notice}/>;
}
export function Contribution({fees,cost,loss,net,currency}:{fees:string;cost:string|null;loss:string|null;net:string|null;currency:string}){
 const fmt=(n:string|null)=>n===null?"Unavailable":currency+" "+(Number(n)/100).toLocaleString("en-GB",{minimumFractionDigits:2});
 return <Checkpoint section="FINANCE" title="Net contribution" rows={[["Fees",fmt(fees)],["Provider cost",fmt(cost)],["Losses",fmt(loss)],["Net",fmt(net)]]} detail={net===null?"Missing or mismatched provider evidence. Reconcile before signing off.":"Costs and losses match the selected synthetic transactions."} warning={net===null}/>;
}

export function InvoicePause({onStop}:{onStop:()=>void}){
 return <Checkpoint warning section="PAYMENTS PAUSED" title="Keep your original invoice"
  rows={[["New payments","Unavailable"],["Payment history","Available"]]}
  detail="You can still check amounts paid and refunded. If you already tried to pay, keep your receipt and contact the business before trying again."
  action="Stop reminders" onClick={onStop}/>;
}
