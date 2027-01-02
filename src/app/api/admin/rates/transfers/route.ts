import { getAdminSession } from "@/lib/admin/session";
import { assertPermission, ForbiddenError } from "@/lib/admin/permissions";
import { setConfigValue } from "@/lib/config/platformConfig";
import { configKey, displayRates } from "@/lib/money/displayRates";

export async function PATCH(req: Request) {
  const admin = await getAdminSession();
  if (!admin) return Response.json({error:"Please sign in again."},{status:401});
  try {
    await assertPermission(admin.role,"rates.edit");
  } catch (err) {
    if (err instanceof ForbiddenError) return Response.json({error:"Rates permission required."},{status:403});
    throw err;
  }
  const rates = displayRates(await req.json().catch(()=>null));
  if (!rates) return Response.json({error:"Check all three rates and fees."},{status:422});
  await setConfigValue(configKey,rates,admin.adminUserId);
  return Response.json({ok:true});
}
