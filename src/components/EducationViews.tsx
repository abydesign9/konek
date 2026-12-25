import type {CSSProperties} from "react";
export const cash=(minor:number|string,ccy="GBP")=>ccy+" "+(Number(minor)/100).toLocaleString("en-GB",{maximumFractionDigits:2});
const panel:CSSProperties={display:"flex",flexDirection:"column",background:"white",color:"#20315b",borderRadius:16,padding:18,fontSize:14,width:"100%"};
const row:CSSProperties={display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",marginTop:12};
const title:CSSProperties={display:"flex",fontWeight:700,fontSize:20,lineHeight:1.3};
const tag:CSSProperties={display:"flex",fontSize:12,color:"#087457",marginBottom:8,letterSpacing:1};
const note:CSSProperties={display:"flex",color:"#50617a",fontSize:13,lineHeight:1.5,marginTop:12};
const big:CSSProperties={display:"flex",fontSize:26,fontWeight:700,marginTop:8};
export function School({name,country,method,expires}:{name:string;country:string;method:string;expires:string}){
 return <section style={panel}><div style={tag}>{country.toUpperCase()}</div><strong style={title}>{name}</strong>
 <div style={{...row,background:"#e7f7ef",color:"#06654f",borderRadius:12,padding:12,marginTop:16}}><span>Payment rule</span><strong>{method}</strong></div>
 <div style={note}>{"Instructions expire "+expires+". Check your invoice reference before inviting anyone."}</div></section>;
}
export type Share={amount:string;state:string;returned:string;reserved:boolean};
export function Progress({total,shares,purpose}:{total:string;shares:Share[];purpose:string}){
 const stages=["pledged","initiated","received","delivered","allocated"];
 const amounts=stages.map((_,i)=>shares.reduce((n,s)=>n+(s.reserved&&stages.indexOf(s.state)>=i?Number(s.amount):0),0));
 const returned=shares.reduce((n,s)=>n+Number(s.returned),0);
 return <section style={panel}><div style={{display:"flex",flexDirection:"column",padding:16,borderRadius:16,backgroundColor:"#20315b",color:"white"}}>
 <div style={{display:"flex",color:"#b9e9dc",fontSize:13}}>{purpose+" · Invoice total"}</div><strong style={big}>{cash(total)}</strong>
 <div style={{display:"flex",height:7,backgroundColor:"#51618a",borderRadius:8,marginTop:15}}>
 <div style={{display:"flex",width:100*amounts[3]/Number(total)+"%",backgroundColor:"#69dfb0",borderRadius:8}}/></div>
 <div style={{...row,fontSize:12}}><span>Delivered to school</span><span>{Math.round(amounts[3]*100/Number(total))+"%"}</span></div></div>
 {["Pledged","Initiated","Provider received","School received","School allocated"].map((label,i)=><div style={row} key={label}><span>{label}</span><strong>{cash(amounts[i])}</strong></div>)}
 {returned>0&&<div style={row}><span>Returned to payers</span><strong>{cash(returned)}</strong></div>}
 <div style={note}>Stages are cumulative. Only the school can confirm allocation to your student record.</div></section>;
}
export function Sponsor({payee,amount,expires,state}:{payee:string;amount:string;expires:string;state:string}){
 return <section style={{...panel,backgroundColor:"#09594e",color:"white"}}><div style={{...tag,color:"#bcf5de"}}>SPONSOR REQUEST</div>
 <strong style={title}>{payee}</strong><div style={big}>{cash(amount)}</div>
 <div style={row}><span>{state}</span><span>{"Until "+expires.slice(0,10)}</span></div>
 <div style={{...note,color:"#d7f7e8"}}>A pledge is a promise. No money leaves your account when you accept.</div></section>;
}
export function Quote({amount,ngn,until}:{amount:string;ngn:string;until:string}){
 return <section style={panel}><div style={tag}>REVIEW PAYMENT</div><strong style={title}>Exact transfer amount</strong>
 <strong style={big}>{cash(ngn,"NGN")}</strong><div style={row}><span>School receives</span><strong>{cash(amount)}</strong></div>
 <div style={note}>{"Valid until "+new Date(until).toISOString().slice(0,16).replace("T"," ")+" UTC. Use only this request and amount."}</div>
 <div style={{...note,backgroundColor:"#fff3d9",padding:12,borderRadius:12,color:"#794510"}}>Simulation only. Do not send money.</div></section>;
}
export function ReturnView({amount,returned,fx}:{amount:string;returned:string;fx:string|null}){
 return <section style={panel}><div style={tag}>ORIGINAL PAYER</div><strong style={title}>{Number(returned)===Number(amount)?"Fully returned":Number(returned)>0?"Partially returned":"Refund requested"}</strong>
 <div style={row}><span>Original payment</span><strong>{cash(amount)}</strong></div>
 <div style={row}><span>Returned</span><strong>{cash(returned)}</strong></div>
 <div style={row}><span>FX difference</span><span>{fx===null?"Pending":cash(fx,"NGN")}</span></div>
 <div style={note}>The institution decides each refund. Visa refusal does not guarantee a return.</div></section>;
}
export function Estimate({monthly,months,rate}:{monthly:number;months:number;rate:number}){
 return <section style={panel}><div style={tag}>STUDY FINANCE · 24 DEC 2026</div><strong style={title}>Estimated monthly cost</strong>
 <strong style={big}>{cash(Math.round(monthly*100))}</strong><div style={row}><span>{months+" months"}</span><span>{rate+"% annual interest"}</span></div>
 <div style={note}>Fixed rate, equal monthly payments, fees excluded. A lender checks eligibility, decides, funds and collects. This is not a loan offer.</div></section>;
}
