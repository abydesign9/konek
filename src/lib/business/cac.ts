import {decryptJson,encryptJson} from "@/lib/crypto/pii";
import {query,withTransaction} from "@/lib/db";
import {InvalidApplication} from "./application";

export type Preparation={name:string;brand:string;activity:string;kind:"BN"|"RC"|"other";number:string};
export type Draft=Preparation&{version:string};
export function preparation(input:unknown):Preparation {
  if(!input||typeof input!=="object")throw new InvalidApplication("Check your registration details.");
  const b=input as Record<string,unknown>;
  function field(key:string,max:number,required=false){
    const v=b[key];
    if(typeof v!=="string"||v.length>max||v.trim().length<(required?2:0)||/[\x00-\x1f]/.test(v))
      throw new InvalidApplication("Check your business name and activity.");
    return v.trim();
  }
  const kind=b.kind;
  if(kind!=="BN"&&kind!=="RC"&&kind!=="other")throw new InvalidApplication("Select a registration type.");
  const number=field("number",40).toUpperCase().replace(/\s+/g,"");
  if(number&&!/^[A-Z0-9][A-Z0-9/-]{2,39}$/.test(number))throw new InvalidApplication("Check the registration number on your certificate.");
  const brand=field("brand",80);
  if(brand.length===1)throw new InvalidApplication("Enter at least two characters for your brand.");
  return {name:field("name",160,true),activity:field("activity",300),kind,number,brand};
}
export async function readDraft(owner:string){
  const {rows:[r]}=await query(`SELECT d.envelope,d.version,coalesce(identity_tier(u)>=1 AND u.kyc_status='verified',false) eligible
    FROM users u LEFT JOIN raviion_personal.cac_drafts d ON d.owner_id=u.id
    WHERE u.id=$1 AND u.status='active'`,[owner]);
  if(!r)throw new InvalidApplication("Sign in again.");
  return {eligible:r.eligible,draft:r.envelope?{...decryptJson<Preparation>(r.envelope,"cac:"+owner),version:r.version}:null};
}
export async function changeDraft(owner:string,version:unknown,content:unknown){
  const draft=content===null?null:preparation(content);
  return withTransaction(async db=>{
    const active=await db.query("SELECT id FROM users WHERE id=$1 AND status='active' FOR UPDATE",[owner]);
    if(!active.rowCount||(await db.query("SELECT id FROM business_accounts WHERE owner_user_id=$1",[owner])).rowCount)
      throw new InvalidApplication("Open your existing workspace to continue.");
    const {rows:[previous]}=await db.query("SELECT version FROM raviion_personal.cac_drafts WHERE owner_id=$1",[owner]);
    if((previous?.version??null)!==version)throw new InvalidApplication("Your draft changed in another tab. Reload to see the latest version.");
    if(!draft){
      await db.query("DELETE FROM raviion_personal.cac_drafts WHERE owner_id=$1",[owner]);
      return null;
    }
    const {rows:[saved]}=await db.query(`INSERT INTO raviion_personal.cac_drafts(owner_id,envelope) VALUES ($1,$2)
      ON CONFLICT (owner_id) DO UPDATE SET envelope=excluded.envelope,version=excluded.version,updated_at=now()
      RETURNING version`,[owner,encryptJson(draft,"cac:"+owner)]);
    return {...draft,version:saved.version};
  });
}
