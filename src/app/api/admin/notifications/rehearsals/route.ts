import {createHash} from "node:crypto";
import {getAdminSession} from "@/lib/admin/session";
import {roleHasPermission} from "@/lib/admin/permissions";
import {query,withTransaction} from "@/lib/db";
import {newOrdersAllowed,unavailable} from "@/lib/security/programmes";

const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
async function operator(){
  const s=await getAdminSession();
  return s&&await roleHasPermission(s.role,"marketing.manage")?s:null;
}
type Reader=Parameters<Parameters<typeof withTransaction>[0]>[0];
async function audience(db?:Reader){
  // One row per active customer. Two delivered purchases define a returning customer.
  const sql=`SELECT u.id,(a.marketing_opt_in IS TRUE AND a.email_verified_at IS NOT NULL
    AND p.email_enabled IS DISTINCT FROM false) AS eligible FROM users u
    JOIN (SELECT user_id FROM transactions WHERE status='delivered' AND type IN
      ('airtime','data','electricity','cable','exam_pin','esim','gift_card','intl_topup','intl_data','betting')
      GROUP BY user_id HAVING count(*)>=2) t ON t.user_id=u.id
    LEFT JOIN personal_access a ON a.user_id=u.id
    LEFT JOIN notification_preferences p ON p.user_id=u.id
    WHERE u.status='active' AND nullif(trim(u.email),'') IS NOT NULL ORDER BY u.id`;
  const {rows}=db?await db.query(sql):await query(sql);
  const ids=rows.filter(r=>r.eligible).map(r=>r.id);
  return {total:rows.length,recipients:ids.length,excluded:rows.length-ids.length,
    key:createHash("sha256").update(JSON.stringify(ids)).digest("hex")};
}
export async function GET(){
  if(!newOrdersAllowed())return unavailable();
  if(!await operator())return reply({error:"Access denied."},403);
  const [counts,runs]=await Promise.all([audience(),query(`SELECT id,title,due,fee_minor,budget_minor,reviewed_count,state
    FROM admin_email_rehearsals ORDER BY (state='scheduled') DESC,created_at DESC LIMIT 100`)]);
  return reply({...counts,runs:runs.rows});
}
export async function POST(req:Request){
  if(!newOrdersAllowed())return unavailable();
  const staff=await operator();
  if(!staff)return reply({error:"Access denied."},403);
  const body=await req.json().catch(()=>null);
  if(!["schedule","cancel","simulate"].includes(body?.action))return reply({error:"Choose a test action."},400);
  return withTransaction(async db=>{
    let id=body.id;
    if(body.action==="schedule"){
      const {fee,budget,key}=body;
      const title=typeof body.title==="string"?body.title.trim():"";
      const due=typeof body.due==="string"?Date.parse(body.due):NaN;
      if(!title||title.length>120||!Number.isFinite(due)||due<=Date.now()||
        !Number.isSafeInteger(fee)||fee<1||fee>2147483647||!Number.isSafeInteger(budget)||budget<1)
        return reply({error:"Enter a title, future send time, price and budget."},400);
      const now=await audience(db);
      if(!now.recipients||key!==now.key)return reply({error:"Review the current audience first."},409);
      if(BigInt(fee)*BigInt(now.recipients)>BigInt(budget))return reply({error:"The audience exceeds your budget."},409);
      const run=await db.query(`INSERT INTO admin_email_rehearsals(title,due,author,fee_minor,budget_minor,reviewed_count,audience_key)
        VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING RETURNING id`,[title,new Date(due),staff.adminUserId,fee,budget,now.recipients,key]);
      if(!run.rowCount)return reply({error:"This test is already scheduled."},409);
      id=run.rows[0].id;
    }else{
      if(typeof id!=="string"||!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))return reply({error:"Invalid test."},400);
      const run=(await db.query("SELECT * FROM admin_email_rehearsals WHERE id=$1 AND state='scheduled' FOR UPDATE",[id])).rows[0];
      if(!run)return reply({error:"This test is no longer scheduled."},409);
      if(body.action==="simulate"){
        if(new Date(run.due).getTime()>Date.now())return reply({error:"Wait for the scheduled time."},409);
        const check=await audience(db);
        if(check.key!==run.audience_key||BigInt(check.recipients)*BigInt(run.fee_minor)>BigInt(run.budget_minor))
          return reply({error:"The audience changed. Cancel and review the new count."},409);
      }
      await db.query("UPDATE admin_email_rehearsals SET state=$2,decided_at=now() WHERE id=$1",[id,body.action==="cancel"?"cancelled":"simulated"]);
    }
    await db.query("INSERT INTO audit_log(actor,action,entity,entity_id) VALUES($1,$2,'email_rehearsal',$3)",[staff.adminUserId,"test_email_"+body.action,id]);
    return reply({id,simulatedOnly:true});
  });
}
