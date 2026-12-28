"use client";

import { useEffect, useState } from "react";
import { Card, PageHeader } from "@/components/adminUi";

interface Section {
  label: string;
  heading: string;
  body: string;
}
interface Page {
  slug: string;
  title: string;
  subtitle: string | null;
  sections: Section[];
  published: boolean;
  revision: number;
  currentRevision: number;
}



export function PagesConsole(){
  const [slug,select]=useState("about");
  return <><nav className="rv-actions mb-5" aria-label="Content pages">{["about","homepage"].map(s=>
    <button className="rv-ctl" key={s} aria-pressed={slug===s} onClick={()=>{if(slug!==s&&confirm("Leave this editor? Unsaved changes will be discarded."))select(s);}}>{s==="about"?"About":"Homepage"}</button>)}</nav>
    <Editor key={slug} slug={slug}/></>;
}
function Editor({slug:SLUG}:{slug:string}){
  const home=SLUG==="homepage";
  const [mobile,setMobile]=useState(false);
  const [page, setPage] = useState<Page | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [preview,setPreview]=useState<Page|null>(null);
  const [draftReview,setDraftReview]=useState(false);
  useEffect(() => {
    const controller=new AbortController();
    fetch("/api/admin/content-pages/"+SLUG,{signal:controller.signal,cache:"no-store"})
      .then(async r=>{if(!r.ok)throw Error();const d=await r.json();setPage(d.page);})
      .catch(()=>{if(!controller.signal.aborted)setMsg("Could not load the page. Check your access and reload.");});
    return ()=>controller.abort();
  }, [SLUG]);

  async function inspect(revision:number){
    setSaving(true);setMsg(null);
    try{
      const r=await fetch("/api/admin/content-pages/"+SLUG+"?revision="+revision,{cache:"no-store"});
      if(!r.ok)throw Error();
      const {page:prior}=await r.json();
      setPreview(prior);setDraftReview(false);
    }catch{setMsg("This revision is unavailable.");}
    finally{setSaving(false);}
  }

  function edit(patch: Partial<Page>) {
    setPage((p) => (p ? { ...p, ...patch } : p));
  }
  function editSection(i: number, patch: Partial<Section>) {
    setPage((p) => (p ? { ...p, sections: p.sections.map((s, j) => (j === i ? { ...s, ...patch } : s)) } : p));
  }
  function addSection() {
    setPage((p) => (p ? { ...p, sections: [...p.sections, { label: "", heading: "", body: "" }] } : p));
  }
  function removeSection(i: number) {
    setPage((p) => (p ? { ...p, sections: p.sections.filter((_, j) => j !== i) } : p));
  }
  function move(i: number, dir: -1 | 1) {
    setPage((p) => {
      if (!p) return p;
      const j = i + dir;
      if (j < 0 || j >= p.sections.length) return p;
      const s = [...p.sections];
      [s[i], s[j]] = [s[j], s[i]];
      return { ...p, sections: s };
    });
  }

  async function save(){
    if(!page||!preview||saving)return;
    setSaving(true);setMsg(null);
    try{
      const r=await fetch("/api/admin/content-pages/"+SLUG,{method:"PUT",headers:{"Content-Type":"application/json"},
        body:JSON.stringify(draftReview?preview:{currentRevision:page.currentRevision,restoreRevision:preview.revision})});
      const data=await r.json();
      if(!r.ok){setMsg(data.error||"Save failed.");return;}
      setPage(data.page);setPreview(null);
      setMsg("Saved revision "+data.page.revision+". "+(data.page.published?"The page is public.":"The page is unpublished."));
    }catch{setMsg("Could not confirm the save. Reload to check the current revision.");}
    finally{setSaving(false);}
  }
  if(!page)return <p role="status">{msg||"Loading the page…"}</p>;
  return (
    <>
      <PageHeader title="Public pages" description={home?"Edit the first homepage headline, introduction and sections. Unpublishing restores the default campaign.":"Edit the About page. Preview the section order and visibility before saving."}/>
      {msg&&<p className="mb-3 text-sm" role="status">{msg}</p>}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <b>Current revision {page.currentRevision}</b>
        <button disabled={saving} onClick={()=>{setPreview(page);setDraftReview(true);setMsg(null);}}
          className="rounded-xl bg-indigo px-4 py-3 text-sm font-semibold text-white">Preview changes</button>
        <label className="text-sm">Previous version{" "}
          <select className="rounded-lg border p-2" disabled={saving||page.currentRevision<=1} value={!draftReview&&preview?preview.revision:""}
           onChange={e=>{if(e.target.value)void inspect(Number(e.target.value));else setPreview(null);}}>
            <option value="">Select</option>
            {Array.from({length:page.currentRevision-1},(_,i)=>page.currentRevision-i-1).map(n=><option key={n} value={n}>Revision {n}</option>)}
          </select>
        </label>
        <a href={home?"/":"/about"} target="_blank" rel="noreferrer" className="text-sm font-semibold text-raviion-green">View public page ↗</a>
      </div>
      {preview?<Card title={draftReview?"Review changes":"Revision "+preview.revision} className="mb-5">
        <p className="text-sm font-semibold">{preview.published?"Public after saving":"Hidden after saving"}</p>
        <div className="rv-actions mt-3"><button className="rv-ctl" aria-pressed={!mobile} onClick={()=>setMobile(false)}>Desktop</button><button className="rv-ctl" aria-pressed={mobile} onClick={()=>setMobile(true)}>Mobile</button></div>
        <div style={{maxWidth:mobile?390:1080}} className="my-4 space-y-4 break-words rounded-xl border bg-white p-5">
          <h2 className="text-xl font-bold">{preview.title}</h2><p>{preview.subtitle}</p>
          {preview.sections.map((s,i)=><section key={i}><small>{s.label}</small><h3 className="font-semibold">{s.heading}</h3>
            <p className="whitespace-pre-wrap">{s.body}</p></section>)}
        </div>
        <p className="mb-3 text-sm">Saving creates revision {page.currentRevision+1}. Earlier versions stay available.</p>
        <button disabled={saving} onClick={save} className="rounded-xl bg-indigo px-4 py-3 text-sm font-semibold text-white">
          {draftReview?"Save changes":"Restore as new revision"}</button>
        <button disabled={saving} className="p-3 text-sm" onClick={()=>setPreview(null)}>Back to editor</button>
      </Card>:<>
      <label className="mb-4 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={page.published} onChange={e=>edit({published:e.target.checked})}/>Published
      </label>
      <Card title="Header" className="mb-5">
        <label className="block text-xs text-text-secondary">
          Title
          <textarea value={page.title} onChange={(e) => edit({ title: e.target.value })} rows={2} className="mt-1 w-full rounded-lg border border-border-soft px-3 py-2 text-sm" />
        </label>
        <label className="mt-3 block text-xs text-text-secondary">
          Subtitle
          <textarea value={page.subtitle ?? ""} onChange={(e) => edit({ subtitle: e.target.value })} rows={2} className="mt-1 w-full rounded-lg border border-border-soft px-3 py-2 text-sm" />
        </label>
      </Card>

      <div className="space-y-4">
        {page.sections.map((s, i) => (
          <Card
            key={i}
            title={`Section ${i + 1}`}
            action={
              <div className="flex items-center gap-2 text-xs">
                <button onClick={() => move(i, -1)} className="text-text-secondary" title="Move up">↑</button>
                <button onClick={() => move(i, 1)} className="text-text-secondary" title="Move down">↓</button>
                <button onClick={() => removeSection(i)} className="font-semibold text-red-600">Remove</button>
              </div>
            }
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <label className="text-xs text-text-secondary">
                Label (eyebrow)
                <input value={s.label} onChange={(e) => editSection(i, { label: e.target.value })} className="mt-1 w-full rounded-lg border border-border-soft px-3 py-2 text-sm" />
              </label>
              <label className="text-xs text-text-secondary">
                Heading
                <input value={s.heading} onChange={(e) => editSection(i, { heading: e.target.value })} className="mt-1 w-full rounded-lg border border-border-soft px-3 py-2 text-sm" />
              </label>
            </div>
            <label className="mt-3 block text-xs text-text-secondary">
              Body
              <textarea value={s.body} onChange={(e) => editSection(i, { body: e.target.value })} rows={6} className="mt-1 w-full rounded-lg border border-border-soft px-3 py-2 text-sm" />
            </label>
          </Card>
        ))}
      </div>

      <button onClick={addSection} className="mt-4 rounded-lg border border-dashed border-indigo/30 px-4 py-2.5 text-sm font-semibold text-indigo">
        + Add section
      </button>
      </>}
    </>
  );
}
