import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { employeeDirectoryAccess, canManageTeam, assertCanManageTeam, ForbiddenRoleError } from "@/lib/business/requestTeam";
import { validEmployee, addEmployee, addEmployeesBulk, listEmployees } from "@/lib/business/employeeService";



export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const gate = await employeeDirectoryAccess(userId);
  if (!gate.ok && gate.code !== "no_business") return NextResponse.json({ error: gate.error, code: gate.code }, { status: gate.status });
  if (!gate.ok) return NextResponse.json({ employees: [] });
  const membership = gate.membership;

  const company=membership.businessAccountId;
  const canReadPay=async()=>{
    if(process.env.BUSINESS_BOOKS!=="true"||!["owner","finance"].includes(membership.role))return false;
    const {withTransaction}=await import("@/lib/db");
    const {access}=await import("@/lib/books/service");
    return withTransaction(async db=>{
      const rights=await access(db,{actor:userId,company});
      return rights.plan==="standard"&&["owner","finance"].includes(rights.role);
    }).catch(()=>false);
  };
  const [employees,payroll]=await Promise.all([listEmployees(company),canReadPay()]);
  return NextResponse.json({employees,payroll,canManage:canManageTeam(membership.role)},{headers:{"Cache-Control":"private, no-store"}});
}

export async function POST(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const gate = await employeeDirectoryAccess(userId);
  if (!gate.ok && gate.code !== "no_business") return NextResponse.json({ error: gate.error, code: gate.code }, { status: gate.status });
  if (!gate.ok) return NextResponse.json({ error: "no business account — apply first" }, { status: 404 });
  const membership = gate.membership;

  try {
    assertCanManageTeam(membership.role);
  } catch (err) {
    if (err instanceof ForbiddenRoleError) return NextResponse.json({ error: err.message }, { status: 403 });
    throw err;
  }

  const body = await req.json().catch(() => null);

  // Bulk: { rows: [...] }. Single: { fullName, department, phone, network }.
  if (Array.isArray(body?.rows)) {
    const rows = body.rows;
    if (rows.length === 0) return NextResponse.json({ error: "rows must be a non-empty array" }, { status: 400 });
    if(rows.length>500)return NextResponse.json({error:"Import at most 500 employees at once."},{status:400});
    const invalid = rows.filter((r:Parameters<typeof validEmployee>[0]) => !validEmployee(r));
    if (invalid.length > 0) {
      return NextResponse.json({ error: `${invalid.length} row(s) are missing a valid name, phone or network` }, { status: 400 });
    }
    if(new Set(rows.map((row:{phone:string})=>row.phone.trim())).size!==rows.length)
      return NextResponse.json({error:"Remove duplicate phone numbers before importing."},{status:400});
    const result = await addEmployeesBulk(membership.businessAccountId, rows, userId);
    return NextResponse.json(result);
  }

  if (!validEmployee(body)) {
    return NextResponse.json({ error: "fullName, phone and a valid network are required" }, { status: 400 });
  }
  const result = await addEmployee(membership.businessAccountId, body, userId);
  return NextResponse.json(result);
}
