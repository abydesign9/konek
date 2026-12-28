"use client";

import Link from "next/link";
import {BookAccess} from "./BookAccess";
import {RegistrationCheck} from "./RegistrationCheck";
import RefundPanel from "./RefundPanel";
import {QueueBody,useQueue} from "./useQueue";
import {useSearchParams} from "next/navigation";
import { useRef, useState } from "react";

interface Txn {
  id: string;
  type: string;
  status: string;
  currency: string;
  amount_minor: string;
  vendor: string | null;
  vendor_ref: string | null;
  failure_reason: string | null;
  recipient: { phone?: string; network?: string };
  created_at: string;
  phone: string;
}

interface Vendor {
  id: string;
  kind: string;
  priority: number;
  healthy: boolean;
  last_health_check: string | null;
}

interface Agent {
  id: string;
  tier: string;
  commission_rate: string;
  status: string;
  phone: string;
  unpaid_minor: string;
}

interface Business {
  management_only:boolean;
  needs_authority:boolean;
  id: string;
  legal_name: string;
  reg_number: string | null;
  business_type: string;
  kyb_status: string;
  phone: string;
}

interface Partner {
  id: string;
  partner_name: string;
  legal_name: string;
  revenue_share_pct: string;
  allowed_services: string[];
  status: string;
}

interface FraudItem {
  id: string;
  priority: string;
  status: string;
  flag: string;
  detail: null | { metric?: string; attemptedMinor?: number; maxMinor?: number };
  phone: string;
  assigned_admin_id: string | null;
}

interface ReconRun {
  vendor: string;
  period_start: string;
  ledger_total_minor: string;
  vendor_total_minor: string;
  drift_minor: string;
  status: string;
  run_at: string;
}

interface AdminUserRow {
  id: string;
  email: string;
  role: string;
  active: boolean;
}

interface SupportRow {
  id: string;
  subject: string;
  body: string;
  status: string;
  phone: string;
  created_at: string;
}

const SUPPORT_STATUS_LABEL: Record<string, string> = { open: "Open", in_progress: "In progress", resolved: "Resolved" };

const PRIORITY_COLOR: Record<string, string> = {
  critical: "bg-red-100 text-red-700",
  high: "bg-orange-100 text-orange-700",
  medium: "bg-gold/20 text-gold",
  low: "bg-indigo/10 text-indigo",
};

const STATUS_COLOR: Record<string, string> = {
  delivered: "text-raviion-green",
  failed: "text-red-600",
  refunded: "text-gold",
  pending_vendor: "text-indigo/60",
  initiated: "text-indigo/60",
};

export function AdminConsole({books,grants,adminId,superAdmin,payments}:{
  books:boolean; grants:string[]; adminId:string; superAdmin:boolean; payments:boolean;
}) {
  const can=(permission:string)=>grants.includes(permission);
  const [busy,lock]=useState(false);
  const [failed,fail]=useState(false);
  const pending=useRef(false);
  const [query, setQuery] = useState("");
  const txnsState=useQueue<Txn>("transactions?q="+encodeURIComponent(query.trim()),"transactions",can("reconciliation.view"),250);
  const txns=txnsState.rows;
  const vendorsState=useQueue<Vendor>("vendors","vendors",can("vendors.manage"));
  const vendors=vendorsState.rows;
  const agentsState=useQueue<Agent>("agents","agents",can("agents.manage"));
  const agents=agentsState.rows;
  const businessesState=useQueue<Business>("business","businesses",can("business.approve"));
  const businesses=businessesState.rows;
  const requested=useSearchParams().get("business");
  const [companySearch,filterCompanies]=useState("");
  const companyRows=businesses.filter(b=>[b.legal_name,b.reg_number,b.business_type,b.kyb_status].join(" ").toLowerCase().includes(companySearch.trim().toLowerCase()));
  const ordered=requested?[...companyRows].sort((a,b)=>Number(b.id===requested)-Number(a.id===requested)):companyRows;
  const partnersState=useQueue<Partner>("partners","partners",can("business.approve"));
  const partners=partnersState.rows;
  const [newPartnerBiz, setNewPartnerBiz] = useState("");
  const [newPartnerName, setNewPartnerName] = useState("");
  const [issuedKey, setIssuedKey] = useState<string | null>(null);
  const [riskView,setRiskView]=useState("active");
  const fraudQueueState=useQueue<FraudItem>("fraud-queue?view="+riskView,"items",can("fraud.review"));
  const fraudQueue=fraudQueueState.rows;
  const reconRunsState=useQueue<ReconRun>("reconciliation-runs","runs",can("reconciliation.view"));
  const reconRuns=reconRunsState.rows;
  const adminUsersState=useQueue<AdminUserRow>("admin-users","admins",can("admin_users.manage"));
  const adminUsers=adminUsersState.rows;
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const supportMessagesState=useQueue<SupportRow>("support?status=open","messages",can("support.reply"));
  const supportMessages=supportMessagesState.rows;
  const [openReplyId, setOpenReplyId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");

  async function perform(task:()=>Promise<void>) {
    if(pending.current)return;
    pending.current=true;lock(true);fail(false);setMessage(null);
    try {
      await task();
      window.dispatchEvent(new Event("admin:refresh"));
    } catch(error) {
      fail(true);
      setMessage(error instanceof Error ? error.message : "Check the record before retrying.");
    } finally {pending.current=false;lock(false);}
  }

  async function change(url:string,options:RequestInit) {
    const response=await fetch(url,options).catch(()=>null);
    if(!response)throw Error("Connection lost. Check the record before retrying.");
    const data=await response.json().catch(()=>null);
    if(!response.ok||!data||data.error){
      if(response.status===401) throw Error("Session expired. Sign in again.");
      throw Error(typeof data?.error==="string"?data.error:"Could not confirm the change. Refresh this queue.");
    }
    setMessage("Change saved.");
    return data;
  }

  async function sendSupportReply(id: string, resolve: boolean) {
    if (!replyText.trim()) throw Error("Enter a reply.");
    await change(`/api/admin/support/${id}/reply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: replyText, resolve }),
    });
    setReplyText("");
    setOpenReplyId(null);
    supportMessagesState.refresh();
  }

  async function assignToMe(id: string) {
    await change(`/api/admin/fraud-queue/${id}/assign`, { method: "POST" });
    fraudQueueState.refresh();
  }

  async function resolveFraudItem(id: string, status: "resolved" | "escalated") {
    await change(`/api/admin/fraud-queue/${id}/resolve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    fraudQueueState.refresh();
  }

  async function inviteAdmin() {
    if (!newAdminEmail.trim()) throw Error("Enter a staff email.");
    await change("/api/admin/admin-users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: newAdminEmail }),
    });
    setNewAdminEmail("");
    adminUsersState.refresh();
  }

  async function deactivateAdmin(id: string) {
    const reasons=["Access review","End of assignment","Role change","Security incident"];
    const answer=window.prompt("Revoke sessions and return pending assignments to the queue? Enter a reason number.\n"+reasons.map((reason,index)=>(index+1)+". "+reason).join("\n"));
    if(!answer)return;
    if(!/^[1-4]$/.test(answer))throw Error("Choose a listed reason.");
    await change("/api/admin/admin-users/"+id+"/deactivate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({reason:reasons[Number(answer)-1]})});
    adminUsersState.refresh();
  }

  async function createPartner() {
    if (!newPartnerBiz.trim() || !newPartnerName.trim()) throw Error("Enter a business ID and partner name.");
    setIssuedKey(null);
    const data = await change("/api/admin/partners", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ businessAccountId: newPartnerBiz, partnerName: newPartnerName }),
    });
    if (data.apiKey) setIssuedKey(data.apiKey);
    setNewPartnerBiz("");
    setNewPartnerName("");
    partnersState.refresh();
  }

  async function approveAgent(id: string) {
    await change(`/api/admin/agents/${id}/approve`, { method: "POST" });
    agentsState.refresh();
  }

  async function payCommissions(id: string) {
    const data = await change(`/api/admin/agents/${id}/pay-commissions`, { method: "POST" });
    setMessage(data.journalId ? `Paid — journal ${data.journalId}` : "Nothing owed");
    agentsState.refresh();
  }

  async function approveBusiness(id: string) {
    await change(`/api/admin/business/${id}/approve`, { method: "POST" });
    businessesState.refresh();
  }

  async function moderateBusiness(id: string, status: string) {
    if(!confirm("Change this business to "+status+"?"))return;
    await change(`/api/admin/business/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    businessesState.refresh();
  }

  async function blockTxn(txnId: string) {
    if (!confirm("Flag this transaction for fraud review? This will not cancel a payment already in progress.")) return;
    setMessage(null);
    const data = await change(`/api/admin/transactions/${txnId}/block`, { method: "POST" });
    setMessage(data.message ?? "Flag submitted.");
    setRiskView("active");
    fraudQueueState.refresh();
    txnsState.refresh();
  }

  async function toggleVendorHealth(id: string, healthy: boolean) {
    await change(`/api/admin/vendors/${id}/health`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ healthy }),
    });
    vendorsState.refresh();
  }

  const modules=[
    {id:"risk",name:"Fraud review",grant:"fraud.review",queue:fraudQueueState},
    {id:"tickets",name:"Support",grant:"support.reply",queue:supportMessagesState},
    {id:"providers",name:"Providers",grant:"vendors.manage",queue:vendorsState},
    {id:"agent-review",name:"Agents",grant:"agents.manage",queue:agentsState},
    {id:"business-review",name:"Businesses",grant:"business.approve",queue:businessesState},
    {id:"partner-review",name:"Partners",grant:"business.approve",queue:partnersState},
    {id:"transactions",name:"Transactions",grant:"reconciliation.view",queue:txnsState},
    {id:"reconciliation",name:"Reconciliation",grant:"reconciliation.view",queue:reconRunsState},
    {id:"staff",name:"Staff",grant:"admin_users.manage",queue:adminUsersState},
  ].filter(item=>can(item.grant));
  const caseAccess=["support.reply","fraud.review","reconciliation.view","vendors.manage","release.pause"].some(can);
  return <div className="min-w-0 [overflow-wrap:anywhere]">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="font-heading text-2xl font-bold text-indigo">Operations centre</h1>
      <p className="text-sm text-indigo/70">Review personal and business activity across your assigned queues.</p></div>
      <button disabled={busy} className="rounded-xl bg-indigo px-4 py-3 text-sm font-bold text-white" onClick={()=>{
        modules.forEach(m=>m.queue.refresh());window.dispatchEvent(new Event("admin:refresh"));
      }}>Refresh queues</button>
    </div>
    <nav aria-label="Operations shortcuts" className="rv-links mb-4">
      {["programs.review","kyc.review","business.approve","agents.manage"].some(can)&&<Link href="/admin/approvals">Approvals</Link>}
      {can("kyc.review")&&<Link href="/admin/kyc">Identity checks</Link>}
      {caseAccess&&<Link href="/admin/operations">Case management</Link>}
      {superAdmin&&can("roles.manage")&&<Link href="/admin/audit">Audit trail</Link>}
    </nav>
    {modules.length===0&&<p className="rv-panel">No queues assigned to your role.</p>}
    <nav aria-label="Jump to queue" className="grid grid-cols-2 gap-2 mb-5 sm:grid-cols-3">
      {modules.map(({id,name,queue})=><a key={id} href={"#"+id} className="rounded-xl border border-indigo/10 bg-white p-3 text-sm font-semibold text-indigo hover:border-indigo">
        {name}<span className="block text-xs font-normal text-indigo/70">{queue.phase==="ready" ? queue.rows.length+(queue.rows.length===1?" record shown":" records shown") : queue.phase==="loading"?"Loading…":"Unavailable"} →</span>
      </a>)}
    </nav>
    {message&&<div role={failed?"alert":"status"} className={"fixed bottom-4 right-4 z-50 max-w-[90vw] rounded-xl p-4 text-sm text-white shadow-lg "+(failed?"bg-red-800":"bg-indigo")}>{message} <button className="ml-3 underline" onClick={()=>setMessage(null)}>Dismiss</button></div>}
    <fieldset disabled={busy} aria-busy={busy} className="min-w-0">
      {can("fraud.review")&&<section id="risk" style={{scrollMarginTop:100}} className="mb-5 min-w-0 rounded-2xl border border-border-soft bg-white p-4 raviion-card-shadow sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="text-base font-bold text-indigo">Fraud queue</h2>
          <select className="rounded-xl border border-indigo/20 p-2 text-sm" aria-label="Fraud queue status" value={riskView} onChange={e=>setRiskView(e.target.value)}>
            <option value="active">Active flags</option>
            <option value="mine">Assigned to me</option>
            <option value="escalated">Escalated</option>
            <option value="resolved">Recently resolved</option>
          </select>
        </div>
        <p className="text-sm text-indigo/70 mb-3">Up to 50 records · Customer details are masked</p>
        <QueueBody queue={fraudQueueState}>
        <div className="flex flex-col gap-2">
          {fraudQueue.map((item) => (
            <div key={item.id} className="rounded-xl border border-indigo/10 bg-white px-4 py-3">
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium text-indigo">{item.phone || "Phone unavailable"}</span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${PRIORITY_COLOR[item.priority] ?? ""}`}>
                  {item.priority}
                </span>
              </div>
              <p className="text-xs text-indigo/60 mb-2">
                {item.flag.replaceAll("_"," ")} · {item.status.replaceAll("_"," ")}
                {item.detail?.metric && <span> · {item.detail.metric}</span>}
                {item.detail?.attemptedMinor!=null && <span> · Attempted ₦{(item.detail.attemptedMinor/100).toLocaleString()}</span>}
                {item.detail?.maxMinor!=null && <span> · Limit ₦{(item.detail.maxMinor/100).toLocaleString()}</span>}
                <span className="block break-all">Reference {item.id}</span>
              </p>
              {(item.status === "open" || item.status==="escalated") && (
                <button onClick={()=>perform(()=>assignToMe(item.id))} className="min-h-11 text-xs font-semibold text-indigo underline mr-3">
                  Assign to me
                </button>
              )}
              {item.status === "in_review" && item.assigned_admin_id===adminId && (
                <>
                  <button
                    onClick={()=>perform(()=>resolveFraudItem(item.id, "resolved"))}
                    className="text-xs font-semibold text-raviion-green underline mr-3"
                  >
                    Resolve
                  </button>
                  <button
                    onClick={()=>perform(()=>resolveFraudItem(item.id, "escalated"))}
                    className="text-xs font-semibold text-red-600 underline"
                  >
                    Escalate
                  </button>
                </>
              )}
            </div>
          ))}
          {fraudQueue.length === 0 && <p className="text-sm text-indigo/50">{riskView==="active"?"No active flags.":"No matching flags."}</p>}
        </div>
        </QueueBody>
      </section>}
      {can("support.reply")&&<section id="tickets" style={{scrollMarginTop:100}} className="mb-5 min-w-0 rounded-2xl border border-border-soft bg-white p-4 raviion-card-shadow sm:p-5">
        <p className="text-base font-bold text-indigo mb-3">Support (open)</p>
        <QueueBody queue={supportMessagesState}>
        <div className="flex flex-col gap-2">
          {supportMessages.map((m) => (
            <div key={m.id} className="rounded-xl border border-indigo/10 bg-white px-4 py-3">
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium text-indigo">{m.phone} · {m.subject}</span>
                <span className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase bg-gold/20 text-gold">
                  {SUPPORT_STATUS_LABEL[m.status] ?? m.status}
                </span>
              </div>
              <p className="text-xs text-indigo/60 mb-2 break-words">{m.body}</p>
              {openReplyId === m.id ? (
                <div className="flex flex-col gap-2">
                  <textarea
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    rows={2}
                    placeholder="Reply to the customer…"
                    className="w-full rounded-lg border border-indigo/20 px-3 py-2 text-sm"
                  />
                  <div className="flex gap-3">
                    <button onClick={()=>perform(()=>sendSupportReply(m.id, false))} className="text-xs font-semibold text-indigo underline">
                      Reply
                    </button>
                    <button onClick={()=>perform(()=>sendSupportReply(m.id, true))} className="text-xs font-semibold text-raviion-green underline">
                      Reply &amp; resolve
                    </button>
                    <button onClick={() => { setOpenReplyId(null); setReplyText(""); }} className="text-xs text-indigo/50 underline">
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button onClick={() => setOpenReplyId(m.id)} className="text-xs font-semibold text-indigo underline">
                  Reply
                </button>
              )}
            </div>
          ))}
          {supportMessages.length === 0 && <p className="text-sm text-indigo/50">No open support requests.</p>}
        </div>
        </QueueBody>
      </section>}
      {can("vendors.manage")&&<section id="providers" style={{scrollMarginTop:100}} className="mb-5 min-w-0 rounded-2xl border border-border-soft bg-white p-4 raviion-card-shadow sm:p-5">
        <p className="text-base font-bold text-indigo mb-3">Vendor health</p>
        <QueueBody queue={vendorsState}>
        <div className="flex flex-col gap-2">
          {!vendors.length&&<p>No vendors configured.</p>}
          {vendors.map((v) => (
            <div
              key={v.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo/10 bg-white px-4 py-3"
            >
              <div>
                <p className="text-sm font-medium text-indigo">
                  {v.id} <span className="text-indigo/40">· priority {v.priority}</span>
                </p>
                <p className="text-xs text-indigo/50">{v.kind}</p>
              </div>
              <button
                onClick={()=>perform(()=>toggleVendorHealth(v.id, !v.healthy))}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                  v.healthy ? "bg-raviion-green/15 text-raviion-green" : "bg-red-100 text-red-600"
                }`}
              >
                {v.healthy ? "Healthy" : "Unhealthy"}
              </button>
            </div>
          ))}
        </div>
        </QueueBody>
      </section>}
      {can("agents.manage")&&<section id="agent-review" style={{scrollMarginTop:100}} className="mb-5 min-w-0 rounded-2xl border border-border-soft bg-white p-4 raviion-card-shadow sm:p-5">
        <p className="text-base font-bold text-indigo mb-3">Agents</p>
        <QueueBody queue={agentsState}>
        <div className="flex flex-col gap-2">
          {agents.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo/10 bg-white px-4 py-3">
              <div>
                <p className="text-sm font-medium text-indigo">
                  {a.phone} <span className="text-indigo/40">· {a.tier}</span>
                </p>
                <p className="text-xs text-indigo/50">
                  {a.status} · unpaid ₦{(Number(a.unpaid_minor) / 100).toLocaleString()}
                </p>
              </div>
              <div className="flex gap-2">
                {a.status === "pending" && (
                  <button
                    onClick={()=>perform(()=>approveAgent(a.id))}
                    className="rounded-full bg-raviion-green/15 text-raviion-green text-xs font-semibold px-3 py-1.5"
                  >
                    Approve
                  </button>
                )}
                {!payments&&Number(a.unpaid_minor)>0&&<span>Commission payments paused</span>}
                {payments && a.status === "active" && Number(a.unpaid_minor) > 0 && (
                  <button
                    onClick={()=>perform(()=>payCommissions(a.id))}
                    className="rounded-full bg-indigo/10 text-indigo text-xs font-semibold px-3 py-1.5"
                  >
                    Pay commissions
                  </button>
                )}
              </div>
            </div>
          ))}
          {agents.length === 0 && <p className="text-sm text-indigo/50">No agent applications.</p>}
        </div>
        </QueueBody>
      </section>}
      {can("business.approve")&&<section id="business-review" style={{scrollMarginTop:100}} className="mb-5 min-w-0 rounded-2xl border border-border-soft bg-white p-4 raviion-card-shadow sm:p-5">
        <p className="text-base font-bold text-indigo mb-3" >Business accounts (KYB)</p>
        <input className="rv-filter mb-4" type="search" aria-label="Find a business" placeholder="Search business, registration or verification status" value={companySearch} onChange={e=>filterCompanies(e.target.value)}/>
        <QueueBody queue={businessesState}>
        {!!companySearch&&!ordered.length&&<p>No businesses match this search.</p>}
        {requested&&!companySearch&&!businesses.some(b=>b.id===requested)&&<p>Requested company not found in this queue.</p>}
        <div className="flex flex-col gap-2">
          {ordered.map((b) => (
            <div data-selected={b.id===requested} key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo/10 bg-white px-4 py-3">
              <div>
                <p className="text-sm font-medium text-indigo">{b.legal_name}{b.management_only?" · Management only":""}</p>
                <p className="text-xs text-indigo/50">
                  CAC {b.reg_number || "— not provided —"} · {b.phone} · {b.business_type} · {b.kyb_status}
                </p>
                {books&&b.kyb_status==="verified"&&<BookAccess id={b.id}/>}
                {b.kyb_status==="pending"&&b.needs_authority&&<RegistrationCheck id={b.id}/>}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {b.needs_authority && <span className="text-xs font-semibold text-amber-800">Authority check pending</span>}
                {!b.management_only && !b.needs_authority && b.kyb_status !== "verified" && (
                  <button
                    onClick={()=>perform(()=>approveBusiness(b.id))}
                    className="rounded-full bg-raviion-green/15 text-raviion-green text-xs font-semibold px-3 py-1.5"
                  >
                    {b.kyb_status === "pending" ? "Approve KYB" : "Reinstate"}
                  </button>
                )}
                {!b.management_only && b.kyb_status === "pending" && (
                  <button
                    onClick={()=>perform(()=>moderateBusiness(b.id, "rejected"))}
                    className="rounded-full bg-red-50 text-red-600 text-xs font-semibold px-3 py-1.5"
                  >
                    Reject
                  </button>
                )}
                {b.kyb_status === "verified" && (
                  <button
                    onClick={()=>perform(()=>moderateBusiness(b.id, "suspended"))}
                    className="rounded-full bg-red-50 text-red-600 text-xs font-semibold px-3 py-1.5"
                  >
                    Suspend
                  </button>
                )}
              </div>
            </div>
          ))}
          {businesses.length === 0 && <p className="text-sm text-indigo/50">No business applications.</p>}
        </div>
        </QueueBody>
      </section>}
      {can("business.approve")&&<section id="partner-review" style={{scrollMarginTop:100}} className="mb-5 min-w-0 rounded-2xl border border-border-soft bg-white p-4 raviion-card-shadow sm:p-5">
        <p className="text-base font-bold text-indigo mb-3">White-label partners</p>
        <QueueBody queue={partnersState}>
        <div className="flex flex-col gap-2 mb-4">
          {partners.map((p) => (
            <div key={p.id} className="rounded-xl border border-indigo/10 bg-white px-4 py-3">
              <p className="text-sm font-medium text-indigo">{p.partner_name}</p>
              <p className="text-xs text-indigo/50">
                {p.legal_name} · {(Number(p.revenue_share_pct) * 100).toFixed(0)}% share · {Array.isArray(p.allowed_services)?p.allowed_services.join(", "):"Services unavailable"} · {p.status}
              </p>
            </div>
          ))}
          {partners.length === 0 && <p className="text-sm text-indigo/50">No partners yet.</p>}
        </div>
        <div className="rounded-xl border border-indigo/10 bg-white p-4">
          <p className="text-xs text-indigo/60 mb-2">Issue a new partner API key (verified business account ID)</p>
          <div className="flex flex-col gap-2 mb-2 sm:flex-row">
            <input
              value={newPartnerBiz}
              onChange={(e) => setNewPartnerBiz(e.target.value)}
              placeholder="business_account id"
              className="min-w-0 flex-1 rounded-lg border border-indigo/20 px-3 py-2 text-xs"
            />
            <input
              value={newPartnerName}
              onChange={(e) => setNewPartnerName(e.target.value)}
              placeholder="partner name"
              className="min-w-0 flex-1 rounded-lg border border-indigo/20 px-3 py-2 text-xs"
            />
            <button
              onClick={()=>perform(createPartner)}
              className="rounded-lg bg-indigo text-white text-xs font-semibold px-3 py-2 whitespace-nowrap"
            >
              Issue key
            </button>
          </div>
          {issuedKey && (
            <p className="text-xs font-mono text-raviion-green break-all">
              {issuedKey} — copy now, shown once <button onClick={()=>setIssuedKey(null)}>Dismiss</button>
            </p>
          )}
        </div>
        </QueueBody>
      </section>}
      {can("reconciliation.view")&&<section id="transactions" style={{scrollMarginTop:100}} className="rv-panel">
        <p className="text-base font-bold text-indigo mb-3">Transactions · Latest 50 matches</p>
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
          }}
          aria-label="Search transactions" placeholder="Search phone, transaction ID or vendor reference"
          className="w-full rounded-xl border border-indigo/20 px-4 py-2.5 text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-raviion-green"
        />
        <QueueBody queue={txnsState}>



        <div className="flex flex-col gap-2">
          {txns.map((t) => (
            <div key={t.id} className="rounded-xl border border-indigo/10 bg-white px-4 py-3">
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium text-indigo capitalize">{t.type.replace("_", " ")}</span>
                <span className={`text-xs font-semibold ${STATUS_COLOR[t.status] ?? "text-indigo"}`}>
                  {t.status}
                </span>
              </div>
              <p className="text-xs text-indigo/60 mb-1">
                {t.phone} · {t.currency} {(Number(t.amount_minor) / 100).toLocaleString()} · {t.vendor ?? "—"}
              </p>
              <p className="text-[10px] text-indigo/40 font-mono mb-2">{t.id}</p>
              <div className="flex flex-wrap gap-3">
                {can("refunds.issue") && t.status === "delivered" && <RefundPanel txnId={t.id} onDone={text=>{setMessage(text);txnsState.refresh();}}/>}
                {can("fraud.review") && t.status !== "refunded" && t.status !== "failed" && (
                  <button onClick={()=>perform(()=>blockTxn(t.id))} className="text-xs font-semibold text-gold underline">
                    Flag for review
                  </button>
                )}
              </div>
            </div>
          ))}
          {txns.length === 0 && <p className="text-sm text-indigo/50">No transactions found.</p>}
        </div>
        </QueueBody>
      </section>}
      {can("reconciliation.view")&&<section id="reconciliation" style={{scrollMarginTop:100}} className="mt-8 mb-8">
        <p className="text-base font-bold text-indigo mb-3">Reconciliation history</p>
        <QueueBody queue={reconRunsState}>
        <div className="flex flex-col gap-2">
          {!reconRuns.length&&<p>No reconciliation runs recorded.</p>}
          {reconRuns.map((r, i) => (
            <div key={i} className="rounded-xl border border-indigo/10 bg-white px-4 py-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-indigo">{r.vendor}</span>
                <span className={`text-xs font-semibold ${Number(r.drift_minor) === 0 ? "text-raviion-green" : "text-red-600"}`}>
                  {Number(r.drift_minor) === 0 ? "zero drift" : `drift ${r.drift_minor}`}
                </span>
              </div>
              <p className="text-xs text-indigo/50">
                {r.period_start} · ledger {r.ledger_total_minor} vs cache {r.vendor_total_minor}
              </p>
            </div>
          ))}
          {reconRuns.length === 0 && <p className="text-sm text-indigo/50">No reconciliation runs yet — run `npm run reconcile`.</p>}
        </div>
        </QueueBody>
      </section>}
      {can("admin_users.manage")&&<section id="staff" style={{scrollMarginTop:100}} className="mb-5 min-w-0 rounded-2xl border border-border-soft bg-white p-4 raviion-card-shadow sm:p-5">
        <p className="text-base font-bold text-indigo mb-3">Admin users</p>
        <QueueBody queue={adminUsersState}>
        <div className="flex flex-col gap-2 mb-4">
          {adminUsers.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo/10 bg-white px-4 py-3">
              <div>
                <p className="text-sm text-indigo">{a.email}</p>
                <p className="text-xs text-indigo/50">{a.role} · {a.active ? "active" : "deactivated"}</p>
              </div>
              {a.active && a.id!==adminId && (
                <button onClick={()=>perform(()=>deactivateAdmin(a.id))} className="text-xs font-semibold text-red-600 underline">
                  Deactivate
                </button>
              )}
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            value={newAdminEmail}
            onChange={(e) => setNewAdminEmail(e.target.value)}
            placeholder="new-admin@raviion.app"
            className="min-w-0 flex-1 rounded-lg border border-indigo/20 px-3 py-2 text-sm"
          />
          <button onClick={()=>perform(inviteAdmin)} className="rounded-lg bg-indigo text-white text-sm font-semibold px-4 py-2">
            Invite
          </button>
        </div>
        </QueueBody>
      </section>}
    </fieldset>
  </div>;
}
