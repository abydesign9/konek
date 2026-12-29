import Link from "next/link";
type Queue={title:string;url:string;area:string;count:number;rows:{id:string;label:string|null;kind:string;since:Date|null}[]};
type Props={scope:string;options:string[];shown:Queue[];assigned:boolean;audit:boolean;registration:boolean};
export function DecisionQueue({scope,options,shown,assigned,audit,registration}:Props){
 return <>
  <nav className="rv-links mb-6" aria-label="Approval scope">{options.map(s=><Link key={s} href={"/admin/approvals?scope="+s} aria-current={scope===s?"page":undefined}>{s}</Link>)}</nav>
  <div className="rv-control-head"><div><h1>Approvals</h1><p>Requests and decisions · {scope}</p></div>{audit&&<Link className="rv-ctl" href="/admin/audit">Audit trail</Link>}</div>
  <section className="rv-surface mb-5"><h2>Decision queue</h2>
   <p className="mt-2 text-text-secondary">{!assigned?"No review queues assigned to this role.":shown.some(q=>q.count)?shown.reduce((n,q)=>n+q.count,0)+" pending · Open a queue to review evidence and record a decision.":"No pending requests in these queues."}</p></section>
  {!!shown.length&&<section className="rv-surface rv-controls"><h2>Account reviews</h2>
    {shown.some(q=>q.rows.length>0)&&<p className="text-sm text-text-secondary">Oldest first · Up to 25 pending records per queue</p>}
    {shown.flatMap(q=>q.rows.map(r=>({...r,queue:q}))).sort((a,b)=>Number(a.since)-Number(b.since)).map(r=>{
      const q=r.queue;
      const href=q.area==="Business"?"/admin?business="+encodeURIComponent(r.id)+"#business-review":
        q.url+"?review="+encodeURIComponent(r.id)+(q.url==="/admin/program-applications"?"&program="+encodeURIComponent(r.kind):"");
      return <Link className="rv-control-line" key={q.url+r.id} href={href}>
       <span>{(r.label||q.title).slice(0,2).toUpperCase()}</span>
       <div><strong>{r.label||q.title}</strong><small>{q.title} · {r.kind.replaceAll("_"," ")} · {r.since?new Date(r.since).toISOString().slice(0,10):"Pending"}</small></div>
       <b>Review</b><span aria-hidden="true">›</span></Link>;
    })}
    <h3 className="mt-5">All queues</h3>
    {[...shown].sort((a,b)=>b.count-a.count).map(q=><Link className="rv-control-line" href={q.url} key={q.url}>
     <span aria-hidden="true">{q.title.split(" ").map(t=>t[0]).join("")}</span>
     <div><strong>{q.title}</strong><small>{q.area} · {q.count} pending</small></div><b>{q.count?"Review":"Open"}</b><span aria-hidden="true">›</span></Link>)}
  </section>}
  {registration&&scope!=="Personal"&&<section className="rv-surface mt-5"><h2>Registration</h2><Link className="rv-ctl mt-3" href="/admin/registration">CAC applications →</Link></section>}
 </>;
}
