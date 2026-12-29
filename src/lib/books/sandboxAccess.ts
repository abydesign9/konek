import type {Pool} from "pg";
import {check} from "./math";
import {uuid} from "./inputs";
import {syntheticBooks} from "./synthetic";
type DB=Pick<Pool,"query">;

export async function currentAccess(db:DB,company:string){
  return (await db.query(`SELECT s.version,s.expires_at,
    CASE WHEN s.expires_at>now() AND k.status='active' AND k.mode='sandbox'
    AND k.business_account_id=s.company AND k.created_by=b.owner_user_id
    THEN s.credential END AS credential
    FROM business_books.sandbox_access s JOIN business_accounts b ON b.id=s.company
    LEFT JOIN business_api_keys k ON k.id=s.credential
    WHERE s.company=$1 ORDER BY s.version DESC LIMIT 1`,[company])).rows[0]??{version:0,credential:null,expires_at:null};
}
export async function planView(db:DB,company:string,actor:string){
  const keys=(await db.query(`SELECT id,label FROM business_api_keys WHERE business_account_id=$1
    AND created_by=$2 AND status='active' AND mode='sandbox' ORDER BY created_at DESC LIMIT 50`,[company,actor])).rows;
  return {...await currentAccess(db,company),keys};
}
// Called only after access() locks the workspace config. Operation and audit
// records are committed by the enclosing Books command in this same transaction.
export async function changeAccess(db:DB,company:string,actor:string,version:unknown,credential:unknown){
  check(await syntheticBooks(db),"Sandbox access is unavailable.",403);
  const latest=await currentAccess(db,company);
  check(version===latest.version,"Plan changed. Refresh before continuing.",409);
  if(credential===null)check(latest.credential,"Access is already inactive.",409);
  else{
    check(uuid(credential)&&!latest.credential,"Cancel active access before changing keys.",409);
    check((await db.query(`SELECT 1 FROM business_api_keys WHERE id=$1 AND business_account_id=$2
      AND created_by=$3 AND mode='sandbox' AND status='active' FOR SHARE`,[credential,company,actor])).rowCount,
      "Choose a current sandbox key for this business.",403);
  }
  await db.query(`INSERT INTO business_books.sandbox_access(company,version,actor,credential,expires_at)
    VALUES($1,$2,$3,$4,CASE WHEN $4::uuid IS NOT NULL THEN now()+interval '30 days' END)`,
    [company,latest.version+1,actor,credential]);
}
