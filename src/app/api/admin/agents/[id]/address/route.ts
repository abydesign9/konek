import {getAdminSession} from "@/lib/admin/session";
import {roleHasPermission} from "@/lib/admin/permissions";
import {withTransaction} from "@/lib/db";
import {newOrdersAllowed,unavailable} from "@/lib/security/programmes";

const conflict=(error:string)=>Response.json({error},{status:409});
export async function POST(req:Request,{params: paramsPromise}:{params: Promise<{id:string}>}){
  const params = await paramsPromise;
  if(!newOrdersAllowed())return unavailable();
  const staff=await getAdminSession();
  if(!staff||!await roleHasPermission(staff.role,"agents.manage"))return Response.json({error:"Access denied."},{status:403});
  const body=await req.json().catch(()=>null);
  const id=params.id;
  if(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)||!["request","attach"].includes(body?.action))
    return Response.json({error:"Check the application and action."},{status:400});
  return withTransaction(async db=>{
    const record=(await db.query(`SELECT a.user_id,u.identity_generation FROM agents a JOIN users u ON u.id=a.user_id
      WHERE a.id=$1 AND a.status='pending' AND u.status='active' AND lower(u.email) IS DISTINCT FROM lower($2)
      AND identity_state(u)='verified' FOR UPDATE OF a,u`,[id,staff.email])).rows[0];
    if(!record)return conflict("Select a pending application with verified identity, assigned to another person.");
    const previous=(await db.query("SELECT agent FROM agent_address_requests WHERE agent=$1 FOR UPDATE",[id])).rows[0];
    if(body.action==="request"){
      if(previous)return conflict("An address request is already on this application.");
      const msg=await db.query(`INSERT INTO notifications(user_id,channel,kind,title,body,sent_at)
        VALUES($1,'in_app','support','Confirm your address',$2,now()) RETURNING id`,
        [record.user_id,"Please complete proof of address for your agent application "+id+". Membership will remain pending during review."]);
      await db.query("INSERT INTO agent_address_requests(agent,requested_by,message_id) VALUES($1,$2,$3)",[id,staff.adminUserId,msg.rows[0].id]);
    }else{
      if(!previous)return conflict("Request proof first.");
      const linked=await db.query(`UPDATE agent_address_requests a SET verification=v.id,verified_at=v.verified_at,attached_by=$4
        FROM user_verifications v WHERE a.agent=$1 AND v.user_id=$2 AND v.method='proof_of_address'
        AND v.identity_generation=$3 AND v.status='verified' AND v.verified_at>=a.requested_at
        AND v.verified_at<=now() AND (v.expires_at IS NULL OR v.expires_at>now())
        AND a.verified_at IS DISTINCT FROM v.verified_at RETURNING a.agent`,[id,record.user_id,record.identity_generation,staff.adminUserId]);
      if(!linked.rowCount)return conflict("No new verified address proof is available for this applicant.");
    }
    await db.query("INSERT INTO audit_log(actor,action,entity,entity_id) VALUES($1,$2,'agent',$3)",
      [staff.adminUserId,"agent_address_"+body.action,id]);
    return Response.json({membership:"pending",address:body.action==="request"?"requested":"attached"});
  });
}
