import {randomUUID} from "node:crypto";
import {detectMimeType} from "@/lib/kyc/documentStorage";
import {encryptPii,decryptPii} from "@/lib/crypto/pii";
import {withTransaction} from "@/lib/db";
import {check,integer} from "./math";
import {editor,reviewer,cashier} from "./model";
import {choose,uuid,type Data} from "./inputs";
import {access,type Scope} from "./service";

// Never place private evidence or its fingerprint in the normal command history.
export async function evidence(scope:Scope,b:Data){
 const {company,actor}=scope,{id,action}=b;
 check(uuid(id));
 const kind=choose(b.kind,["expense","purchase","project","item","employee"]);
 return withTransaction(async db=>{
   const {role}=await access(db,scope,true);
   const one=async(q:string,...v:unknown[])=>(await db.query(q,[company,id,...v])).rows[0];
   const target=kind==="employee"?await one("SELECT status='active' AS writable FROM business_employees WHERE business_account_id=$1 AND id=$2 FOR SHARE"):
     kind==="project"?await one("SELECT closed_at IS NULL AS writable FROM business_books.projects WHERE company=$1 AND id=$2"):
     kind==="item"?await one("SELECT NOT archived AS writable FROM business_books.items WHERE company=$1 AND id=$2"):
     await one("SELECT author,state IN ('draft','pending') AND claim_reviewer IS NULL AS writable FROM business_books.documents WHERE company=$1 AND id=$2 AND kind=$3",kind);
   check(target&&(kind==="employee"?cashier(role):reviewer(role)||editor(role)&&(!target.author||target.author===actor)),"Evidence unavailable.",403);
   const file=action==="readEvidence"?b.file:randomUUID();check(uuid(file));
   const context=["books",company,kind,id,file].join(":");
   await db.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,$2,'business_books',$3,$4)",
     [actor,"book_"+action,id,{businessId:company,fileId:file,kind}]);
   if(action==="readEvidence"){
     const f=await one("SELECT content,mime,actor FROM business_books.evidence WHERE company=$1 AND entity=$2 AND id=$3 AND kind=$4",file,kind);
     check(f&&(reviewer(role)||kind==="item"||f.actor===actor),"Evidence unavailable.",404);
     return {content:decryptPii(f.content,context),mime:f.mime};
   }
   check(action==="addEvidence"&&editor(role)&&target.writable,"Evidence is locked for review.",403);
   const count=await one("SELECT count(*)::int AS n FROM business_books.evidence WHERE company=$1 AND entity=$2");
   check(count.n===integer(b.expected,30)&&count.n<30,"Refresh the attachment list.",409);
   check(typeof b.value==="string"&&b.value.length>0);
   const bytes=Buffer.from(b.value,"base64"),mime=detectMimeType(bytes);
   check(bytes.length<=2097152&&bytes.toString("base64")===b.value&&mime&&["application/pdf","image/png","image/jpeg"].includes(mime)
     &&(kind!=="item"||mime!=="application/pdf"),"Use a PNG, JPEG or eligible PDF of up to 2 MB.");
   await one(`INSERT INTO business_books.evidence(company,entity,id,actor,kind,bytes,mime,content) VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
     file,actor,kind,bytes.length,mime,encryptPii(b.value,context));
   return {id,file};
 });
}
