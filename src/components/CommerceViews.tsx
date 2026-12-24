import type {CSSProperties} from "react";
export const money=(n:number|string,c="USD")=>c+" "+(Number(n)/100).toLocaleString("en-GB",{minimumFractionDigits:2,maximumFractionDigits:2});
const box:CSSProperties={display:"flex",flexDirection:"column",backgroundColor:"white",color:"#22315c",padding:18,borderRadius:18,minWidth:0,overflowWrap:"anywhere",width:"100%",fontSize:14};
const line:CSSProperties={display:"flex",justifyContent:"space-between",flexWrap:"wrap",marginTop:13};
const tag:CSSProperties={display:"flex",fontWeight:700,color:"#08765f",fontSize:12,letterSpacing:1,marginBottom:12};
const note:CSSProperties={display:"flex",fontSize:13,color:"#53647c",lineHeight:1.5,marginTop:14};
export function Summary({label,title,amount,rows,detail,dark=false}:{label:string;title:string;amount:string;rows:string[][];detail:string;dark?:boolean}){
 return <section style={{...box,...dark?{backgroundColor:"#22315c",color:"white"}:{}}}>
 <div style={{...tag,color:dark?"#8ceac8":"#08765f"}}>{label}</div>
 <strong style={{display:"flex",fontSize:19}}>{title}</strong>
 <div style={{display:"flex",fontSize:25,fontWeight:700,marginTop:6}}>{amount}</div>
 {rows.map(([k,v])=><div key={k} style={line}><span>{k}</span><strong>{v}</strong></div>)}
 <div style={{...note,color:dark?"#d9e1f8":"#53647c"}}>{detail}</div></section>;
}
export type Bill={payee:string;reference:string;state:string;due:string;paid:string;total:string;version:string;returned?:string};
export function Invoice({bill:b}:{bill:Bill}){
 const refunded=Number(b.returned)>0;
 const amount=refunded?money(Number(b.returned)):money(Number(b.total)-Number(b.paid));
 return <Summary dark label={(refunded?"REFUND · ":"USD INVOICE · ")+b.reference} title={b.payee} amount={amount} rows={[["Total",money(b.total)],["Paid",money(b.paid)],...(refunded?[["Net paid",money(Number(b.paid)-Number(b.returned))]]:[]),["Status",b.state]]} detail={(refunded?"Refund recorded against the original payment. No further payment is due on this link.":"Due "+b.due.slice(0,10))+" · Simulation only. No real funds will move."}/>;
}
export function Run({kind,total,states}:{kind:string;total:string;states:string[]}){
 const count=(s:string)=>states.filter(x=>x===s).length;
 const n=count("paid"),f=count("failed"),u=count("unknown");
 return <Summary label={kind.toUpperCase()} title={!n&&!u&&!f?"Awaiting approval":n===states.length?"Complete":f===states.length?"Failed":n?"Partially complete":"Checking transfers"} amount={money(total,"NGN")} rows={[["Successful",String(n)],["Rejected",String(f)],["Awaiting confirmation",String(u)]]} detail={u?"Keep unknown transfers reserved. Only confirmed rejections can be retried.":"The total includes all transfer fees."}/>;
}
