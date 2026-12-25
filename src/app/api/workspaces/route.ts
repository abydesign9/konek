import {newOrdersAllowed} from "@/lib/security/programmes";
import {getSessionUserId} from "@/lib/auth/session";
import {acceptInvitation,listWorkspaces} from "@/lib/business/workspaces";

export async function GET() {
  const user=await getSessionUserId();
  if (!user) return Response.json({error:"Sign in again."},{status:401});
  return Response.json({user,registration:newOrdersAllowed(),choices:await listWorkspaces(user)},{headers:{"Cache-Control":"private, no-store"}});
}
export async function POST(req:Request) {
  const user=await getSessionUserId();
  if (!user) return Response.json({error:"Sign in again."},{status:401});
  const body=await req.json().catch(()=>null);
  const business=await acceptInvitation(user,body?.invitation,body?.role);
  if (!business) return Response.json({error:"Check your verification status or request a new invitation."},{status:409});
  return Response.json({business});
}
