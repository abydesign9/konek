import type {CSSProperties} from "react";
import type {Fees} from "@/lib/cards/programme";
export function cash(code:string,n:number|string){
 return code+" "+(Number(n)/100).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
}
const panel:CSSProperties={display:"flex",flexDirection:"column",padding:18,width:"100%",color:"#20315b",backgroundColor:"white",borderRadius:16,fontSize:14};
const row:CSSProperties={display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",marginTop:11};
const note:CSSProperties={display:"flex",fontSize:13,color:"#4d5d78",lineHeight:1.5,marginTop:13};
const kicker:CSSProperties={display:"flex",fontSize:13,color:"#067456",marginBottom:6};
const heading:CSSProperties={display:"flex",fontSize:21,fontWeight:700};
export type Face={currency:string;ending:string;state:string;form:string;full_name:string;label?:string;held:string;available:string;blocked:boolean;lost:boolean;wallet_linked:boolean};
export function CardFace({card:c,business=false}:{card:Face;business?:boolean}){
 const color=business?"#07564c":"#22315c";
 return <section style={panel}>
  <div style={{display:"flex",position:"relative",overflow:"hidden",flexDirection:"column",backgroundColor:color,color:"#fff",padding:18,borderRadius:17}}>
   {[0,1,2,3].map(i=><div key={i} style={{position:"absolute",right:8+i*7,top:9+i*7,borderRadius:90,width:126-i*14,height:126-i*14,border:"1px solid #ffffff35"}}/>)}
   <div style={{...row,marginTop:0}}><strong style={{fontSize:23}}>Konek</strong><span style={{fontSize:12}}>{business?"BUSINESS":"PERSONAL"}</span></div>
   <div style={{display:"flex",fontSize:13,marginTop:19,color:"#d4eae6"}}>{c.currency+" · "+c.form}</div>
   <div style={{display:"flex",fontSize:16,marginTop:8,letterSpacing:0.5}}> {"••••   ••••   ••••   "+c.ending}</div>
   <div style={{...row,fontSize:13,marginTop:20,gap:6,overflowWrap:"anywhere"}}><span>{c.full_name}</span><span>{c.lost?"Lost":c.blocked&&c.state==="active"?"Locked":c.state}</span></div>
  </div>
  {c.label&&<div style={note}>{c.label}</div>}
  <div style={row}><span>{c.wallet_linked?"Linked wallet":"Available"}</span><strong>{cash(c.currency,c.available)}</strong></div>
  <div style={row}><span>On hold</span><span>{cash(c.currency,c.held)}</span></div>
 </section>;
}
export function FeesView({f,code,linked=false}:{f:Fees;code:string;linked?:boolean}){
 const cost=(n:number)=>cash(code,n);
 const lines=[["Issuance",cost(f.issue)],["Maintenance",cost(f.maintenance)],["Load",linked?"Wallet linked":f.fundRate/1000+"%"],["Authorisation",cost(f.authorization)],["Cross-border",f.foreignRate/1000+"% + "+cost(f.foreignFixed)],["Decline",cost(f.decline)],["Replacement",cost(f.replacement)],["ATM withdrawal","Unavailable"],["Dispute schedule",cost(f.dispute)]];
 return <section style={panel}><span style={kicker}>Simulation only</span><strong style={heading}>{code+" card fees"}</strong>
 {lines.map(([left,right])=><div style={row} key={left}><span>{left}</span><span>{right}</span></div>)}
 {!linked&&<div style={note}>{"Minimum load "+cost(f.minimum)+". Fee floor "+cost(f.floor)+(f.cap==null?".":", capped at "+cost(f.cap)+".")}</div>}
 </section>;
}
export function LoadView({code,n,fee}:{code:string;n:number;fee:number}){
 return <section style={panel}><span style={kicker}>From your {code} wallet</span><strong style={heading}>Review card load</strong>
 <div style={row}><span>Card receives</span><span>{cash(code,n)}</span></div>
 <div style={row}><span>Load fee</span><span>{cash(code,fee)}</span></div>
 <div style={{...row,borderTop:"1px solid #dfe5ef",paddingTop:14}}><strong>Wallet debit</strong><strong>{cash(code,n+fee)}</strong></div>
 <div style={note}>Same currency, 1 to 1. Funds stay reserved until the issuer confirms the load.</div></section>;
}
export function ServiceNote({kind}:{kind:string}){
 const text:Record<string,string[]>={
  lost:["Lost card reported","Spending is blocked locally. Issuer confirmation is pending. Contact support if you see a purchase you don’t recognise."],
  freeze:["Freeze requested","Spending is blocked locally. Keep this card locked until the issuer confirms."],
  load:["Checking your load","The wallet debit is reserved. Check the original reference before trying again."],
  issue:["Verification pending","We reserved the issue fee. Card details stay hidden until the issuer confirms."],
  delivery:["On the way","Delivery to your confirmed test address is pending. Activate only after you receive the card."],
  offline:["Issuer unavailable","New orders and loads are paused. You can still request a local freeze, report a lost card or dispute a purchase."],
  terminated:["Card closed","Keep your receipts. Eligible purchases can still be disputed."],
  rejected:["Order declined","The reserved issue fee was released. Check your verification before placing another order."],
  declines:["Repeated declines","Review your recent purchases. Freeze the card if you don’t recognise them."]};
 const [title,detail]=text[kind]??["Checking "+kind,"Check the original instruction. Do not submit it again."];
 return <section style={panel}><span style={kicker}>Card service</span><strong style={heading}>{title}</strong><div style={note}>{detail}</div>
 <a href="/support" style={{display:"flex",justifyContent:"center",alignItems:"center",minHeight:48,marginTop:14,backgroundColor:"#e0f6ec",borderRadius:12,color:"#075f48"}}>Contact support</a></section>;
}
