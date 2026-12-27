import {V7Icon,type Glyph} from "./V7Icon";

export function ComingSoon(){
  return <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#eeebff] px-3 py-1 text-xs font-semibold text-[#4131b9]"><V7Icon name="clock" size={14}/>Coming soon</span>;
}

const previews = {
  card: ["Card controls","credit-card",["Card details","Freeze card","Monthly card limit","Card activity"]],
  issue: ["Create a virtual card","credit-card",["Card currency","Issuing fee","Spending limit","Review card order"]],
  plan: ["Your eSIM","signal",["Destination","Data remaining","Validity","Installation details","Renew plan"]],
  receipt: ["Transaction receipt","receipt",["Amount","Date and time","Reference","Payment status"]],
  deposit: ["Funding receipt","wallet",["Destination wallet","Amount credited","Fee","Reference"]],
  sales: ["Agent dashboard","store",["Product sales","Commission","Sales history","Commission report"]],
  invoice: ["Pay invoice","receipt",["Business","Invoice number","Amount due","Payment method"]],
  school: ["School payments","graduation-cap",["School","Student reference","Academic term","Amount"]],
} as const satisfies Record<string,readonly [string,Glyph,readonly string[]]>;

export function FeaturePreview({kind,open=false,soon=true}:{kind:keyof typeof previews;open?:boolean;soon?:boolean}){
  const [title,icon,fields]=previews[kind];
  return <details className="rv-panel my-3 text-left" open={open}>
    <summary className="cursor-pointer text-sm font-semibold">
      {title} · Preview
    </summary>
    <div className="v7-between my-4">
      <span className="v7-icon"><V7Icon name={icon}/></span>
      {soon&&<ComingSoon/>}
    </div>
    <dl className="text-sm">
      {fields.map(label=><div className="v7-between border-t border-indigo/10 py-3" key={label}>
        <dt>{label}</dt><dd aria-label="Preview only">—</dd>
      </div>)}
    </dl>
  </details>;
}
