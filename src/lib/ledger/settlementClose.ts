import { withTransaction } from "@/lib/db";

export interface Movement {
  reference:string;
  currency:string;
  gross:number;
  fee:number;
  net:number;
  occurredAt:number;
}

export function compareSettlement(ledger:Movement[],provider:Movement[],bank:Movement[],cutoff:number) {
  if (!Number.isSafeInteger(cutoff)) throw new Error("Invalid cutoff");
  const groups=new Map<string,Movement[][]>();
  [ledger,provider,bank].forEach((rows,index)=>{
    for (const row of rows) {
      if (!row.reference?.trim()) throw new Error("Missing reference");
      const group=groups.get(row.reference)??[[],[],[]];
      group[index].push(row);
      groups.set(row.reference,group);
    }
  });
  const exceptions:{reference:string;reason:string}[]=[];
  for(const [reference,group] of groups) {
    const anchor=group[0][0];
    const check=(reason:string)=>exceptions.push({reference,reason});
    group.forEach((rows,i)=>{
      const source=["ledger","provider","bank"][i];
      if (!rows.length) check("missing_"+source);
      if (rows.length>1) check("duplicate_"+source);
      for(const r of rows) {
        if (!Number.isSafeInteger(r.occurredAt) || r.occurredAt<=0 || r.occurredAt>cutoff) check("late_"+source);
        if (![r.gross,r.fee,r.net].every(Number.isSafeInteger) || r.net<=0 || r.fee<0 || r.gross-r.fee!==r.net ||
            !/^[A-Z]{3}$/.test(r.currency) || (anchor && (r.currency!==anchor.currency ||
            r.gross!==anchor.gross || r.fee!==anchor.fee || r.net!==anchor.net))) check("mismatch_"+source);
      }
    });
  }
  return {matched:groups.size>0 && !exceptions.length,exceptions};
}

// One provider and reporting interval. Only trusted statement adapters may call
// this boundary. Never accept a browser's representation of posted entries.
export async function closePersonalInflows(vendor:string,start:Date,end:Date,provider:Movement[],bank:Movement[]) {
  if (!vendor || !(start<end)) throw new Error("Invalid reporting scope");
  return withTransaction(async client=>{
    const {rows}=await client.query(`SELECT t.vendor_ref AS reference,t.currency,j.created_at,
      -sum(e.amount_minor) FILTER (WHERE a.kind='gateway') AS gross,
      coalesce(sum(e.amount_minor) FILTER (WHERE a.kind='fee_clearing'),0) AS fee,
      sum(e.amount_minor) FILTER (WHERE a.kind='wallet' AND a.owner_type='user' AND a.owner_id=t.user_id) AS net
      FROM transactions t LEFT JOIN virtual_account_inflows v ON v.txn_id=t.id
      LEFT JOIN journals j ON j.id=t.journal_id AND j.txn_id=t.id AND j.journal_type='funding'
      LEFT JOIN ledger_entries e ON e.journal_id=j.id AND e.currency=t.currency
      LEFT JOIN ledger_accounts a ON a.id=e.account_id AND a.currency=t.currency
      WHERE t.vendor=$1 AND (v.id IS NOT NULL OR ((t.type='request_credit' OR (t.type='fund_wallet' AND t.currency='NGN'))
        AND t.recipient->>'businessAccountId' IS NULL AND t.journal_id IS NOT NULL))
      AND coalesce(j.created_at,t.created_at)>=$2 AND coalesce(j.created_at,t.created_at)<$3 GROUP BY t.id,v.id,j.id`,[vendor,start,end]);
    const result=compareSettlement(rows.map(r=>({reference:r.reference,currency:r.currency,gross:Number(r.gross),
      fee:Number(r.fee),net:Number(r.net),occurredAt:r.created_at?.getTime()??0})),provider,bank,end.getTime());
    for(const item of result.exceptions) {
      await client.query(`INSERT INTO financial_reviews(provider,reference,reason)
        VALUES ($1,$2,$3) ON CONFLICT(provider,reference,reason) DO UPDATE SET resolved_at=NULL`,
        [vendor,item.reference,"close_"+item.reason]);
    }
    const open=await client.query("SELECT 1 FROM financial_reviews WHERE provider=$1 AND resolved_at IS NULL LIMIT 1",[vendor]);
    const closed=result.matched && !open.rowCount;
    await client.query(`INSERT INTO audit_log(actor,action,entity,entity_id,detail)
      VALUES ('system','inflow_close','provider',$1,$2)`,[vendor,{start,end,closed,rows:rows.length,issues:result.exceptions.length}]);
    return {...result,closed};
  });
}
