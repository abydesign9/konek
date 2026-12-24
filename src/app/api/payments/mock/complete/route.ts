import { getSessionUserId } from "@/lib/auth/session";
import { newOrdersAllowed, unavailable } from "@/lib/security/programmes";
import { receiveWebhook } from "@/lib/webhooks/webhookFramework";
import { paystackHandler } from "@/lib/webhooks/registerHandlers";
import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { withTransaction } from "@/lib/db";
import { mockDisabledResponse } from "@/lib/security/mockGuard";

// Dev-only stand-in for Paystack's checkout completing and firing its
// webhook. Marks the mock "vendor side" as completed, then delivers a
// signed event directly to the shared webhook receiver so the
// production code path is exercised end to end.
export async function POST(req: NextRequest) {
  const blocked = mockDisabledResponse();
  if (blocked) return blocked;

  if (process.env.PAYSTACK_SECRET_KEY && process.env.PAYSTACK_SECRET_KEY !== "sk_test_...") {
    return NextResponse.json({ error: "mock endpoint disabled once a live Paystack key is set" }, { status: 403 });
  }

  if (!newOrdersAllowed()) return unavailable();
  const owner=await getSessionUserId();
  if (!owner) return NextResponse.json({error:"Sign in required"},{status:401});
  const body=await req.json().catch(()=>null);
  const reference=body?.reference;
  if (typeof reference!=="string" || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(reference)
    || !["approve","cancel"].includes(body.action)) return NextResponse.json({error:"Invalid checkout"},{status:400});
  const result=await withTransaction(async c=>{
    const row=(await c.query(`SELECT i.state,t.status,i.amount_minor FROM ngn_funding_intents i
      JOIN transactions t ON t.id=i.txn_id JOIN users u ON u.id=i.user_id
      WHERE t.id=$1 AND t.user_id=$2 AND t.user_id=i.user_id AND t.amount_minor=i.amount_minor
      AND t.type='fund_wallet' AND t.currency='NGN' AND t.vendor='paystack' AND t.vendor_ref=t.id::text
      AND t.recipient->>'businessAccountId' IS NULL AND identity_tier(u)>=1 FOR UPDATE OF t,i,u`,[reference,owner])).rows[0];
    if (!row) return 404;
    const cancel=body.action==="cancel";
    if (row.state==="cancelled") return cancel?200:409;
    if (row.state==="confirmed") return cancel?409:200;
    if (row.state!=="ready" || row.status!=="pending_vendor") return 409;
    await c.query("UPDATE ngn_funding_intents SET state=$2 WHERE txn_id=$1",[reference,cancel?"cancelled":"confirmed"]);
    if (cancel) {
      await c.query("UPDATE transactions SET status='failed',failure_reason='checkout_cancelled',updated_at=now() WHERE id=$1",[reference]);
      await c.query("INSERT INTO transaction_events(txn_id,from_status,to_status) VALUES($1,'pending_vendor','failed')",[reference]);
      return 200;
    }
    await c.query("UPDATE transactions SET vendor_response=$2,updated_at=now() WHERE id=$1",[reference,{mock_completed:true}]);
    return {amount:Number(row.amount_minor)};
  });
  if (typeof result==="number") return NextResponse.json(result===200?{ok:true}:{error:"Checkout unavailable"},{status:result});
  const rawBody=JSON.stringify({event:"charge.success",data:{reference,amount:result.amount,currency:"NGN"}});
  const secret=crypto.randomBytes(32).toString("hex");
  const signature=crypto.createHmac("sha512",secret).update(rawBody).digest("hex");
  await receiveWebhook({vendor:"paystack",rawBody,signature,secret,algo:"sha512",
    extract:()=>({eventType:"charge.success",reference}),handler:paystackHandler});
  return NextResponse.json({ok:true});
}
