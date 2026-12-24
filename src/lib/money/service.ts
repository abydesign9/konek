import {verifyPin} from "@/lib/auth/pin";
import {postJournal} from "@/lib/ledger/postJournal";
import {getOrCreateAccount} from "@/lib/ledger/accounts";
import {randomUUID,createHash} from "node:crypto";
import {query,withTransaction} from "@/lib/db";
import {requireProgramme,simulationAllowed} from "@/lib/security/programmes";
import {creditDollarInflow} from "@/lib/dollarAccount/dollarAccountService";
import {mockFincraAdapter} from "@/vendors/dollarAccount/mockFincra";
import {accept,amount,currency,eligible,prepare,MoneyError,type Client,type Input} from "./transfers";

async function issue(c:Client,owner:string,b:Input){
  const u=await eligible(c,owner);
  const code=currency(b.currency);
  if(typeof b.payer!=="string"||!["NG","GB","UK"].includes(u.country_code)||!["self",...(code==="USD"?["client","salary","freelance"]:[])].includes(String(b.payer)))
    throw new MoneyError("This payer is not supported",422);
  const account=await mockFincraAdapter.createAccount(owner);
  const result=await c.query(`INSERT INTO virtual_accounts(user_id,provider,provider_ref,currency,account_number,routing_number,bank_name,
    kyc_tier_required,receive_until,receive_generation,payer_class)
    VALUES($1,'mock_fincra',$2,$3,$4,$5,'Konek test bank',2,now()+interval '30 days',$6,$7)
    ON CONFLICT(user_id,currency) DO NOTHING RETURNING id`,[owner,account.providerRef,code,"TEST-"+code+"-"+account.accountNumber,"LAB-"+code,u.identity_generation,b.payer]);
  if(!result.rowCount) throw new MoneyError("Existing details require review before replacement");
  return result.rows[0];
}
async function deposit(c:Client,owner:string,b:Input){
  await eligible(c,owner);
  const code=currency(b.currency),gross=amount(b.amountMinor);
  const account=(await c.query(`SELECT v.* FROM virtual_accounts v JOIN users u ON u.id=v.user_id
    WHERE user_id=$1 AND currency=$2 AND provider='mock_fincra' AND v.status='active' AND v.receive_until>now()
    AND v.receive_generation=u.identity_generation AND v.payer_class=$3 FOR SHARE OF v`,[owner,code,b.payer])).rows[0];
  if(!account||gross<500) throw new MoneyError("Active matching details and a minimum of 5.00 required",422);
  const reference="lab_va_"+randomUUID();
  await c.query("INSERT INTO money_lab_receipts(reference,owner_id,receipt) VALUES($1,$2,$3)",[reference,owner,{
    status:"received",accountProviderRef:account.provider_ref,currency:code,amountMinor:gross,feeMinor:400,
    ownerId:owner,payerClass:account.payer_class,senderName:"Test "+account.payer_class,senderBank:"Test bank"}]);
  return {reference};
}
export async function recoverReceipts(){
  if(!simulationAllowed()) return;
  const checkouts=await query("SELECT reference FROM money_request_checkouts p JOIN money_requests r ON r.id=p.request_id WHERE r.txn IS NULL LIMIT 50");
  for(const row of checkouts.rows) await settleRequest(row.reference);
  const pending=await query(`SELECT reference FROM money_lab_receipts r WHERE NOT EXISTS
    (SELECT 1 FROM virtual_account_inflows WHERE provider_ref=r.reference) AND NOT EXISTS
    (SELECT 1 FROM financial_reviews WHERE reference=r.reference) ORDER BY created_at LIMIT 50`);
  for(const item of pending.rows) await creditDollarInflow(item.reference);
}

export async function openRequest(token:string){
  const r=(await query(`SELECT payee,currency,amount,purpose,expires_at FROM money_requests
    WHERE token::text=$1 AND state='open' AND expires_at>clock_timestamp()`,[token])).rows[0];
  if(!r) throw new MoneyError("This link is no longer available",404);
  return r;
}

async function requestAction(c:Client,owner:string,b:Input){
  if(b.action==="request"){
    const u=await eligible(c,owner);
    const code=b.currency==="NGN"?"NGN":currency(b.currency);
    if(typeof b.purpose!=="string"||!b.purpose.trim()||b.purpose.length>80||![1,24,168].includes(Number(b.hours))||!u.full_name)
      throw new MoneyError("Enter a purpose and expiry",400);
    return (await c.query(`INSERT INTO money_requests(owner_id,payee,currency,amount,purpose,expires_at)
      VALUES($1,$2,$3,$4,$5,now()+$6::int*interval '1 hour') RETURNING id`,[owner,u.full_name,code,amount(b.amountMinor),b.purpose.trim(),Number(b.hours)])).rows[0];
  }
  if(b.action==="pay"){
    await eligible(c,owner);
    const r=(await c.query(`SELECT r.* FROM money_requests r JOIN users u ON u.id=r.owner_id WHERE token::text=$1
      AND owner_id<>$2 AND state='open' AND expires_at>clock_timestamp() AND identity_tier(u)>=2 FOR UPDATE OF r`,[b.token,owner])).rows[0];
    if(!r||Number(r.amount)!==b.amountMinor||r.currency!==b.currency||r.payee!==b.payee) throw new MoneyError("Request changed or unavailable");
    const checkout=await c.query(`INSERT INTO money_request_checkouts(request_id,payer,owner_id,currency,amount)
      VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING reference`,[r.id,owner,r.owner_id,r.currency,r.amount]);
    if(!checkout.rowCount) throw new MoneyError("Already processing");
    return checkout.rows[0];
  }
  const revoke=b.action==="revoke";
  const row=(await c.query(`UPDATE money_requests SET state=$1 WHERE state='open' AND expires_at>clock_timestamp()
    AND NOT EXISTS(SELECT 1 FROM money_request_checkouts WHERE request_id=money_requests.id) AND (($2 AND id::text=$3 AND owner_id=$4) OR (NOT $2 AND token::text=$3 AND owner_id<>$4)) RETURNING state`,
    [revoke?"revoked":"declined",revoke,revoke?b.id:b.token,owner])).rows[0];
  if(!row) throw new MoneyError("Request unavailable");
  return row;
}

// This is an external payment fixture. It never spends another customer's Konek wallet.
export async function settleRequest(reference:string){
  if(!simulationAllowed()) return;
  return withTransaction(async c=>{
    const row=(await c.query(`SELECT r.*,p.reference,p.payer,p.owner_id AS payee_id,p.amount AS paid,p.currency AS received
      FROM money_request_checkouts p JOIN money_requests r ON r.id=p.request_id
      WHERE p.reference=$1 FOR UPDATE OF r,p`,[reference])).rows[0];
    if(!row||row.txn) return;
    if(row.state!=="open"||row.owner_id!==row.payee_id||row.currency!==row.received||row.paid!==row.amount||row.payer===row.owner_id){
      await c.query("INSERT INTO financial_reviews(provider,reference,reason) VALUES('lab_request',$1,'request_mismatch') ON CONFLICT DO NOTHING",[reference]);
      return;
    }
    const id=(await c.query(`INSERT INTO transactions(user_id,idempotency_key,type,status,currency,amount_minor,vendor,vendor_ref)
      VALUES($1,$2,'request_credit','delivered',$3,$4,'lab_request',$5) RETURNING id`,
      [row.owner_id,"request:"+reference,row.currency,row.amount,reference])).rows[0].id;
    const wallet=await getOrCreateAccount("user",row.owner_id,row.currency,"wallet",c);
    const gateway=await getOrCreateAccount("platform",null,row.currency,"gateway",c);
    const {journalId}=await postJournal({txnId:id,description:"Test checkout "+reference,journalType:"funding",entries:[
      {accountId:gateway,currency:row.currency,amountMinor:-Number(row.amount)},
      {accountId:wallet,currency:row.currency,amountMinor:Number(row.amount)}]},c);
    await c.query("UPDATE transactions SET journal_id=$1 WHERE id=$2",[journalId,id]);
    await c.query("INSERT INTO transaction_events(txn_id,to_status) VALUES($1,'delivered')",[id]);
    await c.query("INSERT INTO notifications(user_id,channel,kind,title,body) VALUES($1,'in_app','txn_receipt','Payment received','Open your wallet for the receipt.')",[row.owner_id]);
    await c.query("UPDATE money_requests SET state='paid',txn=$1 WHERE id=$2",[id,row.id]);
  });
}

export async function execute(owner:string,b:Input,key:string){
  requireProgramme();
  if(!/^[a-zA-Z0-9_-]{8,120}$/.test(key)) throw new MoneyError("Request key required",400);
  if(["accept","pay"].includes(String(b.action))){
    if(typeof b.pin!=="string") throw new MoneyError("Enter your PIN",400);
    await verifyPin(owner,b.pin);
  }
  const fields={...b};delete fields.pin;
  const payload={digest:createHash("sha256").update(JSON.stringify(Object.entries(fields).sort(([a],[b])=>a.localeCompare(b)))).digest("hex")};
  const result=await withTransaction(async c=>{
    await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",[owner+":"+key]);
    const prior=(await c.query("SELECT result,payload=$3::jsonb AS same FROM money_keys WHERE owner_id=$1 AND key=$2",[owner,key,payload])).rows[0];
    if(prior){
      if(!prior.same) throw new MoneyError("Request key already used for different details");
      return prior.result;
    }
    let data;
    switch(b.action){
      case "issue":data=await issue(c,owner,b);break;
      case "deposit":data=await deposit(c,owner,b);break;
      case "beneficiary":case "quote":data=await prepare(c,owner,b);break;
      case "accept":data=await accept(c,owner,b,key);break;
      case "pay":case "request":case "decline":case "revoke":data=await requestAction(c,owner,b);break;
      default:throw new MoneyError("Unknown action",400);
    }
    await c.query("INSERT INTO money_keys(owner_id,key,payload,result) VALUES($1,$2,$3,$4)",[owner,key,payload,data]);
    await c.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,$2,'money',$3,$4)",[owner,"money_"+b.action,data.id??data.reference??key,{state:data.state}]);
    return data;
  });
  if(b.action==="pay") await settleRequest(result.reference);
  if(b.action==="deposit") await creditDollarInflow(result.reference);
  return result;
}
