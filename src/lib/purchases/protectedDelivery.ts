import { NextRequest,NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { verifyPin } from "@/lib/auth/pin";
import { checkRateLimit,RateLimitExceededError } from "@/lib/rateLimit";
import { getEsimActivation } from "@/lib/esim/esimService";
import { query,withTransaction } from "@/lib/db";
import { logAudit } from "@/lib/audit";

export function privateResponse(body:object,status=200) {
  return NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store, max-age=0","Pragma":"no-cache","Referrer-Policy":"no-referrer"}});
}

export async function reveal(req:NextRequest,id:string,kind:"esim"|"electricity") {
  const user=await getSessionUserId();
  if (!user) return privateResponse({error:"Sign in again."},401);
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return privateResponse({error:"Not found."},404);
  try {
    await checkRateLimit("delivery:"+user,8,900000);
  } catch (error) {
    if(error instanceof RateLimitExceededError) return privateResponse({error:"Try again later."},429);
    throw error;
  }
  const body=await req.json().catch(()=>null);
  if(typeof body?.pin!=="string" || !/^\d{4}$/.test(body.pin)) return privateResponse({error:"Enter your transaction PIN."},400);
  try {await verifyPin(user,body.pin);}
  catch {return privateResponse({error:"PIN not confirmed. Check your security settings."},403);}
  const sql=`SELECT t.status,t.token,t.vendor FROM transactions t
    WHERE t.id=$1 AND t.user_id=$2 AND t.type=$3 AND t.recipient->>'businessAccountId' IS NULL
      AND (t.type<>'electricity' OR t.recipient->>'meterType' IS DISTINCT FROM 'postpaid')`;
  const row=(await query(sql,[id,user,kind])).rows[0];
  if (!row) return privateResponse({error:"Not found."},404);
  const pending=()=>privateResponse({error:"Delivery is unavailable. Check this receipt again or contact support. Don’t buy again."},409);
  if(row.status!=="delivered" || !row.token) return pending();
  let result:object;
  if (kind==="esim") {
    try {
      const activation=await getEsimActivation(id,user);
      if (activation.iccid!==row.token) return pending();
      const allowed=await withTransaction(async c=>{
        await c.query("SELECT id FROM transactions WHERE id=$1 FOR UPDATE",[id]);
        if((await c.query("SELECT 1 FROM esim_cancellations WHERE txn_id=$1",[id])).rowCount) return false;
        await c.query("UPDATE esim_lab_profiles SET revealed_at=COALESCE(revealed_at,now()) WHERE txn_id=$1",[id]);
        return true;
      });
      if(!allowed) return pending();
      result={qrPayload:activation.qrPayload,smdpAddress:activation.smdpAddress,matchingId:activation.matchingId};
    } catch {return pending();}
  } else result={token:row.token};
  if(await getSessionUserId()!==user) return privateResponse({error:"Sign in again."},401);
  const current=(await query(sql,[id,user,kind])).rows[0];
  if (current?.status!=="delivered" || current.token!==row.token || current.vendor!==row.vendor) return pending();
  await logAudit(user,"delivery_revealed","transaction",id,{kind});
  return privateResponse(result);
}
