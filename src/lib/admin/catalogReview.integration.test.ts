import {it,expect,vi} from "vitest";
import {randomUUID} from "node:crypto";
import {NextRequest} from "next/server";
import {query} from "@/lib/db";
import {POST} from "@/app/api/admin/rates/catalog/import/route";
import {reviewPrices} from "./priceSheet";

// Authentication is tested separately on the signed registration fixture.
vi.mock("@/lib/admin/session",()=>({getAdminSession:async()=>({role:"finance",adminUserId:"test-finance"})}));
it.skipIf(!process.env.DATABASE_URL)("compares reviewed prices, rejects a stale sheet and imports the valid 49 once",async()=>{
 if(!(await query("SELECT 1 WHERE current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL")).rowCount)throw Error("Synthetic socket only");
 const vendor=randomUUID();
 const source=Array.from({length:50},(_,i)=>({serviceType:"data",externalId:"SKU"+(i===27?4:i),costMinor:2500,priceMinor:4000,name:"Test",currency:"NGN",network:""}));
 for(const row of source.filter((_,i)=>i!==27).slice(0,37))await query("INSERT INTO catalog_items(vendor,service_type,external_id,name,cost_minor,price_minor,currency) VALUES($1,'data',$2,'Test',2500,3000,'NGN')",[vendor,row.externalId]);
 const current=async()=>(await query<{service_type:string;external_id:string;vendor:string;price_minor:string;currency:string}>("SELECT * FROM catalog_items WHERE vendor=$1",[vendor])).rows;
 const preview=reviewPrices(source,await current(),vendor,20);
 const post=(rows:object[])=>POST(new NextRequest("https://fixture.invalid/api/admin/rates/catalog/import",{method:"POST",body:JSON.stringify({vendor,rows})}));
 expect((await post(source)).status).toBe(400);
 const ready=preview.filter(x=>!x.duplicate).map(x=>({...x.source,prior:x.prior}));
 expect(await (await post(ready)).json()).toMatchObject({rows:49,created:12,updated:37});
 expect((await post(ready)).status).toBe(409);
 const result=await current();
 expect(result).toHaveLength(49);
 expect(result.every(x=>Number(x.price_minor)===4000)).toBe(true);
});
