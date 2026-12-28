import {invoiceLayouts} from "@/lib/books/model";
import {money} from "@/lib/books/math";
import type {CSSProperties} from "react";

type Props={brand:string;ink?:string;customer?:string;currency:string;total?:number;lines?:{name:string;quantity:number;price:number;discount:number}[];
  selected?:string;onChoose:(label:string)=>void};
export function Layouts({brand,ink,customer,currency,total,lines,selected,onChoose}:Props){
 return <section className="rv-layouts" aria-label="Invoice layouts">
 {invoiceLayouts.map((label,i)=><button key={label} type="button" aria-pressed={label===selected} onClick={()=>onChoose(label)}>
   <span className="rv-frame"><span className="rv-paper" data-layout={label} style={{"--ink":ink||"#5144dc"} as CSSProperties}>
    <span className="mast"><b>{brand}</b><b>INVOICE</b></span>
    <span className="rv-mini-party">Prepared for <b>{customer||"Customer"}</b></span>
    <span className="rv-mini-line"><b>Description</b><b>Amount</b></span>
    {lines?.length&&total!==undefined?lines.slice(0,3).map((l,k)=><span className="rv-mini-line" key={k}>
      <span>{l.name||"Item"} × {l.quantity}</span><span>{money(l.price*l.quantity-l.discount,currency)}</span>
    </span>):[1,2,3].map(k=><span className="rv-mini-line" key={k}><i style={{width:(36+(i+k)%4*7)+"%"}}/><i/></span>)}
    <span className="invoice-total"><b>Total</b><b>{total===undefined?currency:money(total,currency)}</b></span>
    <span className="rv-mini-footer">{brand} · {currency}</span>
   </span></span><span>{label}</span></button>)}
 </section>;
}
