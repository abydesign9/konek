import {randomUUID} from "node:crypto";
import {describe,it,expect} from "vitest";
import {query} from "@/lib/db";
import {command,desk,notices,subscribe,checkout} from "./service";
describe.skipIf(!process.env.DATABASE_URL)("invoice reminder scope",()=>{
 it("sends one opt-in notice and stops on cancellation, rotated link, dispute or settlement",async()=>{
  if(!(await query("SELECT current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL AS ok")).rows[0].ok)throw Error("Lab only");
  const actor=randomUUID(),company=randomUUID(),payer=randomUUID(),s={actor,company};
  for(const id of [actor,payer])await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES($1,$2,'Lab',5,'verified',$3)",[id,id+"@example.invalid",id.slice(0,8)]);
  await query("INSERT INTO business_accounts(id,owner_user_id,legal_name,business_type,kyb_status) VALUES($1,$2,'Lab Agency','sme','verified')",[company,actor]);
  const send=(b:Record<string,unknown>)=>command(s,b,randomUUID());
  const count=async()=>Number((await query("SELECT count(*) n FROM notifications WHERE user_id=$1 AND title='Invoice reminder'",[payer])).rows[0].n);
  for(const end of ["cancel","rotate","dispute","pay"]){
   const {id}=await send({action:"draft",reference:end,currency:"USD",lines:[{name:"Design",quantity:1,unit:1000}],discount:0,tax:0,due:new Date(Date.now()+86400000).toISOString()});
   const version=(await desk(s)).invoices.find(i=>i.id===id)!.version;
   const token=(await send({action:"issue",id,version})).token!;
   const due=async()=>{await query("UPDATE commerce_invoices SET next_notice=now()-interval '1 hour' WHERE id=$1",[id]);await Promise.all([notices(),notices()]);};
   const before=await count();
   await subscribe(token,payer,true);await due();expect(await count()).toBe(before+1);
   await subscribe(token,payer,false);await due();expect(await count()).toBe(before+1);
   await subscribe(token,payer,true);
   if(end==="pay")await checkout(token,{key:randomUUID(),version,amount:1000});else await send({action:end,id,version});
   await due();expect(await count()).toBe(before+1);
  }
 });
});
