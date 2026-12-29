import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { employeeDirectoryAccess, assertCanManageTeam, ForbiddenRoleError } from "@/lib/business/requestTeam";
import { validEmployee, updateEmployee, StaleEmployee, deleteEmployee, NotFoundError, setEmployeeStatus } from "@/lib/business/employeeService";

export async function PATCH(req: NextRequest, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const gate = await employeeDirectoryAccess(userId);
  if (!gate.ok && gate.code !== "no_business") return NextResponse.json({ error: gate.error, code: gate.code }, { status: gate.status });
  if (!gate.ok) return NextResponse.json({ error: "no business account" }, { status: 404 });
  const membership = gate.membership;

  try {
    assertCanManageTeam(membership.role);
  } catch (err) {
    if (err instanceof ForbiddenRoleError) return NextResponse.json({ error: err.message }, { status: 403 });
    throw err;
  }

  const body = await req.json().catch(() => ({}));
  if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(params.id))return NextResponse.json({error:"Invalid employee."},{status:400});
  if(body?.profile!==undefined){
    if(!validEmployee(body.profile)||typeof body.revision!=="string"||body.status!==undefined)
      return NextResponse.json({error:"Enter a name, network and a phone number with 10 to 15 digits."},{status:400});
    try{
      await updateEmployee(params.id,membership.businessAccountId,body.profile,userId,body.revision);
      return NextResponse.json({ok:true});
    }catch(err){
      if((err as {code?:string}).code==="23505")return NextResponse.json({error:"Another employee already uses this number."},{status:409});
      return failure(err);
    }
  }
  const status = body?.status;
  if (status !== "active" && status !== "inactive") {
    return NextResponse.json({ error: "status must be active or inactive" }, { status: 400 });
  }

  try {
    await setEmployeeStatus(params.id, membership.businessAccountId, status, userId, body.revision);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err);
  }
}

export async function DELETE(_req: Request, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const gate = await employeeDirectoryAccess(userId);
  if (!gate.ok && gate.code !== "no_business") return NextResponse.json({ error: gate.error, code: gate.code }, { status: gate.status });
  if (!gate.ok) return NextResponse.json({ error: "no business account" }, { status: 404 });
  const membership = gate.membership;

  try {
    assertCanManageTeam(membership.role);
  } catch (err) {
    if (err instanceof ForbiddenRoleError) return NextResponse.json({ error: err.message }, { status: 403 });
    throw err;
  }

  try {
    await deleteEmployee(params.id, membership.businessAccountId, userId,_req.headers.get("x-employee-revision")??undefined);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err);
  }
}

function failure(err:unknown){
  if(err instanceof NotFoundError)return NextResponse.json({error:err.message},{status:404});
  if(err instanceof StaleEmployee)return NextResponse.json({error:"This employee changed. Reload the directory before trying again."},{status:409});
  if((err as {code?:string}).code==="23503")return NextResponse.json({error:"This employee has linked records. Deactivate them to preserve their history."},{status:409});
  throw err;
}
