import {getAdminSession} from "@/lib/admin/session";
import {ForbiddenError} from "@/lib/admin/permissions";
import {simulationAllowed,unavailable} from "@/lib/security/programmes";
import {supplierQueue} from "@/lib/purchases/recovery";
import {privateResponse} from "@/lib/purchases/protectedDelivery";

async function handle(req?:Request){
  if(!simulationAllowed()) return unavailable();
  const admin=await getAdminSession();
  if(!admin) return privateResponse({error:"Sign in again."},401);
  const body=req?await req.json().catch(()=>null):undefined;
  if(req && (!/^[a-f0-9-]{36}$/i.test(body?.id)||typeof body?.reason!=="string"))
    return privateResponse({error:"Choose an open case."},400);
  try{return privateResponse({items:await supplierQueue(admin.adminUserId,body)});}
  catch(e){return e instanceof ForbiddenError?privateResponse({error:"Access denied."},403):privateResponse({error:"Refresh the case list."},409);}
}
export function GET(){return handle();}
export function POST(req:Request){return handle(req);}
