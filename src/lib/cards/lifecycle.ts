import {agentAdjustedFeeMinor} from "@/lib/agents/agentProgram";
import {randomUUID,randomInt} from "node:crypto";
import {query,withTransaction} from "@/lib/db";
import {verifyPin} from "@/lib/auth/pin";
import {requireSimulation,simulationAllowed} from "@/lib/security/programmes";
import {getOrCreateAccount} from "@/lib/ledger/accounts";
import {access,balance,CardError,choices,digest,enabled,holderValid,minor,move,profile,record,schedule,status,type Body,type Client,type Profile,type Scope} from "./programme";

const open="state IN ('pending','unknown')";
function limits(b:Body){
 const single=minor(b.single),monthly=minor(b.monthly);
 if(monthly<single||!Array.isArray(b.categories)||!b.categories.length||!b.categories.every(x=>choices.includes(x)))throw new CardError("Check limits and allowed categories",400);
 return [single,monthly,b.categories];
}
async function pending(c:Client,p:Profile){
 return !!(await c.query(`SELECT 1 FROM card_instructions WHERE profile=$1 AND ${open}`,[p.id])).rowCount;
}
async function unsettled(c:Client,p:Profile,action:string){
 const keepBusinessDisputes=action==="replace"&&!!p.company_id;
 return !!(await c.query(`SELECT 1 FROM card_purchases
   WHERE profile=$1 AND (amount>captured+released OR refund_due>0 OR (disputed AND NOT $2))`,[p.id,keepBusinessDisputes])).rowCount;
}
async function order(c:Client,p:Profile,action:string,n=0,fee=0,requiresReview=false){
 const id=randomUUID();
 await c.query("INSERT INTO card_instructions(id,profile,action,amount,fee,generation) VALUES($1,$2,$3,$4,$5,$6)",[id,p.id,action,n,fee,p.generation]);
 await move(c,p,id,action+"_reserved",n+fee,"wallet","reserve","reservation");
 await record(c,p,id,action+"_requested");
 if(!requiresReview&&enabled(!!p.company_id,p.form,p.currency))await c.query(`INSERT INTO card_lab_results(instruction,profile,currency,generation,action,amount,fee,outcome)
   VALUES($1,$2,$3,$4,$5,$6,$7,'confirmed')`,[id,p.id,p.currency,p.generation,action,n,fee]);
 return {cardId:p.id,instruction:id,state:"pending"};
}
async function issue(c:Client,s:Scope,b:Body){
 const owner=s.business??s.actor,holder=s.business?String(b.holder):s.actor;
 if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(holder))throw new CardError("Choose a verified holder",400);
 if(s.business&&b.label&&(!/^[a-zA-Z ._-]{1,60}$/.test(String(b.label))))throw new CardError("Use a short label without numbers",400);
 const product=(await c.query("SELECT * FROM card_products WHERE id::text=$1 AND active FOR SHARE",[b.product])).rows[0];
 if(!product||!enabled(!!s.business,product.form_factor,product.currency))throw new CardError("Card programme unavailable",503);
 const fees=schedule(product);
 if(!s.business)fees.issue=await agentAdjustedFeeMinor(s.actor,fees.issue);
 if(digest({fees,product:product.id,currency:product.currency,form:product.form_factor,linked:product.wallet_linked})!==b.price)throw new CardError("Pricing changed. Review fees again.");
 if(!await holderValid(c,{owner_id:owner,holder,company_id:s.business??null}))throw new CardError("Select a currently verified cardholder",403);
 const physical=product.form_factor==="physical";
 if(physical&&b.address!=="lab-address-1")throw new CardError("Confirm the test delivery address");
 const [single,monthly,categories]=limits(b);
 const wallet=await getOrCreateAccount(s.business?"business":"user",owner,product.currency,"wallet",c);
 await c.query("SELECT id FROM ledger_accounts WHERE id=$1 FOR UPDATE",[wallet]);
 if((await c.query("SELECT 1 FROM card_profiles WHERE wallet=$1 AND holder=$2 AND ($4 OR product=$3) AND state='pending'",[wallet,holder,product.id,!!s.business])).rowCount)throw new CardError("Check the existing card order");
 const additional=!!s.business&&!!(await c.query(`SELECT 1 FROM card_profiles
  WHERE owner_id=$1 AND company_id IS NOT NULL AND holder=$2 AND state NOT IN ('terminated','rejected','expired') AND expires_at>now() LIMIT 1`,[owner,holder])).rowCount;
 const reason=typeof b.exceptionReason==="string"?b.exceptionReason.trim():"";
 let centre:{id:string;name:string}|undefined;
 if(additional){
   if(reason.length<8||reason.length>300)throw new CardError("Give a reason for an additional card for this holder.",400);
   const result=await c.query<{id:string;name:string}>(`SELECT id,name FROM business_books.units WHERE company=$1
     AND id::text=$2 AND kind='Cost centre' AND NOT archived FOR SHARE`,[owner,b.costCentre??""]);
   centre=result.rows[0];
   if(!centre)throw new CardError("Choose an active cost centre for the additional card.",400);
 }
 const id=randomUUID(),ending=String(randomInt(10000)).padStart(4,"0");
 const purse=await getOrCreateAccount(s.business?"business":"user",owner,product.currency,"card_"+id,c);
 const fields=[id,owner,"lab_"+id,product.form_factor,product.brand,ending,product.currency];
 if(s.business)await c.query(`INSERT INTO business_cards(id,business_account_id,provider,provider_card_id,card_type,brand,last4,currency,status,created_by,label)
   VALUES($1,$2,'konek_card_lab',$3,$4,$5,$6,$7,'pending',$8,$9)`,[...fields,s.actor,String(b.label||"Expense card").slice(0,60)]);
 else await c.query(`INSERT INTO cards(id,user_id,provider,provider_card_id,card_type,brand,last4,currency,status,product_id)
   VALUES($1,$2,'konek_card_lab',$3,$4,$5,$6,$7,'pending',$8)`,[...fields,product.id]);
 await c.query(`INSERT INTO card_profiles(id,personal_id,company_id,owner_id,holder,product,currency,form,fees,wallet,purse,per_purchase,monthly,categories,destination,wallet_linked)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,[id,s.business?null:id,s.business?id:null,owner,holder,product.id,product.currency,product.form_factor,fees,wallet,purse,single,monthly,categories,physical?b.address:null,product.wallet_linked]);
 const result=await order(c,await profile(c,id),"issue",0,fees.issue,additional);
 if(centre){
   await c.query(`INSERT INTO card_issue_exceptions(instruction,requester,request_reason,company,cost_centre,cost_centre_name)
     VALUES($1,$2,$3,$4,$5,$6)`,[result.instruction,s.actor,reason,owner,centre.id,centre.name]);
   return {...result,message:"Additional card held for independent review."};
 }
 return result;
}
async function change(c:Client,s:Scope,b:Body){
 const action=String(b.action);
 const emergency=["freeze","lost","dispute"].includes(action);
 const manager=await access(c,s,!emergency);
 if(action==="issue"){
  if(!manager)throw new CardError("Owner approval required",403);
  return issue(c,s,b);
 }
 const p=await profile(c,String(b.id));
 if(p.owner_id!==(s.business??s.actor)||!!s.business!==!!p.company_id||(!manager&&p.holder!==s.actor))throw new CardError("Card unavailable",404);
 const holder=p.holder===s.actor;
 if(action==="dispute"){
  if(!["unrecognized","duplicate","not_received"].includes(String(b.reason)))throw new CardError("Choose a dispute reason");
  const r=await c.query("UPDATE card_purchases SET disputed=true WHERE id::text=$1 AND profile=$2 AND NOT disputed AND captured>refunded AND NOT EXISTS(SELECT 1 FROM card_claims WHERE purchase=card_purchases.id) RETURNING id",[b.purchase,p.id]);
  if(!r.rowCount)throw new CardError("No eligible purchase");
  await c.query("INSERT INTO card_claims(purchase,actor,reason) VALUES($1,$2,$3)",[b.purchase,s.actor,b.reason]);
  await record(c,p,String(b.purchase),"dispute_open");
  return {state:"open"};
 }
 if(["terminated","rejected"].includes(p.state))throw new CardError("Card is closed");
 if(emergency){
  await c.query("UPDATE card_profiles SET blocked=true,lost=lost OR $2 WHERE id=$1",[p.id,action==="lost"]);
  const prior=(await c.query(`SELECT id FROM card_instructions WHERE profile=$1 AND action=$2 AND ${open}`,[p.id,action])).rows[0];
  return prior?{instruction:prior.id,state:"pending"}:order(c,p,action);
 }
 if((action!=="close"&&!p.product_active)||!enabled(!!p.company_id,p.form,p.currency))throw new CardError("Issuer unavailable. Freeze, report loss or dispute a purchase.",503);
 if(action!=="close"&&!await holderValid(c,p))throw new CardError("Cardholder review required",403);
 if(action==="review"){
  if(!holder||p.expired||p.blocked||p.state!=="active"||await pending(c,p))throw new CardError("Details unavailable");
  return {state:"masked",message:"PIN verified. Full details require an approved issuer component."};
 }
 if(await pending(c,p))throw new CardError("Check the pending instruction before retrying");
 if(action==="activate"){
  if(!holder||p.form!=="physical"||p.state!=="delivered"||p.blocked||p.expired)throw new CardError("Delivery confirmation required");
  return order(c,p,action);
 }
 if(!manager)throw new CardError("Owner approval required",403);
 if(action==="close"||action==="replace"){
  if(await unsettled(c,p,action))throw new CardError(action==="replace"&&p.company_id
   ?"Resolve pending purchase authorisations and refunds first":"Resolve pending purchases, refunds and disputes first");
  if(action==="replace"&&p.form==="physical"&&b.address!=="lab-address-1")throw new CardError("Reconfirm delivery address");
  await c.query("UPDATE card_profiles SET blocked=true WHERE id=$1",[p.id]);
  return order(c,p,action,0,action==="replace"?p.fees.replacement:0);
 }
 if(p.expired||p.lost)throw new CardError("Replace or close this card");
 if(action==="unfreeze"&&(p.state==="frozen"||p.state==="delivered"&&p.blocked))return order(c,p,action);
 if(action==="controls"){
  await c.query("UPDATE card_profiles SET per_purchase=$2,monthly=$3,categories=$4 WHERE id=$1",[p.id,...limits(b)]);
  await record(c,p,randomUUID(),"controls_updated");return {state:"updated"};
 }
 if(p.blocked||p.state!=="active")throw new CardError("Card is not active");
 if(action==="load"&&!p.wallet_linked){
  const n=minor(b.amount,p.fees.minimum),f=p.fees;
  const fee=Math.min(f.cap??Number.MAX_SAFE_INTEGER,Math.max(f.floor,Math.ceil(n*f.fundRate/100000)));
  if(b.total!==n+fee)throw new CardError("Review the total debit");
  return order(c,p,action,n,fee);
 }
 throw new CardError("Unsupported action",400);
}
export async function command(s:Scope,b:Body,key:string){
 requireSimulation();
 if(!/^[a-zA-Z0-9_-]{8,120}$/.test(key))throw new CardError("Request key required",400);
 if(!["freeze","lost","dispute"].includes(String(b.action))){
  if(typeof b.pin!=="string")throw new CardError("Enter a fresh transaction PIN",400);
  await verifyPin(s.actor,b.pin);
 }
 const scope=s.actor+":"+(s.business??"personal"),hash=digest(b);
 return withTransaction(async c=>{
  await access(c,s,false);
  await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",[scope+":"+key]);
  const prior=(await c.query("SELECT digest,result FROM card_commands WHERE scope=$1 AND key=$2",[scope,key])).rows[0];
  if(prior){if(prior.digest!==hash)throw new CardError("Instruction changed");return prior.result;}
  const result=await change(c,s,b);
  await c.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,$2,'card',$3,$4)",[s.actor,"card_"+b.action,"cardId" in result?result.cardId:b.id,{workspace:s.business??"personal",state:result.state}]);
  if(b.action!=="review")await c.query("INSERT INTO card_commands VALUES($1,$2,$3,$4,now())",[scope,key,hash,result]);
  return result;
 });
}

export async function reconcileCard(id:string){
 requireSimulation();
 await withTransaction(async c=>{
  const ref=(await c.query("SELECT profile FROM card_instructions WHERE id=$1",[id])).rows[0];
  if(!ref)return;
  const p=await profile(c,ref.profile);
  const op=(await c.query(`SELECT i.*,r.outcome FROM card_instructions i LEFT JOIN card_lab_results r ON r.instruction=i.id AND
    (r.profile,r.generation,r.action,r.amount,r.fee,r.currency)=(i.profile,i.generation,i.action,i.amount,i.fee,$2)
    WHERE i.id=$1 AND i.state IN ('pending','unknown') FOR UPDATE OF i`,[id,p.currency])).rows[0];
  if(!op)return;
  if((await c.query("SELECT 1 FROM card_issue_exceptions WHERE instruction=$1 AND decision IS NULL",[id])).rowCount)return;
  if(op.action==="replace"&&(await c.query("SELECT 1 FROM card_instructions WHERE profile=$1 AND action IN ('freeze','lost') AND created_at>(SELECT created_at FROM card_instructions WHERE id=$2)",[p.id,id])).rowCount)op.outcome="unknown";
  const reject=op.outcome==="rejected",a=op.action,n=Number(op.amount),fee=Number(op.fee);
  if(!reject&&["activate","unfreeze","issue","replace"].includes(a)&&!await holderValid(c,p)){
   await c.query("UPDATE card_profiles SET blocked=true WHERE id=$1",[p.id]);
   op.outcome="unknown";
  }
  if(!op.outcome||op.outcome==="unknown"||op.generation!==p.generation||
    (!reject&&["close","replace"].includes(a)&&await unsettled(c,p,a))){
   await c.query("UPDATE card_instructions SET state='unknown',checked_at=now() WHERE id=$1",[id]);
   await c.query("INSERT INTO financial_reviews(provider,reference,reason) VALUES('konek_card_lab',$1,'card_outcome_unknown') ON CONFLICT DO NOTHING",[id]);
   return;
  }
  if(reject){
   await move(c,p,id,a+"_released",n+fee,"reserve","wallet","release");
   if(a==="issue")await status(c,p,"rejected");
   if(["freeze","lost"].includes(a)){
    await c.query("INSERT INTO financial_reviews(provider,reference,reason) VALUES('konek_card_lab',$1,'issuer_block_rejected') ON CONFLICT DO NOTHING",[id]);
    await record(c,p,id,"contact_support_local_block_retained");
   }
   if(a==="delivery")await c.query("UPDATE card_profiles SET shipping='failed' WHERE id=$1",[p.id]);
   if(["close","replace"].includes(a))await status(c,p,"frozen");
  }else{
   await move(c,p,id,a+"_fee",fee,"reserve","fee_clearing","settlement");
   if(a==="load")await move(c,p,id,"loaded",n,"reserve","purse","settlement");
   if(a==="issue"||a==="replace"){
    const physical=p.form==="physical";
    if(a==="replace"){
     const suffix=String(randomInt(10000)).padStart(4,"0");
     await c.query(p.company_id?"UPDATE business_cards SET last4=$2,provider_card_id=$3 WHERE id=$1":"UPDATE cards SET last4=$2,provider_card_id=$3 WHERE id=$1",[p.id,suffix,"lab_"+id]);
     await c.query("UPDATE card_profiles SET generation=generation+1,lost=false,blocked=false,expires_at=now()+interval '3 years' WHERE id=$1",[p.id]);
    }
    if(physical)await c.query("UPDATE card_profiles SET shipping='dispatched' WHERE id=$1",[p.id]);
    await status(c,p,physical?"shipping":p.blocked&&a==="issue"?"frozen":"active");
    if(physical)await order(c,await profile(c,p.id),"delivery");
   }
   if(a==="delivery"){
    await c.query("UPDATE card_profiles SET shipping='delivered' WHERE id=$1",[p.id]);
    await status(c,p,"delivered");
   }
   if(a==="activate"||a==="unfreeze"){
    const stop=await c.query(`SELECT 1 FROM card_instructions WHERE profile=$1 AND action IN ('freeze','lost') AND created_at>(SELECT created_at FROM card_instructions WHERE id=$2)`,[p.id,op.id]);
    if(!p.lost&&!stop.rowCount){await c.query("UPDATE card_profiles SET blocked=false WHERE id=$1",[p.id]);await status(c,p,a==="unfreeze"&&p.state==="delivered"?"delivered":"active");}
   }
   if(["freeze","lost"].includes(a)&&p.state==="active")await status(c,p,"frozen");
   if(a==="close"){
    await move(c,p,id,"balance_returned",await balance(c,p.purse),"purse","wallet","transfer");
    await status(c,p,"terminated");
   }
  }
  await record(c,p,id,a+"_"+op.outcome);
  await c.query("UPDATE card_instructions SET state=$2,checked_at=now() WHERE id=$1",[id,op.outcome]);
 });
}
export async function recoverCards(){
 if(!simulationAllowed())return;
 const {rows}=await query(`SELECT id FROM card_instructions WHERE ${open} ORDER BY checked_at NULLS FIRST,created_at LIMIT 50`);
 for(const row of rows)await reconcileCard(row.id);
 await query("UPDATE card_profiles SET state='expired',blocked=true WHERE expires_at<=now() AND state IN ('active','frozen')");
}
