import {withTransaction} from "@/lib/db";
import {simulationAllowed} from "@/lib/security/programmes";
import {access} from "./service";
import {accounts} from "./journal";
import {check,integer,currencies} from "./math";
import {choose,uuid,text,type Data} from "./inputs";
export const sandbox=()=>simulationAllowed()||(process.env.NEXT_PUBLIC_TEST_CHECKOUT==="true"&&process.env.KONEK_PROVIDER_DISABLED==="true"&&process.env.KONEK_PROGRAMME_REVOKED==="true"&&process.env.ENABLE_MOCKS==="false");
export async function finance(scope:{actor:string;company:string},b?:Data){
 const {actor,company}=scope;
 return withTransaction(async db=>{
  const {role,managementOnly}=await access(db,scope,!!b);
  check(["owner","finance","approver"].includes(role),"Finance access required.",403);
  const wallet=role==="owner"&&!managementOnly&&sandbox();
  if(b){
   check(uuid(b.id),"Missing reference.");
   if(b.kind==="journal"){
    check(role==="owner","Only the owner can post adjustments.",403);
    const debit=choose(b.debit,accounts),credit=choose(b.credit,accounts);
    check(debit!==credit,"Select different accounts.");
    const saved=await db.query(`INSERT INTO business_books.adjustments(company,id,actor,currency,debit,credit,amount,memo)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING RETURNING id`,
      [company,b.id,actor,choose(b.currency,currencies),debit,credit,integer(b.amount,1e11,1),text(b.memo,200,true)]);
    check(saved.rowCount,"Reference already posted. Refresh the ledger.",409);
   }else{
    check(wallet,"Only verified owners can use test funds.",403);
    const kind=choose(b.kind,["fund","withdraw","commission"]);
    const count=Number((await db.query("SELECT count(*) FROM business_books.mock_transfers WHERE company=$1",[company])).rows[0].count);
    check(b.revision===count,"Refresh the wallet before confirming.",409);
    const ids:string[]=[];
    const amount=integer(b.amount,1e8,1);
    let version=null;
    if(kind==="commission"){
     const policy=(await db.query("SELECT * FROM business_books.mock_policy ORDER BY version DESC LIMIT 1")).rows[0];
     check(policy&&policy.version===b.version&&Number(policy.commission)>0,"Check the latest commission terms.");
     const awards=await db.query(`SELECT r.id FROM referral_conversions r JOIN referral_codes c ON c.code=r.referral_code
       WHERE c.user_id=$1 AND r.referred_user_id<>$1 AND r.status='qualified' AND NOT EXISTS
       (SELECT 1 FROM business_books.mock_awards a WHERE a.conversion=r.id) ORDER BY r.id FOR UPDATE OF r`,[actor]);
     ids.push(...awards.rows.map(r=>r.id));version=policy.version;
     check(amount===ids.length*Number(policy.commission)&&amount>=Number(policy.minimum),"Check available commissions and payout minimum.");
    }
    const balance=Number((await db.query("SELECT coalesce(sum(CASE WHEN kind='withdraw' THEN -amount ELSE amount END),0) AS balance FROM business_books.mock_transfers WHERE company=$1",[company])).rows[0].balance);
    if(kind==="withdraw")check(amount<=balance,"Insufficient test funds.");
    const destination=kind==="withdraw"?choose(b.destination,["Test bank • 0123","Test bank • 4567"]):"Business test wallet";
    const result=await db.query(`INSERT INTO business_books.mock_transfers(company,id,actor,kind,amount,destination,version)
      VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING RETURNING id`,[company,b.id,actor,kind,amount,destination,version]);
    check(result.rowCount,"Reference already used.",409);
    if(ids.length)await db.query("INSERT INTO business_books.mock_awards SELECT unnest($1::uuid[]),$2,$3",[ids,company,b.id]);
   }
  }
  const adjustments=(await db.query("SELECT id,currency,debit,credit,amount::float8,memo,created_at FROM business_books.adjustments WHERE company=$1 ORDER BY created_at DESC",[company])).rows;
  if(!wallet)return {adjustments};
  const transfers=(await db.query("SELECT id,kind,amount::float8,destination,created_at FROM business_books.mock_transfers WHERE company=$1 ORDER BY created_at DESC",[company])).rows;
  const policy=(await db.query("SELECT version,commission::float8,minimum::float8 FROM business_books.mock_policy ORDER BY version DESC LIMIT 1")).rows[0];
  const eligible=Number((await db.query(`SELECT count(*) FROM referral_conversions r JOIN referral_codes c ON c.code=r.referral_code
    WHERE c.user_id=$1 AND r.referred_user_id<>$1 AND r.status='qualified' AND NOT EXISTS(SELECT 1 FROM business_books.mock_awards a WHERE a.conversion=r.id)`,[actor])).rows[0].count);
  return {adjustments,transfers,policy,eligible};
 });
}
