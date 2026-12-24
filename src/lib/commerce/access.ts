import {checkScope} from "./policy";
import {createHash} from "node:crypto";
import type {Pool} from "pg";
import {requireSimulation,newOrdersAllowed} from "@/lib/security/programmes";
import {reviewAllows} from "@/lib/business/productReview";
import {getOrCreateAccount} from "@/lib/ledger/accounts";
import {postJournal} from "@/lib/ledger/postJournal";
import {ensure} from "./rules";
export type Client=Pick<Pool,"query">;
export type Scope={actor:string;company:string};
export const digest=(s:string)=>createHash("sha256").update(s).digest("hex");
export async function access(c:Client,{actor,company}:Scope){
 requireSimulation();
 const b=(await c.query(`SELECT b.owner_user_id,b.legal_name FROM business_accounts b JOIN users u ON u.id=b.owner_user_id
 JOIN users a ON a.id=$2 WHERE b.id=$1 AND b.kyb_status='verified' AND u.status='active' AND a.status='active'
 AND identity_tier(u)>=2 AND identity_tier(a)>=2 FOR SHARE OF b,u,a`,[company,actor])).rows[0];
 ensure(b);
 const role=b.owner_user_id===actor?"owner":(await c.query("SELECT role FROM business_team_members WHERE business_account_id=$1 AND user_id=$2 AND status='active' FOR SHARE",[company,actor])).rows[0]?.role;
 ensure(["owner","preparer","approver","finance_viewer","finance"].includes(role));
 return {role:role as string,name:String(b.legal_name)};
}
export async function gate(c:Client,company:string,service:string){
 requireSimulation();
 await checkScope(c,company,service);
 ensure(newOrdersAllowed()&&(await c.query("SELECT 1 FROM service_controls WHERE service=$1 AND mode='internal' FOR SHARE",[service])).rowCount,"Programme paused");
 ensure(await reviewAllows(company,service==="payroll"?"vendor_payments":"collections",c),"Product approval required");
}
export async function wallet(c:Client,company:string,currency:string){
 const id=await getOrCreateAccount("business",company,currency,"wallet",c);
 return {id,available:Number((await c.query("SELECT balance_minor FROM account_balances WHERE account_id=$1 FOR UPDATE",[id])).rows[0]?.balance_minor??0)};
}
export async function move(c:Client,company:string,from:string,to:string,n:number,description:string,currency="NGN"){
 const account=(kind:string)=>kind==="wallet"?getOrCreateAccount("business",company,currency,kind,c):getOrCreateAccount("platform",null,currency,kind,c);
 const debit=await account(from),credit=await account(to);
 const {journalId}=await postJournal({description,journalType:from==="payroll_clearing"?"adjustment":from==="wallet"&&currency==="USD"?"refund":from==="wallet"?"reservation":to==="wallet"&&currency==="NGN"?"release":"settlement",entries:[
  {accountId:debit,amountMinor:-n,currency},{accountId:credit,amountMinor:n,currency}]},c);
 return journalId;
}
