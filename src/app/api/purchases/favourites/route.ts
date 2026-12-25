import { getSessionUserId } from "@/lib/auth/session";
import { newOrdersAllowed, unavailable } from "@/lib/security/programmes";
import { query,withTransaction } from "@/lib/db";
import { privateResponse } from "@/lib/purchases/protectedDelivery";
import { validateSubscriber } from "@/lib/purchases/connectivityValidation";
import { checkRateLimit } from "@/lib/rateLimit";

const services=["electricity","cable","airtime","data"];
const scope=`t.user_id=$1 AND t.status='delivered' AND t.recipient->>'businessAccountId' IS NULL`;
export async function GET(req:Request) {
  if(!newOrdersAllowed()) return unavailable();
  const user=await getSessionUserId();
  if(!user) return privateResponse({error:"Sign in again."},401);
  const kind=new URL(req.url).searchParams.get("kind")||"";
  if(!services.includes(kind)) return privateResponse({error:"Choose a service."},400);
  const result=await query(`SELECT f.id,t.recipient->>'network' AS network,t.recipient->>'phone' AS subscriber,
    t.recipient->>'meterType' AS meter FROM bill_favourites f JOIN transactions t ON f.source_id=t.id
    WHERE f.owner_id=$1 AND ${scope} AND t.type=$2 ORDER BY f.consent_at DESC`,[user,kind]);
  return privateResponse({items:result.rows});
}
export async function POST(req:Request) {
  if(!newOrdersAllowed()) return unavailable();
  const user=await getSessionUserId();
  if(!user) return privateResponse({error:"Sign in again."},401);
  const body=await req.json().catch(()=>null);
  if(typeof body?.id!=="string" || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(body.id) ||
    !(body.action==="remove" || (body.action==="save" && body.consent===true))) return privateResponse({error:"Confirm your choice."},400);
  try {await checkRateLimit("favourites:"+user,30,60000);}
  catch {return privateResponse({error:"Please wait before trying again."},429);}
  return withTransaction(async c=>{
    let id;
    if(body.action==="remove"){
      id=(await c.query("DELETE FROM bill_favourites WHERE owner_id=$1 AND id=$2 RETURNING id",[user,body.id])).rows[0]?.id;
    } else {
      const t=(await c.query(`SELECT type,recipient FROM transactions t WHERE ${scope} AND t.id=$2 FOR SHARE`,[user,body.id])).rows[0];
      const r=t?.recipient;
      if(!services.includes(t?.type)||typeof r?.network!=="string"||validateSubscriber(t.type,r.network,r.phone)||
        (t.type==="electricity" && !["prepaid","postpaid"].includes(r.meterType))) return privateResponse({error:"Receipt unavailable."},404);
      id=(await c.query(`INSERT INTO bill_favourites(owner_id,source_id) VALUES ($1,$2)
        ON CONFLICT(owner_id,source_id) DO UPDATE SET consent_at=now() RETURNING id`,[user,body.id])).rows[0].id;
    }
    if(!id) return privateResponse({error:"Favourite unavailable."},404);
    await c.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES ($1,$2,'bill_favourite',$3,'{}')",
      [user,"favourite_"+body.action,id]);
    return privateResponse({id});
  });
}
