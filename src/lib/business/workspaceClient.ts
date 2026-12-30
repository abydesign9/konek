export type Choice={id:string;name:string;role:string;status:string;invitation:string|null;expires:string|null};
export type Options={registration:boolean;user:string;choices:Choice[]};

// Never carry arbitrary URLs, query strings, or private fragments through login.
const pages=new Set(["/business",...["api","billing","books","campaigns","cards","commerce","distributions",
  "employees","registration","recurring","reports","rewards","security","settings","support","vendors"].map(page=>"/business/"+page)]);
export function businessPath(value:string|null){
  return value && pages.has(value) ? value : null;
}
export function businessLogin(value:string|null){
  return "/business-login?next="+(businessPath(value)??"/business");
}
export function selection(options:Options,saved:string|null){
  const available=options.choices.filter(c=>!c.invitation);
  if(saved==="apply"&&!available.some(c=>c.role==="owner"))return "apply";
  if(saved)return available.some(c=>c.id===saved)?saved:null;
  if(!options.choices.length)return "apply";
  return available.length===1?available[0].id:null;
}
export function stillAuthorised(previous:Options,next:Options,id:string|null){
  if(previous.user!==next.user)return false;
  if(!id)return true;
  if(id==="apply")return selection(next,id)==="apply";
  const before=previous.choices.find(c=>c.id===id&&!c.invitation);
  return !!before&&next.choices.some(c=>!c.invitation&&c.id===id&&c.name===before.name&&c.role===before.role&&c.status===before.status);
}
export class WorkspaceFailure extends Error{
  constructor(public status:number,message:string){super(message);}
}
export async function loadWorkspaces(signal:AbortSignal):Promise<Options>{
  const res=await fetch("/api/workspaces",{cache:"no-store",signal});
  if(res.status===401)throw new WorkspaceFailure(401,"Your session expired. Sign in again.");
  if(res.status===403)throw new WorkspaceFailure(403,"You do not have access to these workspaces.");
  if(!res.ok)throw new WorkspaceFailure(res.status,"The workspace service is unavailable. Try again shortly.");
  const data=await res.json();
  if(!data||typeof data.user!=="string"||!data.user||!Array.isArray(data.choices)||
    !data.choices.every((c:Choice)=>c&&typeof c.id==="string"&&typeof c.name==="string"&&
      typeof c.status==="string"&&typeof c.role==="string"&&(c.invitation===null||typeof c.invitation==="string")))
    throw new WorkspaceFailure(502,"The workspace service returned an incomplete response. Try again.");
  return data;
}
