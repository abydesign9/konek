import {newOrdersAllowed} from "@/lib/security/programmes";
import type {Pool} from "pg";
import {reviewAllows} from "@/lib/business/productReview";
import {postJournal} from "@/lib/ledger/postJournal";
import {getOrCreateAccount} from "@/lib/ledger/accounts";
import type {JournalType} from "@/lib/ledger/types";
import {createHash} from "node:crypto";

export type Client=Pick<Pool,"query">;
export type Scope={actor:string;business?:string};
export type Body=Record<string,unknown>;
export class CardError extends Error {
 constructor(message:string,readonly status=409){super(message);}
}
export const choices=["travel","online","supplies","subscriptions"];
export function enabled(company:boolean,form:string,ccy:string){
 return newOrdersAllowed()&&["virtual","physical"].includes(form)&&["NGN","USD"].includes(ccy)
   &&process.env["KONEK_CARD_"+(company?"BUSINESS":"PERSONAL")+"_"+form.toUpperCase()+"_"+ccy+"_DISABLED"]!=="true";
}
export function minor(n:unknown,min=1){
 if(typeof n!=="number"||!Number.isSafeInteger(n)||n<min||n>1000000000) throw new CardError("Enter a valid amount within test limits",400);
 return n;
}
export function digest(b:Body){
 return createHash("sha256").update(JSON.stringify(Object.entries(b).filter(([k])=>k!=="pin").sort(([a],[b])=>a.localeCompare(b)))).digest("hex");
}
export type Fees={issue:number;maintenance:number;replacement:number;withdrawal:null;fundRate:number;minimum:number;floor:number;cap:number|null;foreignRate:number;foreignFixed:number;decline:number;authorization:number;dispute:number};
export function schedule(p:Body):Fees{
 const pct=(n:unknown)=>Math.round(Number(n)*1000);
 const fees={issue:Number(p.creation_fee_minor),maintenance:0,replacement:p.currency==="USD"?500:50000,withdrawal:null,
  fundRate:pct(p.funding_fee_pct),minimum:p.currency==="USD"?500:10000,floor:Number(p.funding_fee_min_minor),cap:p.funding_fee_max_minor==null?null:Number(p.funding_fee_max_minor),
  foreignRate:pct(p.intl_fee_pct),foreignFixed:Number(p.intl_fee_fixed_minor),decline:Number(p.decline_fee_minor),
  authorization:Number(p.authorization_fee_minor),dispute:Number(p.dispute_fee_minor)};
 if(Object.values(fees).some(n=>n!==null&&(!Number.isSafeInteger(n)||n<0||n>1000000000))||fees.fundRate>100000||fees.foreignRate>100000) throw new CardError("Pricing needs review");
 return fees;
}
export type Profile={product_active:boolean;wallet_linked:boolean;id:string;owner_id:string;holder:string;product:string;company_id:string|null;currency:string;form:string;fees:Fees;state:string;shipping:string|null;wallet:string;purse:string;per_purchase:string;monthly:string;categories:string[];blocked:boolean;lost:boolean;generation:number;expired:boolean};
export async function access(c:Client,s:Scope,restricted=true){
 const u=(await c.query("SELECT identity_tier(u) AS tier FROM users u WHERE id=$1 AND status='active' FOR SHARE",[s.actor])).rows[0];
 if(!u||(restricted&&u.tier<2)) throw new CardError("Current finance verification required",403);
 if(!s.business)return true;
 const b=(await c.query("SELECT owner_user_id FROM business_accounts WHERE id=$1 AND kyb_status='verified' FOR SHARE",[s.business])).rows[0];
 if(!b||restricted&&!await reviewAllows(s.business,"cards",c)) throw new CardError("Business card approval required",403);
 if(b.owner_user_id===s.actor)return true;
 if(!(await c.query("SELECT 1 FROM business_team_members WHERE business_account_id=$1 AND user_id=$2 AND status='active' FOR SHARE",[s.business,s.actor])).rowCount) throw new CardError("Workspace unavailable",403);
 return false;
}
export async function holderValid(c:Client,p:Pick<Profile,"holder"|"owner_id"|"company_id">){
 const user=await c.query("SELECT 1 FROM users u WHERE id=$1 AND identity_tier(u)>=2 FOR SHARE",[p.holder]);
 if(!user.rowCount)return false;
 if(!p.company_id)return p.holder===p.owner_id;
 if(!await reviewAllows(p.owner_id,"cards",c))return false;
 const owner=(await c.query(`SELECT b.owner_user_id FROM business_accounts b JOIN users u ON u.id=b.owner_user_id
   WHERE b.id=$1 AND identity_tier(u)>=2 FOR SHARE OF b,u`,[p.owner_id])).rows[0];
 return !!owner&&(owner.owner_user_id===p.holder||!!(await c.query("SELECT 1 FROM business_team_members WHERE business_account_id=$1 AND user_id=$2 AND status='active' FOR SHARE",[p.owner_id,p.holder])).rowCount);
}
export async function profile(c:Client,id:string){
 const p=(await c.query<Profile>("SELECT *,EXISTS(SELECT 1 FROM card_products WHERE id=card_profiles.product AND active) AS product_active,expires_at<=clock_timestamp() AS expired FROM card_profiles WHERE id::text=$1 FOR UPDATE",[id])).rows[0];
 if(!p)throw new CardError("Card unavailable",404);
 return p;
}
export async function balance(c:Client,id:string){
 const n=Number((await c.query("SELECT balance_minor FROM account_balances WHERE account_id=$1 FOR UPDATE",[id])).rows[0]?.balance_minor??0);
 if(!Number.isSafeInteger(n))throw new CardError("Balance needs review");
 return n;
}
export async function record(c:Client,p:Profile,ref:string,action:string,amount=0,journal?:string){
 await c.query("INSERT INTO card_records(profile,reference,action,amount,journal) VALUES($1,$2,$3,$4,$5)",[p.id,ref,action,amount,journal]);
 await c.query("INSERT INTO notifications(user_id,channel,kind,title,body) VALUES($1,'in_app','txn_receipt',$2,$3)",
  [p.holder,action.includes("fee")?"Card fee":"Card activity",action.replace(/_/g," ")+(amount?" · "+p.currency+" "+(amount/100).toFixed(2):"")]);
}
export async function move(c:Client,p:Profile,ref:string,action:string,n:number,from:string,to:string,kind:JournalType){
 if(!n)return;
 if(!Number.isSafeInteger(n)||n<0)throw new CardError("Invalid amount");
 const account=async(x:string)=>x==="wallet"?p.wallet:x==="purse"?(p.wallet_linked?p.wallet:p.purse):getOrCreateAccount("platform",null,p.currency,x,c);
 const a=await account(from),b=await account(to);
 if((from==="wallet"||from==="purse")&&await balance(c,a)<n)throw new CardError("Insufficient available balance",402);
 const {journalId}=await postJournal({journalType:kind,description:"Card "+action+" "+p.id,entries:[
 {accountId:a,amountMinor:-n,currency:p.currency},{accountId:b,amountMinor:n,currency:p.currency}]},c);
 await record(c,p,ref,action,n,journalId);
}
export async function status(c:Client,p:Profile,next:string){
 await c.query("UPDATE card_profiles SET state=$2 WHERE id=$1",[p.id,next]);
 await c.query(p.company_id?"UPDATE business_cards SET status=$2 WHERE id=$1":"UPDATE cards SET status=$2 WHERE id=$1",[p.id,next]);
}
