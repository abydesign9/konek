"use client";
import {useState} from "react";
import {BusinessShell} from "@/components/BusinessShell";
import {ControlTitle,ControlLink,useRecords} from "../WorkspaceControls";
import type {AuditEntry} from "@/lib/business/auditLogService";

const tools=[
 ["A","Authenticator","Review available sign-in protection","Review","/business-account/settings#protection"],
 ["TP","Transaction PIN","Never share this code","Change","/business-account/settings#pin"],
 ["P","Password","Update your sign-in details","Change","/business-account/settings#security"],
 ["SD","Signed-in devices","Review sessions and sign out","Review","/business-account/settings/sessions"],
 ["RP","Recovery phone","Check your account phone number","Review","/business-account/profile/account"],
 ["TA","Team access","Review members and roles","Manage","/business/settings#team"],
 ["WA","Workspace activity","Review recent account changes","Open","#activity"]
];
export function SecurityClient(){
 const {name,records,status}=useRecords<AuditEntry>("/api/business/audit-log");
 const [filter,setFilter]=useState("");
 const [query,setQuery]=useState("");
 const matches=tools.filter(row=>row.slice(1,3).join(" ").toLowerCase().includes(filter.trim().toLowerCase()));
 const events=records?.map(e=>({id:e.id,actor:e.actor_name||(e.actor==="system"?"System":"Team member"),action:e.action.replaceAll("_"," "),date:e.created_at}))
  .filter(e=>[e.actor,e.id,e.action].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
 return <BusinessShell businessName={name}>
  <ControlTitle title="Security" description="Manage sign-in methods, trusted devices and transaction authorisation."/>
  <section className="rv-surface rv-controls">
   <input aria-label="Find a security setting" placeholder="Filter these records" type="search" value={filter} onChange={e=>setFilter(e.target.value)}/>
   {matches.map(([icon,title,note,action,href])=><ControlLink key={title} {...{icon,title,note,action,href}}/>)}
   {!matches.length&&<p>No matching settings.</p>}
   <small>Single sign-on is coming soon.</small>
  </section>
  <section id="activity" className="rv-surface rv-controls mt-6 scroll-mt-24">
   <h2>Workspace activity</h2><p>Latest 100 recorded changes in this business.</p>
   <input type="search" aria-label="Search workspace activity" placeholder="Search by action, actor or ID" value={query} onChange={e=>setQuery(e.target.value)}/>
   {status}
   {events?.length===0&&<p>{query?"No matching changes.":"No activity recorded yet."}</p>}
   {!!events?.length&&<table className="rv-history"><thead><tr><th>ID</th><th>Actor</th><th>Action</th><th>Time</th></tr></thead>
   <tbody>{events.map(e=><tr key={e.id}><td data-title="ID">#{e.id}</td><td data-title="Actor">{e.actor}</td><td data-title="Action">{e.action}</td><td data-title="Time">{new Date(e.date).toLocaleString()}</td></tr>)}</tbody></table>}
  </section>
 </BusinessShell>;
}
