import { getFxRateConfig,quoteMinor } from "@/lib/fx";
import { visiblePlans } from "@/lib/security/capabilities";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { query } from "@/lib/db";

// Customer marketplace: ONE listing per product. No supplier is ever exposed —
// the customer sees a country, size, validity and a price, nothing else.
export async function GET(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const visible=await visiblePlans(userId);
  if (!visible.size) return NextResponse.json({available:false,products:[]},{headers:{"Cache-Control":"private, no-store"}});
  const country = req.nextUrl.searchParams.get("country");
  const type = req.nextUrl.searchParams.get("type"); // country | region | global

  const params: unknown[] = [[...visible]];
  const where = ["id=ANY($1::uuid[])","active = true", "display_price_minor IS NOT NULL", "category = 'esim'"];
  const plan=req.nextUrl.searchParams.get("plan");
  if (plan!==null) {
    if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(plan)) {
      return NextResponse.json({error:"Invalid plan"},{status:400});
    }
    params.push(plan);
    where.push(`id=$${params.length}::uuid`);
  }
  if (country) {
    params.push(country.toUpperCase());
    where.push(`country = $${params.length}`);
  }
  if (type === "country") where.push("country IS NOT NULL");
  if (type === "region") where.push("country IS NULL AND region IS NOT NULL AND region <> 'MULTI'");
  if (type === "global") where.push("country IS NULL");

  const { rows } = await query(
    `SELECT id, display_name, country, region, operator, data_amount, validity, network_type,
            currency, display_price_minor, promo_price_minor
       FROM catalog_products
      WHERE ${where.join(" AND ")}
      ORDER BY country NULLS LAST, data_amount, validity
      LIMIT 500`,
    params
  );

  const rate=rows.some(row=>row.currency==="USD")?(await getFxRateConfig()).ngnPerUsd:1;
  return NextResponse.json({
    available:true,
    products: rows.map((r) => ({
      id: r.id,
      name: r.display_name,
      country: r.country,
      region: r.region,
      operator: r.operator,
      dataAmount: Number(r.data_amount),
      validity: r.validity,
      networkType: r.network_type,
      currency: r.currency,
      priceMinor: Number(r.display_price_minor),
      walletMinor:r.currency==="USD"?quoteMinor(Number(r.display_price_minor),rate):Number(r.display_price_minor),
      onPromo: r.promo_price_minor != null,
    })),
  },{headers:{"Cache-Control":"private, no-store"}});
}
