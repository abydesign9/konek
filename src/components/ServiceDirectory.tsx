"use client";

import Link from "next/link";
import {useState,useEffect} from "react";
import {everyday} from "./V7Panels";
import {V7Icon,type Glyph} from "./V7Icon";

type Item=[string,string,Glyph];
const groups:{title:string;items:Item[]}[]=[
  {title:"Everyday bills",items:everyday},
  {title:"Money & cards",items:[
    ["Send & convert","/wallet/money","repeat"],
    ["My cards","/cards","credit-card"],
    ["Wallets","/wallet","landmark"],
    ["Activity","/transactions","history"]
  ]},
  {title:"Travel & learning",items:[
    ["Travel eSIMs","/marketplace","globe"],["My eSIMs","/esim","signal"],
    ["Education","/education","graduation-cap"],["Exam PIN","/buy/exam-pin","book-open"]
  ]},
  {title:"More top-ups",items:[
    ["International airtime","/buy/intl-topup","globe"],["International data","/buy/data-topup","radio"],
    ["Router & MiFi","/buy/router-mifi","router"],["Voice","/voice","phone-call"],
    ["Gift cards","/buy/gift-card","gift"],["Betting wallet","/buy/betting","trophy"]
  ]},
];
const synonyms:Record<string,string>={
  "/buy/data":"mobile internet bundle","/buy/cable":"television dstv gotv",
  "/buy/electricity":"power light meter","/wallet/money":"transfer exchange currency",
  "/buy/airtime":"recharge credit phone","/education":"tuition school fees",
  "/buy/router-mifi":"wifi internet","/marketplace":"roaming sim"
};

const explore:Item[]=[
  ["International transfers","/wallet/money?tab=Send","globe"],
  ["Education payments","/education","graduation-cap"],
  ["Travel eSIM","/marketplace","plane"],
  ["Currency conversion","/wallet/money?tab=Exchange","repeat"]
];
const descriptions=["Send money abroad","Fees, students and payment tracking","Find a plan or install one","Exchange between wallets"];
const items:Item[]=[...explore,...groups.flatMap(g=>g.items).filter(([,url])=>!explore.some(i=>i[1]===url)),
  ["Request a payment","/wallet/money?tab=Request","arrow-down-left"],["Statements","/wallet/history","receipt"],["Support","/support","headphones"]];
const defaults=[...everyday,explore[1],explore[2],explore[0]].map(i=>i[1]);
const labels:Record<string,string>={"/buy/data":"Data","/buy/cable":"TV","/wallet/money?tab=Send":"Send abroad","/education":"Education","/wallet/money?tab=Exchange":"Convert"};
const valid=(v:unknown):v is string=>typeof v==="string"&&items.some(i=>i[1]===v);
function read(key:string,fallback:string[]){
  try{
    const raw=JSON.parse(localStorage.getItem(key)??"null");
    if(Array.isArray(raw))return [...new Set(raw.filter(valid))].slice(0,7);
  }catch{}
  return fallback;
}
function keys(account:string){return "raviion.quick."+account}
function remember(account:string,url:string){
  const key=keys(account)+".recent";
  try{localStorage.setItem(key,JSON.stringify([url,...read(key,[]).filter(u=>u!==url)].slice(0,4)))}catch{}
}
function useShortcuts(account:string){
  const [fav,setFav]=useState(defaults);
  const [recent,setRecent]=useState<string[]>([]);
  useEffect(()=>{
    function refresh(){
      setFav(read(keys(account),defaults));
      setRecent(read(keys(account)+".recent",[]));
    }
    refresh();
    window.addEventListener("pageshow",refresh);
    window.addEventListener("focus",refresh);
    return ()=>{window.removeEventListener("pageshow",refresh);window.removeEventListener("focus",refresh)};
  },[account]);
  return {fav,setFav,recent};
}
function Grid({urls,account,more=false}:{urls:string[];account:string;more?:boolean}){
  return <div className="rf-grid">{[...urls,...(more?["/connect"]:[])].map(url=>{
    const [name,,icon]:Item=items.find(i=>i[1]===url)??["More",url,"layout-grid"];
    return <Link key={url} className="rf-tile" href={url} onClick={()=>{if(valid(url))remember(account,url)}}>
      <span className="rf-symbol"><V7Icon name={icon} size={22}/></span>{labels[url]??name}</Link>;
  })}</div>;
}
export function QuickServices({account}:{account:string}){
  const {fav,setFav}=useShortcuts(account);
  const [draft,edit]=useState<string[]|null>(null);
  const [warning,warn]=useState(false);
  function save(){
    if(!draft)return;
    try{localStorage.setItem(keys(account),JSON.stringify(draft));warn(false)}catch{warn(true)}
    setFav(draft);edit(null);
  }
  return <section className="rf">
    <div className="rf-head"><h2>Quick services</h2><button onClick={()=>edit(draft?null:fav)}>{draft?"Cancel":"Edit"}</button></div>
    {draft?<div className="rf-edit">Choose up to seven shortcuts on this device.
      {items.map(([name,url])=><label key={url}>{name}<input type="checkbox" checked={draft.includes(url)}
        disabled={draft.length>=7&&!draft.includes(url)} onChange={e=>edit(e.target.checked?[...draft,url]:draft.filter(u=>u!==url))}/></label>)}
      <button className="rf-main" onClick={save} disabled={!draft.length}>Save shortcuts</button></div>:
      <Grid urls={fav} account={account} more/>}
    {warning&&<small role="status">Shortcuts could only be saved for this visit.</small>}
    <Link className="rf-prompt" href="/esim"><V7Icon name="smartphone" size={17}/>Manage your travel eSIMs<V7Icon name="chevron-right" size={16}/></Link>
  </section>;
}
export function ServiceDirectory({account}:{account:string}){
  const {fav,recent}=useShortcuts(account);
  const [query,setQuery]=useState("");
  const [all,setAll]=useState(false);
  const [tab,select]=useState("Recent");
  const search=query.trim().toLowerCase();
  const matches=items.filter(([name,path],i)=>search.split(/\s+/).every(term=>
    [name,labels[path],descriptions[i],synonyms[path]].join(" ").toLowerCase().includes(term)));
  return <section className="rf rf-directory">
    <div className="rf-services-head"><h1>{all?"All services":"Services"}</h1>
      <Link href="/support" aria-label="Support"><V7Icon name="headphones"/></Link>
      <Link href="/notifications" aria-label="Notifications"><V7Icon name="bell"/></Link></div>
    {all?<button className="rf-text" onClick={()=>{setAll(false);setQuery("")}}>Back to services</button>:<p>What do you need today?</p>}
    <label className="rf-search"><V7Icon name="search" size={18}/>
      <input type="search" aria-label="Find a service" placeholder="Find a service" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    {!search&&!all&&<>
      <div className="rf-tabs">{["Recent","Favourites"].map(name=><button key={name} aria-pressed={tab===name}
        className={tab===name?"selected":""} onClick={()=>select(name)}>{name}</button>)}</div>
      <Grid urls={tab==="Recent"?(recent.length?recent:defaults.slice(0,4)):fav} account={account}/>
      <div className="rf-head"><h2>Explore</h2></div></>}
    {(search||all?matches:explore).map(item=>{
      const [name,url,icon]=item;
      return <Link key={url} href={url} className="rf-row" onClick={()=>remember(account,url)}>
        <span className="rf-symbol"><V7Icon name={icon}/></span>
        <span className="rf-copy">{name}<small>{descriptions[explore.indexOf(item)]}</small></span>
        <V7Icon name="chevron-right" size={17}/></Link>;
    })}
    {!matches.length&&<div className="rf-note" role="status">No results. Try a different service.</div>}
    {!search&&!all&&<button className="rf-row" onClick={()=>setAll(true)}><span className="rf-symbol"><V7Icon name="layout-grid"/></span><span className="rf-copy">All services<small>Browse the full list</small></span><V7Icon name="chevron-right" size={17}/></button>}
  </section>;
}
