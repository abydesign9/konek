import {query,withTransaction} from "@/lib/db";
import {CardError,enabled,holderValid,profile} from "./programme";
import {requireSimulation} from "@/lib/security/programmes";

export async function listIssueExceptions(){
 requireSimulation();
 return (await query(`SELECT e.instruction AS id,e.request_reason,e.cost_centre_name,b.legal_name,u.full_name,p.currency,p.monthly::text
   FROM card_issue_exceptions e JOIN card_instructions i ON i.id=e.instruction
   JOIN card_profiles p ON p.id=i.profile JOIN business_accounts b ON b.id=p.owner_id
   JOIN users u ON u.id=p.holder WHERE e.decision IS NULL ORDER BY i.created_at LIMIT 60`)).rows;
}

export async function decideIssueException(id:string,staff:string,approve:boolean,reason:string){
 requireSimulation();
 const note=reason.trim();
 if(note.length<8||note.length>300)throw new CardError("Enter a review reason of 8 to 300 characters.",400);
 await withTransaction(async db=>{
   const {rows:[ref]}=await db.query("SELECT profile FROM card_instructions WHERE id::text=$1",[id]);
   if(!ref)throw new CardError("Request unavailable.",404);
   const p=await profile(db,ref.profile);
   const {rows:[item]}=await db.query(`SELECT i.amount,i.fee,i.generation,i.state,e.decision,e.company,e.cost_centre,e.cost_centre_name,
     EXISTS(SELECT 1 FROM admin_users a JOIN users u ON lower(u.email)=lower(a.email)
       WHERE a.id=$2 AND u.id IN (e.requester,$3)) AS linked
     FROM card_issue_exceptions e JOIN card_instructions i ON i.id=e.instruction
     WHERE e.instruction=$1 FOR UPDATE OF e,i`,[id,staff,p.holder]);
   if(!item||item.decision||item.state!=="pending"||p.state!=="pending"||!p.company_id||item.generation!==p.generation)
     throw new CardError("The request has already changed.");
   if(item.linked)throw new CardError("An independent staff member must review this request.",403);
   if(approve&&(!p.product_active||!enabled(true,p.form,p.currency)||!await holderValid(db,p)))
     throw new CardError("The cardholder or programme is no longer eligible.",409);
   if(approve&&item.cost_centre){
     const centre=await db.query(`SELECT 1 FROM business_books.units WHERE company=$1 AND id=$2 AND kind='Cost centre'
       AND name=$3 AND NOT archived FOR SHARE`,[p.owner_id,item.cost_centre,item.cost_centre_name]);
     if(item.company!==p.owner_id||!centre.rowCount)throw new CardError("The selected cost centre changed. Decline this request and ask for a new one.",409);
   }
   await db.query("UPDATE card_issue_exceptions SET reviewer=$2,decision=$3,decision_reason=$4,decided_at=now() WHERE instruction=$1",
     [id,staff,approve?"approved":"rejected",note]);
   await db.query(`INSERT INTO card_lab_results(instruction,profile,currency,generation,action,amount,fee,outcome)
     VALUES($1,$2,$3,$4,'issue',$5,$6,$7)`,[id,p.id,p.currency,p.generation,item.amount,item.fee,approve?"confirmed":"rejected"]);
   await db.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,$2,'card',$3,$4)",
     [staff,approve?"card_exception_approved":"card_exception_rejected",p.id,{instruction:id}]);
 });
}
