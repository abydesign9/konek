export function CheckConsent({checked,change}:{checked:boolean;change:(value:boolean)=>void}) {
  return <label className="mb-4 flex items-start gap-3 rounded-xl border border-indigo/10 bg-white p-4 text-sm leading-relaxed text-indigo">
    <input className="mt-1 h-4 w-4 shrink-0" type="checkbox" checked={checked} onChange={e=>change(e.target.checked)}/>
    I agree to this simulated identity check and storage of its result. I’ll use synthetic details only.
  </label>;
}
