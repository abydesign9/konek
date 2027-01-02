import Link from "./AccountLink";
import {V7Icon,type Glyph} from "./V7Icon";

type Tile=[string,string,Glyph];
export const everyday:Tile[]=[["Airtime","/buy/airtime","smartphone"],["Mobile data","/buy/data","wifi"],["Electricity","/buy/electricity","zap"],["Cable TV","/buy/cable","tv"]];
export function Tiles({items}:{items:Tile[]}) {
  return <div className="v7-tiles">{items.map(([label,href,icon])=>
    <Link href={href} key={href}><span className="v7-icon"><V7Icon name={icon}/></span>{label}</Link>)}</div>;
}
export function QuickActions({personal=false}:{personal?:boolean}={}){
  return <section className="rv-panel"><div className="v7-between"><h2>Quick actions</h2><Link href="/connect">View all</Link></div>
    <Tiles items={personal?[...everyday,["Education","/education","graduation-cap"],["Travel eSIM","/marketplace","plane"],["Send abroad","/wallet/money?tab=International","globe"],["View all","/connect","layout-grid"]]:[everyday[0],["Data","/buy/data","wifi"],everyday[2],["More","/connect","layout-grid"]]}/></section>;
}
export function MenuPanel({title,items}:{title:string;items:[string,string,string,Glyph][]}){
  return <section className="rv-panel v7-menu"><h2>{title}</h2>
    {items.map(([title,desc,href,icon])=><Link key={href} href={href}>
      <span className="v7-icon"><V7Icon name={icon}/></span>
      <span className="flex-1">{title}<small>{desc}</small></span><V7Icon name="chevron-right" size={16}/>
    </Link>)}</section>;
}
export function Orb(){
  return <div className="v7-orb" aria-hidden>{Array.from({length:56},(_,i)=><i key={i} style={{transform:"rotate("+i*2.1+"deg) translateY(22%)"}}/>)}</div>;
}
