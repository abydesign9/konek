"use client";

import { Fragment, useEffect, useState } from "react";
import { PROGRAM_FORMS, PROGRAM_LABEL, type ProgramKey } from "@/lib/programs/programForms";

interface Application {
  id: string;
  program: ProgramKey;
  full_name: string;
  email: string;
  phone: string | null;
  country: string | null;
  details: Record<string, string>;
  status: string;
  created_at: string;
}

const TABS: ProgramKey[] = ["ambassador", "influencer", "creator_club"];

export function ProgramApplicationsConsole() {
  const [focus,setFocus]=useState("");
  useEffect(()=>{
    const p=new URLSearchParams(location.search),kind=p.get("program");
    if(kind==="ambassador"||kind==="creator_club"||kind==="influencer")setProgram(kind);
    setFocus(p.get("review")||"");setExpanded(p.get("review"));
  },[]);
  const [program, setProgram] = useState<ProgramKey>("ambassador");
  const [rows, setRows] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);

  const [error,warn]=useState("");
  const [busy,lock]=useState(false);
  const [reason,explain]=useState("");
  async function decide(row:Application,status:string){
    lock(true);warn("");
    try{
      const response=await fetch("/api/admin/program-applications",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({id:row.id,from:row.status,status,reason})});
      const result=await response.json();
      if(!response.ok){warn(result.error||"Couldn’t record this decision.");return;}
      setRows(previous=>previous.map(r=>r.id===row.id?{...r,status:result.status}:r));
      explain("");
    }catch{warn("Reload the list to check whether your decision was saved.");}
    finally{lock(false);}
  }

  useEffect(() => {
    const controller=new AbortController();
    warn("");setRows([]);
    setLoading(true);
    fetch(`/api/admin/program-applications?program=${program}`,{signal:controller.signal})
      .then((r) => {if(!r.ok)throw Error();return r.json();})
      .then((d) => setRows(d.applications ?? []))
      .catch(()=>{if(!controller.signal.aborted)warn("Couldn’t load these applications. Reload to try again.");})
      .finally(() => {if(!controller.signal.aborted)setLoading(false);});
    return ()=>controller.abort();
  }, [program]);

  const detailFields = PROGRAM_FORMS[program].fields;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-indigo">Applications</h1>
          <p className="text-sm text-indigo/55">Campus Ambassadors, Influencers and Creator Club submissions.</p>
        </div>
        <a
          href={`/api/admin/program-applications/export?program=${program}`}
          className="rounded-xl bg-indigo px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90"
        >
          ⬇ Export CSV
        </a>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t}
            disabled={busy} onClick={() => { explain("");setProgram(t); setFocus("");setExpanded(null); }}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
              program === t ? "bg-indigo text-white" : "bg-indigo/5 text-indigo/70 hover:bg-indigo/10"
            }`}
          >
            {PROGRAM_LABEL[t]}
          </button>
        ))}
      </div>

      {error&&<p className="mb-4" role="alert">{error}</p>}
      {loading ? (
        <p className="py-12 text-center text-indigo/50">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-indigo/15 py-12 text-center text-indigo/50">
          No {PROGRAM_LABEL[program]} applications yet.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-indigo/10 bg-white">
          <table className="w-full text-left text-sm tabular-nums">
            <thead className="border-b border-indigo/10 bg-indigo/[0.03] text-xs uppercase tracking-wide text-indigo/50">
              <tr>
                <th className="px-4 py-3 font-semibold">Submitted</th>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Country</th>
                <th className="px-4 py-3 font-semibold"></th>
              </tr>
            </thead>
            <tbody>
              {[...rows].sort((a,b)=>Number(b.id===focus)-Number(a.id===focus)).map((r) => (
                <Fragment key={r.id}>
                  <tr data-selected={focus===r.id} className="border-b border-indigo/5">
                    <td className="px-4 py-3 text-indigo/60">{new Date(r.created_at).toLocaleDateString()}</td>
                    <td className="px-4 py-3 font-semibold text-indigo">{r.full_name}</td>
                    <td className="px-4 py-3 text-indigo/70">{r.email}</td>
                    <td className="px-4 py-3 text-indigo/70">{r.country}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        disabled={busy} onClick={() => {explain("");setExpanded(expanded === r.id ? null : r.id);}}
                        className="text-xs font-semibold text-raviion-green"
                      >
                        {r.status} · {expanded === r.id ? "Hide" : "View"}
                      </button>
                    </td>
                  </tr>
                  {expanded === r.id && (
                    <tr className="border-b border-indigo/5 bg-indigo/[0.02]">
                      <td colSpan={5} className="px-4 py-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Detail label="Phone" value={r.phone} />
                          {detailFields.map((f) => (
                            <Detail key={f.name} label={f.label} value={r.details?.[f.name]} />
                          ))}
                        </div>
                        {(r.status==="new"||r.status==="reviewing")&&<div className="mt-4 space-y-3">
                          <label>Review note<textarea className="block w-full rounded-xl border p-3" value={reason} maxLength={400} placeholder="Explain your decision" onChange={e=>explain(e.target.value)}/></label>
                          <div className="flex gap-3">{(r.status==="new"?["reviewing"]:["accepted","rejected"]).map(status=>
                            <button key={status} className="rv-action disabled:opacity-40" disabled={busy||reason.trim().length<5} onClick={()=>decide(r,status)}>
                              {status==="reviewing"?"Start review":status==="accepted"?"Accept application":"Reject application"}
                            </button>)}</div>
                        </div>}
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-indigo/40">{label}</p>
      <p className="mt-0.5 whitespace-pre-wrap text-sm text-indigo/75">{value}</p>
    </div>
  );
}
