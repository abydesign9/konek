import {randomUUID,createHash} from "node:crypto";
import type {Pool} from "pg";
import {query} from "@/lib/db";
import {requireProgramme} from "@/lib/security/programmes";
import {selectVendor} from "@/vendors/registry";
import {lookupFixture,type BillerInput} from "@/vendors/billLookup";
import {validateSubscriber} from "./connectivityValidation";

export class BillCheckError extends Error {}
function binding(id:string,b:BillerInput) {
  return createHash("sha256").update(JSON.stringify([id,b.serviceType,b.network.toUpperCase(),b.phone,
    b.amountMinor,b.meterType??null,b.planExternalId??null,"NGN",0])).digest("hex");
}
async function validate(b:BillerInput,c?:Pick<Pool,"query">){
  if(!["electricity","cable"].includes(b.serviceType)||typeof b.network!=="string"||typeof b.phone!=="string"||
    !Number.isSafeInteger(b.amountMinor)||b.amountMinor<=0||validateSubscriber(b.serviceType,b.network,b.phone))
    throw new BillCheckError("Check the provider, number and amount.");
  if(b.serviceType==="electricity"){
    if(!["prepaid","postpaid"].includes(b.meterType||"")||b.planExternalId||b.amountMinor<10000)
      throw new BillCheckError("Choose the meter type and at least ₦100.");
  } else {
    if(b.meterType||typeof b.planExternalId!=="string"||!b.planExternalId) throw new BillCheckError("Choose a TV package.");
    const run:typeof query=c?(text,params)=>c.query(text,params):query;
    const plans=await run(`SELECT price_minor,currency,network FROM catalog_items
      WHERE service_type='cable' AND active AND external_id=$1 FOR SHARE`,[b.planExternalId]);
    if(!plans.rowCount||plans.rows.some(r=>r.currency!=="NGN"||Number(r.price_minor)!==b.amountMinor||
      r.network?.toUpperCase()!==b.network.toUpperCase())) throw new BillCheckError("Refresh the package and check the current price.");
  }
}
export async function issueCheck(user:string,b:BillerInput){
  requireProgramme();
  await validate(b);
  const vendor=(await selectVendor(b.serviceType)).id;
  const result=lookupFixture(vendor,b);
  if(!result.verified) throw new BillCheckError(result.reason==="unmatched"?"Account not found. Check the number.":"Biller unavailable. No payment was made.");
  const id=randomUUID();
  const row=await query("INSERT INTO bill_checks(id,owner_id,vendor,binding) VALUES ($1,$2,$3,$4) RETURNING valid_until",
    [id,user,vendor,binding(id,b)]);
  return {...result,checkId:id,expiresAt:row.rows[0].valid_until,totalMinor:b.amountMinor,simulation:true};
}

export async function consumeCheck(c:Pick<Pool,"query">,user:string,vendor:string,id:string|undefined,txn:string,b:BillerInput){
  requireProgramme();
  if(!id||!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)) throw new BillCheckError("Verify this account before paying.");
  await validate(b,c);
  const claim=await c.query(`UPDATE bill_checks SET txn_id=$1 WHERE id=$2 AND owner_id=$3 AND vendor=$4
    AND txn_id IS NULL AND valid_until>clock_timestamp() AND binding=$5 RETURNING id`,[txn,id,user,vendor,binding(id,b)]);
  if(!claim.rowCount) throw new BillCheckError("Verification changed or expired. Check the details again.");
}
