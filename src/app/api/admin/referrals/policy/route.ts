import {getAdminSession} from "@/lib/admin/session";
import {roleHasPermission} from "@/lib/admin/permissions";
import {query} from "@/lib/db";
import {sandbox} from "@/lib/books/finance";
import {boundedText} from "@/lib/budget";
async function handle(req:Request){
 const staff=await getAdminSession();
 if(!sandbox()||!staff||!await roleHasPermission(staff.role,"referrals.manage"))return Response.json({error:"Unavailable"},{status:403});
 if(req.method==="POST"){
   const b=JSON.parse(await boundedText(req,512));
   if(!Number.isSafeInteger(b.commission)||b.commission<0||b.commission>1e8||!Number.isSafeInteger(b.minimum)||b.minimum<1||b.minimum>1e8)return Response.json({error:"Check amounts"},{status:400});
   await query("INSERT INTO business_books.mock_policy(actor,commission,minimum) VALUES($1,$2,$3)",[staff.adminUserId,b.commission,b.minimum]);
 }
 return Response.json((await query("SELECT commission::float8,minimum::float8,version FROM business_books.mock_policy ORDER BY version DESC LIMIT 1")).rows[0]??null,{headers:{"Cache-Control":"private, no-store"}});
}
export const POST=handle,GET=handle;
