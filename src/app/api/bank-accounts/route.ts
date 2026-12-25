import { newOrdersAllowed, unavailable } from "@/lib/security/programmes";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { query, withTransaction } from "@/lib/db";
import { encryptPii,decryptPii } from "@/lib/crypto/pii";
import { getPayoutProvider } from "@/lib/payout/provider";
import { findBank } from "@/lib/payout/banks";


export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const { rows } = await query<{
    id: string;
    bank_code: string;
    bank_name: string;
    account_name: string;
    account_number_last4: string;
    verified: boolean;
  }>(
    `SELECT id, bank_code, bank_name, account_name, account_number_last4,
      EXISTS(SELECT 1 FROM ngn_owned_banks o WHERE o.id=b.id AND o.provider='mock_payout') AS verified
     FROM bank_accounts b WHERE user_id = $1 ORDER BY created_at DESC`,
    [userId]
  );
  // Never return the full account number — last4 only.
  return NextResponse.json({ accounts: rows, fixture:newOrdersAllowed() },{headers:{"Cache-Control":"private, no-store"}});
}

export async function POST(req: NextRequest) {
  if (!newOrdersAllowed()) return unavailable();
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const body=await req.json().catch(()=>null);
  const provider=getPayoutProvider();
  if (provider.id!=="mock_payout" || body?.fixture!==true || Object.keys(body).length!==1)
    return NextResponse.json({error:"Only your assigned test account can be linked."},{status:422});
  const bank=findBank("044")!;
  const linked=await withTransaction(async c=>{
    const user=(await c.query("SELECT identity_generation FROM users u WHERE id=$1 AND identity_tier(u)>=2 FOR UPDATE",[userId])).rows[0];
    if (!user) return null;
    await c.query("INSERT INTO ngn_lab_directory(user_id) VALUES($1) ON CONFLICT DO NOTHING",[userId]);
    const issuer=(await c.query("SELECT serial_no FROM ngn_lab_directory WHERE user_id=$1",[userId])).rows[0];
    const number=String(issuer.serial_no).padStart(10,"0");
    if (!await provider.resolveAccount(bank.code,number)) return null;
    const last4=number.slice(-4);
    const encrypted=encryptPii(number,"bank_account:"+userId);
    const existing=(await c.query(`SELECT b.id,b.account_number_encrypted FROM bank_accounts b
      WHERE b.user_id=$1 AND b.bank_code=$2 AND b.account_number_last4=$3 FOR UPDATE OF b`,[userId,bank.code,last4])).rows[0];
    if (existing) {
      if (decryptPii(existing.account_number_encrypted,"bank_account:"+userId)!==number) return null;
      const renewal=await c.query(`UPDATE ngn_bank_proofs p SET valid_until=now()+interval '24 hours',verified_at=now(),generation=$2
        FROM bank_accounts b WHERE b.id=$1 AND p.bank_id=b.id AND p.user_id=b.user_id AND p.revoked_at IS NULL
        AND p.provider=$3 AND p.encrypted=b.account_number_encrypted AND p.last4=b.account_number_last4
        AND p.account_name=b.account_name AND p.bank_name=b.bank_name AND p.bank_code=b.bank_code AND b.verified
        AND (p.valid_until<=now() OR p.generation<>$2) RETURNING p.bank_id`,[existing.id,user.identity_generation,provider.id]);
      if (renewal.rowCount) await c.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,'bank_account_reverified','bank_account',$2,$3)",
        [userId,existing.id,{last4,provider:provider.id}]);
      const owned=(await c.query(`SELECT id,bank_code,bank_name,account_name,account_number_last4,verified
        FROM ngn_owned_banks WHERE id=$1 AND provider=$2`,[existing.id,provider.id])).rows[0];
      return owned ?? null;
    }
    const row=(await c.query(`INSERT INTO bank_accounts(user_id,bank_code,bank_name,account_name,account_number_encrypted,account_number_last4,verified)
      VALUES($1,$2,$3,'Personal test account',$4,$5,true) RETURNING id,bank_code,bank_name,account_name,account_number_last4,verified`,
      [userId,bank.code,bank.name,encrypted,last4])).rows[0];
    await c.query(`INSERT INTO ngn_bank_proofs(bank_id,user_id,generation,provider,bank_code,bank_name,account_name,encrypted,last4,valid_until)
      SELECT id,user_id,$2,$3,bank_code,bank_name,account_name,account_number_encrypted,account_number_last4,now()+interval '24 hours'
      FROM bank_accounts WHERE id=$1`,[row.id,user.identity_generation,provider.id]);
    await c.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,'bank_account_added','bank_account',$2,$3)",
      [userId,row.id,{last4,provider:provider.id}]);
    return row;
  });
  return linked?NextResponse.json(linked):NextResponse.json({error:"Account ownership needs review."},{status:403});
}
