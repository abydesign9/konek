import Image from "next/image";
import Link from "next/link";
import "./portalAccess.css";

export function PortalStory({staff=false}:{staff?:boolean}){
 return <aside className="rv-story">
  <svg viewBox="0 0 700 730" preserveAspectRatio="none" fill="none" aria-hidden="true">
   {Array.from({length:27},(_,i)=><path key={i}
    d={`M-55 ${325+i*10} C230 ${760+i*10} 382 ${90+i*13} 765 ${195+i*14}`}
    stroke={i%4===0?"#a9f4ef":"#d9e4ff"} strokeWidth="2" opacity={.19+i*.015}/>)}
  </svg>
  <Link href="/" className="rv-story-brand" aria-label="Raviion home">
   <Image width={38} height={38} src="/brand/raviion-v7.svg" alt=""/>
   <span>{staff?"Raviion":"Ravion"}<small>{staff?"Admin":"Business"}</small></span>
  </Link>
  <div><h2>{staff?<>Raviion<br/>operations.</>:<>Your business,<br/>at a glance.</>}</h2>
   <p>{staff?"Review activity, resolve cases and support your customers.":"Track sales, payments and outstanding invoices in one place."}</p></div>
  <small>{staff?"Raviion Admin":"Ravion Business"} &nbsp; / &nbsp; Nigeria</small>
 </aside>
}
