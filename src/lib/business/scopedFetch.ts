// Bind requests to the workspace that rendered the form, never a mutable
// global cookie shared by multiple tabs. Server membership checks are mandatory.
export function businessFetch(url:string,init:RequestInit={}) {
  const scope=document.querySelector<HTMLElement>("[data-business-scope]")?.dataset.businessScope;
  if (!scope || !url.startsWith("/api/business/")) throw new Error("Missing workspace");
  const headers=new Headers(init.headers);
  headers.set("x-konek-workspace",scope);
  return fetch(url,{...init,headers,cache:"no-store"});
}

export async function downloadBusinessFile(path:string) {
  const response=await businessFetch(path);
  if (!response.ok) {window.alert("Export unavailable. Check your current workspace and permissions.");return;}
  const link=document.createElement("a");
  link.href=URL.createObjectURL(await response.blob());
  link.download=path.includes("employees")?"employees.csv":"reports.csv";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}
