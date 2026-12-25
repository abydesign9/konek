import {withTransaction} from "@/lib/db";
import {requireSimulation} from "@/lib/security/programmes";
import {postJournal} from "@/lib/ledger/postJournal";

// Trusted fixture adapter only. No HTTP route accepts a return or a journal.
export async function returnDeposit(proof:{provider:string;reference:string;eventId:string;owner:string;currency:string;net:number}){
  requireSimulation();
  return withTransaction(async c=>{
    const review=async(reason:string)=>{
      await c.query("INSERT INTO financial_reviews(provider,reference,reason) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",[proof.provider,proof.reference,reason]);
      return "review";
    };
    const hits=await c.query(`SELECT * FROM transactions WHERE vendor=$1 AND vendor_ref=$2 AND type IN ('fund_wallet','dollar_inflow','va_inflow','request_credit')
      AND recipient->>'businessAccountId' IS NULL AND status='delivered' AND journal_id IS NOT NULL FOR UPDATE`,[proof.provider,proof.reference]);
    const t=hits.rows[0];
    if(hits.rowCount!==1 || !proof.eventId || t.user_id!==proof.owner || t.currency!==proof.currency ||
      !Number.isSafeInteger(proof.net) || Number(t.amount_minor)!==proof.net) return review("return_mismatch");
    await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",[proof.provider+":"+proof.eventId]);
    const prior=(await c.query("SELECT * FROM money_returns WHERE txn=$1 OR (provider=$2 AND event_id=$3)",[t.id,proof.provider,proof.eventId])).rows[0];
    if(prior) return prior.txn===t.id && prior.event_id===proof.eventId?prior.state:review("conflicting_return");
    const entries=(await c.query(`SELECT e.account_id,e.amount_minor,a.kind,a.owner_id FROM ledger_entries e JOIN ledger_accounts a ON a.id=e.account_id
      JOIN journals j ON j.id=e.journal_id WHERE j.id=$1 AND j.txn_id=$2 AND j.journal_type='funding' AND e.currency=$3`,[t.journal_id,t.id,t.currency])).rows;
    const wallet=entries.find(e=>e.kind==="wallet"&&e.owner_id===proof.owner);
    if(!wallet || Number(wallet.amount_minor)!==proof.net || !entries.some(e=>e.kind==="gateway")) return review("return_journal");
    const available=(await c.query("SELECT balance_minor FROM account_balances WHERE account_id=$1 FOR UPDATE",[wallet.account_id])).rows[0];
    let journalId:string|null=null;
    if(Number(available?.balance_minor)>=proof.net){
      journalId=(await postJournal({txnId:t.id,journalType:"adjustment",description:"Confirmed full deposit return including fee reversal",
        entries:entries.map(e=>({accountId:e.account_id,amountMinor:-Number(e.amount_minor),currency:t.currency}))},c)).journalId;
    }else await review("return_shortfall");
    const state=journalId?"returned":"review";
    await c.query("INSERT INTO money_returns(txn,provider,event_id,state,journal) VALUES($1,$2,$3,$4,$5)",[t.id,proof.provider,proof.eventId,state,journalId]);
    await c.query("INSERT INTO transaction_events(txn_id,from_status,to_status,detail) VALUES($1,'delivered',$2,$3)",[t.id,state,{journalId,reason:"deposit_return"}]);
    await c.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES('system','deposit_return','transaction',$1,$2)",[t.id,{state,journalId}]);
    await c.query("INSERT INTO notifications(user_id,channel,kind,title,body) VALUES($1,'in_app','txn_receipt','Deposit update',$2)",
      [proof.owner,journalId?"Your deposit was returned. Check the original receipt.":"A deposit return needs review. Contact support."]);
    if(journalId) await c.query("UPDATE money_requests SET state='returned' WHERE txn=$1",[t.id]);
    return state;
  });
}
