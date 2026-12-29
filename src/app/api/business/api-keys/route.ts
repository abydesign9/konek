import {boundedText,BodyLimit,consume,refusal} from "@/lib/budget";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { requireVerifiedBusiness, assertCanManageTeam, ForbiddenRoleError } from "@/lib/business/requestTeam";
import { listApiKeys, createApiKey } from "@/lib/business/apiKeyService";

// Managing API keys is an admin-level action (same bar as inviting team
// members) — a leaked key is equivalent to a standing credential.
export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const gate = await requireVerifiedBusiness(userId);
  if (!gate.ok) return NextResponse.json({ error: gate.error, code: gate.code }, { status: gate.status });

  if(!["owner","admin"].includes(gate.membership.role))return NextResponse.json({error:"Access denied."},{status:403});
  const keys = await listApiKeys(gate.membership.businessAccountId);
  return NextResponse.json({ keys },{headers:{"Cache-Control":"private, no-store"}});
}

export async function POST(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const gate = await requireVerifiedBusiness(userId);
  if (!gate.ok) return NextResponse.json({ error: gate.error, code: gate.code }, { status: gate.status });

  try {
    assertCanManageTeam(gate.membership.role);
  } catch (err) {
    if (err instanceof ForbiddenRoleError) return NextResponse.json({ error: err.message }, { status: 403 });
    throw err;
  }

  try{
    await consume(["key-create",userId,5,60000],["workspace-key-create",gate.membership.businessAccountId,10,60000]);
    const body=JSON.parse(await boundedText(req,1024));
    if(typeof body?.label!=="string"||!body.label.trim()||body.label.length>80||
       (body.mode!==undefined&&body.mode!=="sandbox")||Object.keys(body).some(k=>!["mode","label"].includes(k)))
      return NextResponse.json({error:"Enter a label and select sandbox access."},{status:400});
    const result=await createApiKey(gate.membership.businessAccountId,userId,body.label,"sandbox");
    return NextResponse.json(result,{headers:{"Cache-Control":"private, no-store"}});
  }catch(e){
    if(e instanceof BodyLimit||e instanceof SyntaxError)return NextResponse.json({error:"Invalid request."},{status:e instanceof BodyLimit?413:400});
    return refusal(e);
  }
}
