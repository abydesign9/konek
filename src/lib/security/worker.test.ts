import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {it,expect,vi} from "vitest";

function fixture(){
 const origin="https://fixture.invalid";
 const listeners=new Map<string,(event:object)=>void>();
 const openWindow=vi.fn(),put=vi.fn(),remove=vi.fn(),fetch=vi.fn();
 const cache={put,match:async()=>undefined,keys:async()=>[]};
 const self={location:{origin},registration:{scope:origin+"/"},clients:{openWindow,claim:vi.fn(),matchAll:async()=>[]},
  addEventListener:(name:string,fn:(event:object)=>void)=>listeners.set(name,fn)};
 runInNewContext(readFileSync("public/sw.js","utf8"),{self,URL,fetch,caches:{open:async()=>cache,keys:async()=>["apis","konek-build-assets","unrelated"],delete:remove}});
 const fire=async (name:string,fields:object)=>{
   let result:Promise<unknown>|undefined;
   const accept=(task:Promise<unknown>)=>{result=task;};
   listeners.get(name)!({...fields,respondWith:accept,waitUntil:accept});
   return await result;
 };
 return {fire,origin,put,fetch,openWindow,remove};
}

it("keeps account responses, navigation and private files outside the worker cache",async()=>{
 const {fire,origin,put,fetch}=fixture();
 for(const path of ["/api/wallet","/business","/admin","/_next/static/chunks/app/admin/page.js","/_next/static/a.js?token=test","https://foreign.invalid/_next/static/a.js"]){
  await fire("fetch",{request:new Request(new URL(path,origin))});
 }
 await fire("fetch",{request:new Request(origin+"/_next/static/a.js",{headers:{Authorization:"fixture"}})});
 expect(fetch).not.toHaveBeenCalled();
 const request=new Request(origin+"/_next/static/a.js");
 for(const policy of ["private","no-store","public, immutable"]){
  fetch.mockResolvedValueOnce(new Response("fixture",{headers:{"Cache-Control":policy,"Content-Type":"text/javascript"}}));
  await fire("fetch",{request});
 }
 expect(put).toHaveBeenCalledTimes(1);
});
it("retires former response caches and confines notification clicks to the application",async()=>{
 const {fire,origin,remove,openWindow}=fixture();
 await fire("activate",{});
 expect(remove.mock.calls.map(args=>args[0])).toEqual(["apis","konek-build-assets"]);
 for(const url of ["//foreign.invalid/message","javascript:void(0)","/business/books"]){
  await fire("notificationclick",{notification:{close:vi.fn(),data:{url}}});
 }
 expect(openWindow.mock.calls.map(args=>args[0])).toEqual([origin+"/home",origin+"/home",origin+"/business/books"]);
});
