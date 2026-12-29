import {mayReadStatement,statementPeriod,walletStatement,statementCSV} from "@/lib/business/walletStatement";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { query } from "@/lib/db";
import { requireVerifiedBusiness } from "@/lib/business/requestTeam";

// M9 analytics: spend this month + all time, split by batch purpose and by
// service type (from delivered batch items). Every role can view.
export async function GET(request:Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const gate = await requireVerifiedBusiness(userId);
  if (!gate.ok && gate.code !== "no_business") return NextResponse.json({ error: gate.error, code: gate.code }, { status: gate.status });
  if (!gate.ok) return NextResponse.json({ error: "no business account" }, { status: 404 });
  const membership = gate.membership;
  const bizId = membership.businessAccountId;
  const params=new URL(request.url).searchParams;
  if(params.get("view")==="statement"){
    const headers={"Cache-Control":"private, no-store"};
    if(!mayReadStatement(membership.role))return NextResponse.json({error:"Finance access required."},{status:403,headers});
    const period=statementPeriod(params);
    if(!period)return NextResponse.json({error:"Choose a currency and up to 93 days."},{status:400,headers});
    const result=await walletStatement(bizId,period);
    if(!result)return NextResponse.json({error:"Over 1,000 entries. Choose a shorter period."},{status:422,headers});
    if(params.get("format")==="csv")return new NextResponse(statementCSV(result),{headers:{...headers,
      "Content-Type":"text/csv; charset=utf-8","Content-Disposition":'attachment; filename="wallet-statement.csv"'}});
    return NextResponse.json(result,{headers});
  }
  if(new URL(request.url).searchParams.get("view")==="overview"){
    // Same verified membership, one snapshot. Never send the employee directory,
    // recipient lists or an unbounded batch history to the dashboard.
    const {rows:[result]}=await query(`
      WITH runs AS (SELECT id,purpose,total_items,total_amount_minor,status,created_at
        FROM bulk_batches WHERE business_account_id=$1)
      SELECT (SELECT count(*)::int FROM business_employees WHERE business_account_id=$1) AS "employeeCount",
        (SELECT count(*)::int FROM recurring_distributions WHERE business_account_id=$1 AND active) AS "recurringCount",
        ARRAY(SELECT row_to_json(r) FROM (SELECT * FROM runs ORDER BY created_at DESC,id LIMIT 5) r) AS batches,
        ARRAY(SELECT row_to_json(s) FROM (
          SELECT count(*) FILTER(WHERE i.status='delivered') AS delivered,
            count(*) FILTER(WHERE i.status='failed') AS failed,
            coalesce(sum((i.recipient->>'amountMinor')::bigint) FILTER
              (WHERE i.status='delivered' AND b.created_at>=date_trunc('month',now())),0) AS month
          FROM bulk_batch_items i JOIN runs b ON b.id=i.batch_id
        ) s) AS outcomes`,[bizId]);
    const {employeeCount,recurringCount,batches,outcomes}=result;
    return NextResponse.json({employeeCount,recurringCount,batches,byService:outcomes,monthMinor:Number(outcomes[0].month)},
      {headers:{"Cache-Control":"private, no-store"}});
  }

  const { rows: totals } = await query<{ month_minor: string | null; all_minor: string | null; batches: string }>(
    `SELECT
       SUM(total_amount_minor) FILTER (WHERE created_at >= date_trunc('month', now())) AS month_minor,
       SUM(total_amount_minor) AS all_minor,
       COUNT(*) AS batches
     FROM bulk_batches WHERE business_account_id = $1`,
    [bizId]
  );

  const { rows: byPurpose } = await query<{ purpose: string; amount_minor: string; items: string }>(
    `SELECT purpose, SUM(total_amount_minor) AS amount_minor, SUM(total_items) AS items
     FROM bulk_batches WHERE business_account_id = $1
     GROUP BY purpose ORDER BY SUM(total_amount_minor) DESC`,
    [bizId]
  );

  const { rows: byService } = await query<{ service_type: string; delivered: string; failed: string; amount_minor: string }>(
    `SELECT i.recipient->>'serviceType' AS service_type,
            COUNT(*) FILTER (WHERE i.status = 'delivered') AS delivered,
            COUNT(*) FILTER (WHERE i.status = 'failed') AS failed,
            COALESCE(SUM((i.recipient->>'amountMinor')::bigint) FILTER (WHERE i.status = 'delivered'), 0) AS amount_minor
     FROM bulk_batch_items i
     JOIN bulk_batches b ON b.id = i.batch_id
     WHERE b.business_account_id = $1
     GROUP BY 1 ORDER BY 4 DESC`,
    [bizId]
  );

  return NextResponse.json({
    monthMinor: Number(totals[0]?.month_minor ?? 0),
    allTimeMinor: Number(totals[0]?.all_minor ?? 0),
    batchCount: Number(totals[0]?.batches ?? 0),
    canReadStatement: mayReadStatement(membership.role),
    byPurpose,
    byService,
  },{headers:{"Cache-Control":"private, no-store"}});
}
