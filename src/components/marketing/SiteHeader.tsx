"use client"
import Link from "next/link"
import Image from "next/image"
import {useEffect,useRef,useState} from "react"
import "./marketing.css"

export function SiteHeader({business=false,links}:{business?:boolean;links?:string[][]}){
 const head=useRef<HTMLElement>(null)
 const [mobile,setMobile]=useState(false)
 const [open,setOpen]=useState("")
 const home=business?"/business-solutions":"/"
 const menus:Record<string,string[][]>={
  Products:links??[["Personal","/personal"],["Business","/business-solutions"],["Connectivity","/connectivity"]],
  Resources:[["How it works",home+"#start-personal"],["FAQs",home+"#questions"],...(business?[["Contact sales","/business-login?next=%2Fbusiness%2Fsupport"]]:[["Supported countries","/#coverage"],["Help centre","/help"],["Video guides","/help/videos"]]),["About us","/about"],["Blog","/company/blog"],["Careers","/company/careers"]]
 }
 function groups(title:string,items:string[][]){
  const sections=title==="Resources"?
   [["Explore",items.slice(0,-3)],["Company",items.slice(-3)]] as const:
   business?[["Sales & accounts",["accounts","invoicing","inventory","customers"]],["Finances",["payments","expenses","payroll","accounting","reports"]],["Company",["registration","team","partners"]]] as const:
   [["Money",["transfers","wallets","cards","receive","exchange","local"]],["Bills & mobile",["bills","airtime","data","electricity","tv","internet"]],["Travel & study",["esim","top-ups","education","exams"]]] as const
  return sections.map(([name,options])=>{
   const entries=items.filter(item=>options.some(option=>typeof option==="string"?item[1].endsWith("/"+option):item===option))
   return entries.length?<section key={name}><strong>{name}</strong>{entries.map(([text,url])=><Link prefetch={false} href={url} key={url}>{text}</Link>)}</section>:null
  })
 }
 function close(){setOpen("");setMobile(false)}
 useEffect(()=>{
  function outside(e:Event){if(!head.current?.contains(e.target as Node))close()}
  document.addEventListener("pointerdown",outside)
  document.addEventListener("focusin",outside)
  return ()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("focusin",outside)}
 },[])
 return <header className="rv-top" ref={head} onClick={e=>{if((e.target as Element).closest("a"))close()}} onKeyDown={e=>{
  if(e.key!=="Escape")return
  head.current?.querySelector<HTMLButtonElement>(open?"#rv-"+open:".rv-burger")?.focus()
  if(open)setOpen("");else close()
 }}>
 <Link prefetch={false} className="rv-word" href={home}><Image src="/brand/raviion-v7.svg" width={35} height={35} alt=""/>raviion{business&&<small>Business</small>}</Link>
 <div className="rv-switch"><Link prefetch={false} aria-current={!business?"true":undefined} href="/">Personal</Link><Link prefetch={false} aria-current={business?"true":undefined} href="/business-solutions">Business</Link></div>
 <button className="rv-burger" aria-expanded={mobile} aria-controls="rv-links" onClick={()=>{setMobile(!mobile);setOpen("")}}>{mobile?"Close":"Menu"}</button>
 <nav id="rv-links" aria-label="Main" data-expanded={mobile}>
 {Object.entries(menus).map(([title,items])=><div key={title}>
 <button id={"rv-"+title} aria-controls={"panel-"+title} aria-expanded={open===title} onClick={()=>setOpen(open===title?"":title)}>{title} <span aria-hidden>⌄</span></button>
 <div className="rv-menu" id={"panel-"+title} hidden={open!==title}>
 {title==="Products"&&!links?items.map(([name,url])=><Link prefetch={false} href={url} key={url}>{name}</Link>):groups(title,items)}
 {title==="Products"&&links&&<Link prefetch={false} className="rv-feature" href={business?"/business-solutions/inventory":"/personal/esim"}>
 <Image src={business?"/landing/products/inventory.jpg":"/landing/products/esim.jpg"} alt="" width={290} height={290}/>
 <span>{business?"Track your stock":"Travel with an eSIM"}</span></Link>}
 </div>
 </div>)}
 <Link prefetch={false} href={business?home+"#pricing":"/pricing"}>Pricing</Link>
 <Link prefetch={false} className="rv-login" href={business?"/business-login":"/login"}>Log in</Link>
 <Link prefetch={false} className="rv-pill" href={business?"/business-signup":"/signup"}>{business?"Start application":"Get started"}</Link>
 </nav></header>
}
