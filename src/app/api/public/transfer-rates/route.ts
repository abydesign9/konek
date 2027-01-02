import { getConfigValue } from "@/lib/config/platformConfig";
import { configKey, displayRates } from "@/lib/money/displayRates";

export const dynamic = "force-dynamic";
export async function GET() {
  const headers = {"Cache-Control":"no-store"};
  try {
    const rates = displayRates(await getConfigValue<unknown>(configKey,null));
    return Response.json({rates},{headers});
  } catch {
    return Response.json({error:"Could not load rates."},{status:503,headers});
  }
}
