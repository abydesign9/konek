import {getAdminSession} from "@/lib/admin/session";
import {roleHasPermission} from "@/lib/admin/permissions";
import {breakdown,period,report} from "@/lib/admin/performance";
import {logAudit} from "@/lib/audit";
import {checkRateLimit,RateLimitExceededError} from "@/lib/rateLimit";

export async function POST(request:Request){
  const session=await getAdminSession();
  if(!session)return new Response("Sign in required",{status:401});
  if(!await roleHasPermission(session.role,"reconciliation.view"))return new Response("Access denied",{status:403});
  try{
    await checkRateLimit("performance-export:"+session.adminUserId,10,60000);
  }catch(error){
    if(error instanceof RateLimitExceededError)return new Response("Try again later",{status:429});
    throw error;
  }
  const data=await request.formData().catch(()=>null);
  const reason=String(data?.get("reason")??"").trim();
  const range=period(String(data?.get("range")));
  const view=data?.get("view");
  if(reason.length<5||reason.length>160||!(view==="sales"||view==="fees"||view==="daily")){
    return new Response("Check report type and reason",{status:400});
  }
  // Only server-selected product identifiers, dates and numeric aggregates enter the file.
  const items=breakdown(await report(range),view==="daily"?"day":"product",view==="sales"?"sales":"fees");
  const header=view==="sales"?"product,orders,delivered,failed,delivered_ngn":(view==="daily"?"day":"product")+",delivered,delivered_ngn,fees_ngn";
  const lines=items.map(x=>view==="sales"
    ?[x.name,x.orders,x.ok,x.failed,(x.sales/100).toFixed(2)]
    :[x.name,x.ok,(x.sales/100).toFixed(2),(x.fees/100).toFixed(2)]);
  await logAudit(session.adminUserId,"performance_export","dashboard",view,{reason,range,rows:items.length});
  return new Response([header,...lines.map(line=>line.join(","))].join("\r\n"),{headers:{
    "Content-Type":"text/csv; charset=utf-8","Content-Disposition":'attachment; filename="raviion-'+view+'-'+range+'.csv"',
    "Cache-Control":"private, no-store"
  }});
}
