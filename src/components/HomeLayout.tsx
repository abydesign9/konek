"use client";

import {V7Icon} from "./V7Icon";
import { useEffect, useState, type ReactNode } from "react";

const names = {
  actions: "Quick actions",
  favourites: "Favourites",
  plan: "Spending plan",
  recent: "Recent activity",
  repeat: "Repeat a purchase",
  discover: "Discover",
};
type Widget = keyof typeof names;
const defaults = Object.keys(names) as Widget[];
type Layout = { order: Widget[]; hidden: Widget[] };
const initial: Layout = { order: defaults, hidden: ["repeat","discover"] };

export function HomeLayout({ account, summary, widgets }: {
  account: string; summary: ReactNode; widgets: Record<Widget, ReactNode>;
}) {
  const key = "raviion.home.v7." + account;
  const [layout, setLayout] = useState(initial);
  const [draft, setDraft] = useState<Layout | null>(null);
  const [temporary, setTemporary] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "null");
      if (Array.isArray(saved?.order) && Array.isArray(saved.hidden)) {
        const order = [...new Set<Widget>([...saved.order, ...defaults])].filter(id => defaults.includes(id));
        setLayout({ order, hidden: defaults.filter(id => saved.hidden.includes(id)) });
      }
    } catch { setTemporary(true); }
  }, [key]);
  function move(from: number, to: number) {
    if (!draft || from < 0 || to < 0 || to >= draft.order.length) return;
    const order = [...draft.order];
    order.splice(to, 0, ...order.splice(from, 1));
    setDraft({ ...draft, order });
  }
  function save() {
    if (!draft) return;
    try { localStorage.setItem(key, JSON.stringify(draft)); setTemporary(false); }
    catch { setTemporary(true); }
    setLayout(draft);
    setDraft(null);
  }
  return <div className="px-3 sm:px-2">
    <button aria-label={draft?"Close editor":"Edit home"} className="v7-edit" aria-expanded={!!draft} onClick={()=>setDraft(draft?null:layout)}><V7Icon name="sliders-horizontal"/></button>
    {temporary && <p role="status">Changes only apply to this visit.</p>}
    {draft && <section className="rv-panel mx-auto mb-5 max-w-lg text-sm">
      <div className="v7-between"><h2>Customise home</h2><button className="mb-3" onClick={()=>setDraft(null)}>Cancel</button></div>
      <p className="mb-4 text-text-secondary">Choose what to show on this device. Drag or use the arrows to reorder.</p>
      {draft.order.map((id, index) => <div className="flex items-center border-t border-border-soft" key={id}
        draggable onDragStart={e => e.dataTransfer.setData("text/plain", id)}
        onDragOver={e => e.preventDefault()} onDrop={e => {
          e.preventDefault();
          move(draft.order.indexOf(e.dataTransfer.getData("text/plain") as Widget), index);
        }}>
        <label className="flex min-h-12 flex-1 items-center gap-3 font-semibold">
          <input className="h-5 w-5 accent-[#5144dc]" type="checkbox" checked={!draft.hidden.includes(id)}
            onChange={e => setDraft({...draft, hidden: e.target.checked ? draft.hidden.filter(k => k !== id) : [...draft.hidden,id]})}/>
          {names[id]}
        </label>
        {[-1,1].map(step => <button key={step} aria-label={`Move ${names[id]} ${step<0?"up":"down"}`}
          className="h-11 w-11 text-lg disabled:opacity-25" disabled={!draft.order[index+step]}
          onClick={() => move(index,index+step)}>{step<0?"↑":"↓"}</button>)}
      </div>)}
      <div className="mt-4 flex justify-between font-semibold">
        <button onClick={() => setDraft(initial)}>Restore defaults</button>
        <button className="rounded-xl bg-indigo px-5 py-3 text-white" onClick={save}>Save layout</button>
      </div>
    </section>}
    <div className="grid grid-cols-1 items-start gap-3.5 lg:grid-cols-2 lg:gap-6">
      {summary}
      {layout.order.map(id => !layout.hidden.includes(id) && widgets[id] &&
        <div key={id} className="min-w-0 only:col-span-full">{widgets[id]}</div>)}
    </div>
    <button className="v7-custom" onClick={()=>{setDraft(layout);window.scrollTo(0,0)}}>Customise home</button>
  </div>;
}
