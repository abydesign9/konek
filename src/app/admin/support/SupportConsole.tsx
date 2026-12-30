"use client";

import { useEffect, useState, useRef } from "react";
import { Badge, Card, EmptyState, Grid, PageHeader } from "@/components/adminUi";

interface Stats {
  total: number;
  open: number;
  assigned: number;
  waitingOnCustomer: number;
  resolved: number;
  closed: number;
  slaBreached: number;
  byPriority: Record<string, number>;
}

interface TicketRow {
  business_portal: boolean;
  id: string;
  subject: string;
  body: string;
  status: string;
  category: string | null;
  priority: string;
  sla_due_at: string | null;
  phone: string;
  assigned_admin_email: string | null;
  created_at: string;
}

interface Reply {
  id: string;
  author_type: "user" | "admin";
  body: string;
  created_at: string;
}
interface Note {
  id: string;
  admin_email: string;
  body: string;
  created_at: string;
}
interface TimelineEvent {
  from_status: string | null;
  to_status: string;
  actor_type: string;
  created_at: string;
}
interface Thread {
  message: TicketRow;
  replies: Reply[];
  notes: Note[];
  timeline: TimelineEvent[];
}

interface Faq {
  id: string;
  category: string;
  question: string;
  answer: string;
  published: boolean;
}

const BUCKET_TABS = [
  { id: "open_bucket", label: "Unresolved" },
  { id:"open",label:"Open" },{ id:"assigned",label:"Assigned" },{ id:"waiting_on_customer",label:"Waiting on customer" },
  { id:"breached",label:"SLA breached" },{ id:"resolved",label:"Resolved" },{ id:"closed",label:"Closed" },
  { id: "closed_bucket", label: "Resolved/Closed" },
  { id: "", label: "All" },
];

const PRIORITY_TONE: Record<string, "indigo" | "gold" | "red"> = {
  low: "indigo",
  medium: "indigo",
  high: "gold",
  urgent: "red",
};

const STATUS_TONE: Record<string, "gold" | "indigo" | "green" | "neutral"> = {
  open: "gold",
  assigned: "indigo",
  waiting_on_customer: "gold",
  resolved: "green",
  closed: "neutral",
};

function isOverdue(t: TicketRow): boolean {
  return !!t.sla_due_at && new Date(t.sla_due_at) < new Date() && !["resolved", "closed"].includes(t.status);
}

function StatBox({ label, value, danger }: { label: string; value: number | string; danger?: boolean }) {
  return (
    <div className={`rounded-xl border px-4 py-3 ${danger && Number(value) > 0 ? "border-red-200 bg-red-50" : "border-border-soft bg-white"}`}>
      <p className="text-[11px] text-text-secondary">{label}</p>
      <p className={`font-heading text-lg font-bold ${danger && Number(value) > 0 ? "text-red-600" : "text-indigo"}`}>{value}</p>
    </div>
  );
}

export function SupportConsole({initial,filter}:{initial?:string;filter?:string}) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [bucket,setBucket]=useState(initial==="all"?"":BUCKET_TABS.find(t=>t.id===initial)?.id??"open_bucket");
  const [portal,setPortal]=useState("");
  const [level,setLevel]=useState(filter&&Object.hasOwn(PRIORITY_TONE,filter)?filter:"");
  const [page,setPage]=useState(1),[next,setNext]=useState(false),[loading,setLoading]=useState(true);
  const [problem,warn]=useState(""),[busy,lock]=useState(false);
  const listVersion=useRef(0),threadVersion=useRef(0),saving=useRef(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [thread, setThread] = useState<Thread | null>(null);
  const [replyText, setReplyText] = useState("");
  const [noteText, setNoteText] = useState("");
  const [category, setCategory] = useState("other");
  const [priority, setPriority] = useState("medium");
  const [faqs, setFaqs] = useState<Faq[]>([]);
  const [showFaqForm, setShowFaqForm] = useState(false);
  const [faqCategory, setFaqCategory] = useState("general");
  const [faqQuestion, setFaqQuestion] = useState("");
  const [faqAnswer, setFaqAnswer] = useState("");
  const [faqNotice, setFaqNotice] = useState("");

  async function read(url:string){
    const result=await fetch(url,{cache:"no-store"});
    if(!result.ok)throw Error();
    return result.json();
  }
  function loadStats(){
    void read("/api/admin/support/stats").then(setStats).catch(()=>{setStats(null);warn("Ticket totals unavailable.");});
  }
  function loadTickets(){
    const version=++listVersion.current;
    const params=new URLSearchParams({status:bucket,priority:level,portal,page:String(page)});
    void read("/api/admin/support?"+params).then(d=>{
      if(version===listVersion.current){setTickets(d.messages);setNext(d.hasNext);}
    }).catch(()=>{if(version===listVersion.current)warn("Could not load this queue.");})
      .finally(()=>{if(version===listVersion.current)setLoading(false);});
  }
  function loadThread(id:string){
    const version=++threadVersion.current;
    void read("/api/admin/support/"+id).then((d:Thread)=>{
      if(version!==threadVersion.current||d.message.id!==id)return;
      setThread(d);setCategory(d.message.category??"other");setPriority(d.message.priority);
    }).catch(()=>{if(version===threadVersion.current)warn("Could not load this conversation.");});
  }
  function select(id:string|null){
    if(saving.current||id===selectedId)return;
    if((replyText.trim()||noteText.trim())&&!window.confirm("Discard the unsent ticket draft?"))return;
    ++threadVersion.current;setThread(null);setSelectedId(id);setReplyText("");setNoteText("");warn("");
    if(id)loadThread(id);
  }
  function changeQueue(status:string,priority:string,number=1,source=portal){
    if(saving.current || (status===bucket && priority===level && number===page && source===portal))return;
    if((replyText.trim()||noteText.trim())&&!window.confirm("Discard the unsent ticket draft?"))return;
    ++threadVersion.current;++listVersion.current;
    setSelectedId(null);setThread(null);setReplyText("");setNoteText("");warn("");
    setLoading(true);setNext(false);setTickets([]);
    setPortal(source);setBucket(status);setLevel(priority);setPage(number);
  }
  async function submit(action:string,body?:object){
    if(!selectedId||saving.current||thread?.message.id!==selectedId)return false;
    saving.current=true;lock(true);warn("");
    try{
      const res=await fetch("/api/admin/support/"+selectedId+"/"+action,{method:"POST",
        headers:{"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined});
      if(!res.ok){warn(res.status===403?"You no longer have access to this action.":"Action not confirmed. Check the conversation before retrying.");return false;}
      refreshAll();return true;
    }catch{warn("Connection interrupted. Check the conversation before retrying.");return false;}
    finally{saving.current=false;lock(false);}
  }
  function loadFaqs() {
    fetch("/api/admin/faqs").then((r) => r.json()).then((d) => setFaqs(d.faqs ?? []));
  }

  useEffect(loadStats, []);
  useEffect(loadTickets, [bucket,level,page,portal]);
  useEffect(loadFaqs, []);
  function refreshAll() {
    loadStats();
    setLoading(true);setNext(false);setTickets([]);
    loadTickets();
    if (selectedId) loadThread(selectedId);
  }

  async function assignToMe(){await submit("assign");}
  async function saveCategoryPriority(){await submit("category",{category,priority});}
  async function sendReply(resolve:boolean){
    if(replyText.trim()&&await submit("reply",{body:replyText,resolve}))setReplyText("");
  }
  async function resolveTicket(){if(replyText.trim())await sendReply(true);else await submit("resolve");}
  async function addNote(){if(noteText.trim()&&await submit("notes",{body:noteText}))setNoteText("");}
  async function closeTicket(){await submit("close");}

  async function createFaq() {
    if (!faqQuestion.trim() || !faqAnswer.trim()) return;
    await fetch("/api/admin/faqs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category: faqCategory, question: faqQuestion, answer: faqAnswer }),
    });
    setFaqQuestion("");
    setFaqAnswer("");
    setShowFaqForm(false);
    loadFaqs();
  }
  async function togglePublish(faq: Faq) {
    setFaqNotice("");
    try {
      const response=await fetch("/api/admin/faqs/"+faq.id,{
        method:"PATCH",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({published:!faq.published})
      });
      if(!response.ok){
        const body=await response.json();
        setFaqNotice(response.status===403?"Publishing requires content review access.":body.error||"Could not update this article.");
        return;
      }
      loadFaqs();
    }catch{
      setFaqNotice("Could not update this article. Try again.");
    }
  }
  async function removeFaq(id: string) {
    await fetch(`/api/admin/faqs/${id}`, { method: "DELETE" });
    loadFaqs();
  }

  return (
    <>
      <PageHeader title="Support" description="Totals cover all portals. Filter the ticket queue below." />

      {stats && (
        <div className="mb-6 grid grid-cols-3 gap-3 sm:grid-cols-6">
          <StatBox label="Total" value={stats.total} />
          <StatBox label="Open" value={stats.open} />
          <StatBox label="Assigned" value={stats.assigned} />
          <StatBox label="Awaiting reply" value={stats.waitingOnCustomer} />
          <StatBox label="Resolved" value={stats.resolved} />
          <StatBox label="SLA breached" value={stats.slaBreached} danger />
        </div>
      )}

      <div className="rv-actions mb-4">
        <label>Queue <select className="rv-ctl" disabled={busy} value={bucket} onChange={e=>changeQueue(e.target.value,level)}>
          {BUCKET_TABS.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
        <label>Portal <select className="rv-ctl" disabled={busy} value={portal} onChange={e=>changeQueue(bucket,level,1,e.target.value)}>
          <option value="">All portals</option><option value="business">Business</option><option value="personal">Personal</option></select></label>
        <label>Priority <select className="rv-ctl" disabled={busy} value={level} onChange={e=>changeQueue(bucket,e.target.value)}>
          <option value="">Any priority</option>{Object.keys(PRIORITY_TONE).map(k=><option key={k}>{k}</option>)}</select></label>
        <button className="rv-ctl" disabled={busy||loading} onClick={()=>{warn("");refreshAll();}}>Refresh</button>
        {page>1&&<button className="rv-ctl" disabled={busy||loading} onClick={()=>changeQueue(bucket,level,page-1)}>Previous</button>}
        <span>Page {page}</span>
        {next&&<button className="rv-ctl" disabled={busy||loading} onClick={()=>changeQueue(bucket,level,page+1)}>Next</button>}
      </div>
      {problem&&<p className="mb-3 text-red-700" role="alert">{problem}</p>}
      {busy&&<p role="status">Saving…</p>}
      <Grid className="mb-8">
        {/* Ticket list — left column */}
        <div className="col-span-1 lg:col-span-5">
          <Card
            title="Tickets"
            padding={false}
            className="flex h-full flex-col"
          >
            <div className="flex max-h-[720px] flex-col gap-2 overflow-y-auto p-6 pt-0">
              {tickets.map((t) => (
                <button
                  key={t.id}
                  disabled={busy} onClick={() => select(t.id)}
                  className={`min-w-0 rounded-xl border px-4 py-3 text-left ${
                    selectedId === t.id ? "border-indigo/40 bg-indigo/5" : "border-border-soft bg-white"
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-medium text-indigo">
                      {t.business_portal?"Business":"Personal"} · {t.phone}
                    </p>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {isOverdue(t) && <Badge tone="red">SLA</Badge>}
                      <Badge tone={PRIORITY_TONE[t.priority] ?? "indigo"} uppercase>
                        {t.priority}
                      </Badge>
                    </div>
                  </div>
                  <p className="mb-1 break-words text-sm font-semibold">{t.subject}</p>
                  <p className="mb-1 truncate text-xs text-text-secondary">{t.body}</p>
                  <div className="flex flex-wrap items-center gap-2 break-all">
                    <Badge tone={STATUS_TONE[t.status] ?? "neutral"}>{t.status.replace(/_/g, " ")}</Badge>
                    {t.category && <span className="text-[10px] text-text-secondary">{t.category}</span>}
                    {t.assigned_admin_email && <span className="text-[10px] text-text-secondary">· {t.assigned_admin_email}</span>}
                  </div>
                </button>
              ))}
              {loading&&<p role="status">Loading tickets…</p>}
              {!loading&&!problem&&tickets.length === 0 && <EmptyState message="No tickets in this view." />}
            </div>
          </Card>
        </div>

        {/* Ticket detail — right column */}
        <div className="col-span-1 lg:col-span-7">
          {!thread ? (
            <Card className="flex h-full items-center justify-center">
              <EmptyState message="Select a ticket to see the thread, notes, and timeline." />
            </Card>
          ) : (
            <Card title={thread.message.subject}>
              <p className="text-sm font-semibold">{thread.message.business_portal?"Business":"Personal"} support</p>
              <div className="mb-4 flex flex-wrap gap-2">
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-lg border border-border-soft px-2 py-1.5 text-xs">
                  {["kyc", "payments", "vtu", "esim", "card", "dollar_account", "other"].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <select value={priority} onChange={(e) => setPriority(e.target.value)} className="rounded-lg border border-border-soft px-2 py-1.5 text-xs">
                  {["low", "medium", "high", "urgent"].map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
                <button onClick={saveCategoryPriority} className="rounded-lg bg-indigo/10 px-3 py-1.5 text-xs font-semibold text-indigo">
                  Save
                </button>
                <button onClick={assignToMe} className="min-h-11 rounded-xl bg-indigo px-3 py-2 text-xs font-semibold text-white">
                  Assign to me
                </button>
                {thread.message.status === "resolved" && (
                  <button onClick={closeTicket} className="rounded-lg bg-indigo/10 px-3 py-1.5 text-xs font-semibold text-indigo">
                    Close ticket
                  </button>
                )}
              </div>

              <div className="mb-4 flex flex-col gap-2">
                <div className="rounded-xl bg-indigo/5 px-3 py-2 text-sm text-indigo">{thread.message.body}</div>
                {thread.replies.map((r) => (
                  <div
                    key={r.id}
                    className={`max-w-[90%] rounded-xl px-3 py-2 text-sm ${
                      r.author_type === "admin" ? "self-start bg-raviion-green/10 text-indigo" : "ml-auto self-end bg-indigo text-white"
                    }`}
                  >
                    {r.body}
                  </div>
                ))}
              </div>

              <div className="mb-4 flex gap-2">
                <input
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  aria-label="Reply to customer" placeholder="Reply to the customer…"
                  className="flex-1 rounded-lg border border-border-soft px-3 py-2 text-sm"
                />
                <button disabled={busy||!replyText.trim()} onClick={() => sendReply(false)} className="min-h-11 disabled:opacity-60 rounded-lg bg-indigo px-3 text-sm font-semibold text-white">
                  Reply
                </button>
                <button disabled={busy} onClick={resolveTicket} className="min-h-11 rounded-lg border border-border-soft bg-white px-3 text-sm font-semibold text-indigo">
                  {replyText.trim()?"Reply and resolve":"Resolve"}
                </button>
              </div>

              <p className="mb-2 text-xs font-semibold text-text-secondary">Internal notes (not visible to customer)</p>
              <div className="mb-2 flex flex-col gap-1.5">
                {thread.notes.map((n) => (
                  <p key={n.id} className="rounded-lg bg-gold/10 px-2.5 py-1.5 text-xs text-text-secondary">
                    <span className="font-semibold">{n.admin_email}:</span> {n.body}
                  </p>
                ))}
              </div>
              <div className="mb-4 flex gap-2">
                <input
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  aria-label="Internal note" placeholder="Add an internal note…"
                  className="flex-1 rounded-lg border border-border-soft px-3 py-2 text-sm"
                />
                <button disabled={busy||!noteText.trim()} onClick={addNote} className="min-h-11 rounded-lg bg-indigo/10 px-3 text-sm font-semibold text-indigo">
                  Save internal note
                </button>
              </div>

              <p className="mb-2 text-xs font-semibold text-text-secondary">Status timeline</p>
              <div className="flex flex-col gap-1">
                {thread.timeline.map((e, i) => (
                  <p key={i} className="text-xs text-text-secondary">
                    {e.from_status ? `${e.from_status} → ` : ""}
                    {e.to_status.replace(/_/g, " ")} · {e.actor_type} · {new Date(e.created_at).toLocaleString()}
                  </p>
                ))}
              </div>
            </Card>
          )}
        </div>
      </Grid>

      <Card
        title="Knowledge base"
        action={
          <button onClick={() => setShowFaqForm((s) => !s)} className="text-xs font-semibold text-raviion-green">
            {showFaqForm ? "Cancel" : "New article"}
          </button>
        }
      >
        {showFaqForm && (
          <div className="mb-4 rounded-2xl border border-border-soft p-4">
            <select value={faqCategory} onChange={(e) => setFaqCategory(e.target.value)} className="mb-2 w-full rounded-lg border border-border-soft px-3 py-2 text-sm">
              {["general", "kyc", "payments", "vtu", "esim", "card", "dollar_account"].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              value={faqQuestion}
              onChange={(e) => setFaqQuestion(e.target.value)}
              placeholder="Question"
              className="mb-2 w-full rounded-lg border border-border-soft px-3 py-2 text-sm"
            />
            <textarea
              value={faqAnswer}
              onChange={(e) => setFaqAnswer(e.target.value)}
              placeholder="Answer"
              rows={3}
              className="mb-2 w-full rounded-lg border border-border-soft px-3 py-2 text-sm"
            />
            <button onClick={createFaq} className="min-h-11 rounded-xl bg-indigo px-4 py-2 text-sm font-semibold text-white">
              Publish
            </button>
          </div>
        )}

        {faqNotice&&<p role="status" className="my-3 text-sm text-indigo">{faqNotice}</p>}
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
          {faqs.map((f) => (
            <div key={f.id} className="rounded-xl border border-border-soft px-4 py-3">
              <div className="mb-1 flex items-center justify-between gap-2">
                <p className="truncate text-sm font-medium text-indigo">{f.question}</p>
                <Badge tone={f.published ? "green" : "neutral"}>{f.published ? "Published" : "Draft"}</Badge>
              </div>
              <p className="mb-2 text-xs text-text-secondary">{f.answer}</p>
              <div className="flex gap-3">
                <button onClick={() => togglePublish(f)} className="text-xs font-semibold text-indigo underline">
                  {f.published ? "Unpublish" : "Publish"}
                </button>
                <button onClick={() => removeFaq(f.id)} className="text-xs font-semibold text-red-600 underline">
                  Delete
                </button>
              </div>
            </div>
          ))}
          {faqs.length === 0 && <EmptyState message="No articles yet." />}
        </div>
      </Card>
    </>
  );
}
