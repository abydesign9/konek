import {roleHasPermission} from "@/lib/admin/permissions";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/session";
import { getRolePermissionMatrix, listPermissions, listPermissionTypes, listRoles } from "@/lib/admin/permissions";

export async function GET() {
  const session=await getAdminSession();
  if(!session)return NextResponse.json({error:"Sign in required."},{status:401});
  if(!await roleHasPermission(session.role,"roles.manage")){
    if(await roleHasPermission(session.role,"admin_users.manage"))return NextResponse.json({roles:await listRoles()});
    return NextResponse.json({error:"Access denied."},{status:403});
  }

  const [roles, permissionTypes, permissions, matrix] = await Promise.all([
    listRoles(),
    listPermissionTypes(),
    listPermissions(),
    getRolePermissionMatrix(),
  ]);
  return NextResponse.json({ roles, permissionTypes, permissions, matrix });
}
