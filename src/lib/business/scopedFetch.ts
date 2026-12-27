// Bind requests to the workspace that rendered the form, never a mutable
// global cookie shared by multiple tabs. Server membership checks are mandatory.
export function businessFetch(url:string,init:RequestInit={}) {
  const scope=document.querySelector<HTMLElement>("[data-business-scope]")?.dataset.businessScope;
  if (!scope || !url.startsWith("/api/business/")) throw new Error("Missing workspace");
  const headers=new Headers(init.headers);
  headers.set("x-konek-workspace",scope);
  return fetch(url,{...init,headers,cache:"no-store"});
}

// A scope switch remounts the workspace. Discard even a successful export
// if the element, signed-in actor or company changed while it was pending.
export async function workspaceExport<T>(company:string|undefined,load:()=>Promise<T>):Promise<T|undefined>{
  const current=()=>document.querySelector<HTMLElement>("[data-business-scope]");
  const root=current();
  const actor=root?.dataset.workspaceUser;
  if(!root||!actor||!company||root.dataset.businessScope!==company)return;
  const data=await load();
  if(root===current()&&actor===root.dataset.workspaceUser&&company===root.dataset.businessScope)return data;
}

export async function downloadBusinessFile(path:string) {
  const scope=document.querySelector<HTMLElement>("[data-business-scope]")?.dataset.businessScope;
  const file=await workspaceExport(scope,async()=>{
    const response=await businessFetch(path);
    return response.ok?response.blob():undefined;
  }).catch(()=>undefined);
  if (!file) {window.alert("Export unavailable. Check your current workspace and permissions.");return;}
  const link=document.createElement("a");
  link.href=URL.createObjectURL(file);
  link.download=path.includes("employees")?"employees.csv":"reports.csv";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}
