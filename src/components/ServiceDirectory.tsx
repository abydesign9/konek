"use client";

import Link from "next/link";
import {useState} from "react";
import {Tiles,everyday} from "./V7Panels";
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

export function ServiceDirectory(){
  const [query,setQuery]=useState("");
  const search=query.trim().toLowerCase();
  const matches=groups.map(({title,items})=>({title,items:items.filter(([label,path])=>
    search.split(/\s+/).every(term=>(title+" "+label+" "+(synonyms[path]??"")).toLowerCase().includes(term))
  )})).filter(g=>g.items.length);
  return <div className="v7-stack personal-directory">
    <label className="service-field">
      <V7Icon name="search"/>
      <input type="search" aria-label="Search services" placeholder="Search services" value={query} onChange={e=>setQuery(e.target.value)}/>
    </label>
    {!search && <Link href="/marketplace" className="service-travel">
      <span>Travel eSIMs</span>
      <strong>Stay connected<br/>abroad.</strong>
      <span>Explore destinations <V7Icon name="arrow-up-right" size={16}/></span>
    </Link>}
    {search&&<p className="service-count" role="status">{matches.length?
      matches.reduce((n,g)=>n+g.items.length,0)+" matching services":"No services found. Try a different search."}
      <button onClick={()=>setQuery("")}>Clear</button></p>}
    {matches.map(({title,items})=><section className="rv-panel" key={title}>
      <h2>{title}</h2><Tiles items={items}/>
    </section>)}
  </div>;
}
