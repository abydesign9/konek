import {query} from "@/lib/db";
import {csv} from "@/lib/books/report";

export const mayReadStatement=(role:string)=>["owner","admin","finance","finance_viewer"].includes(role);
export function statementPeriod(params:URLSearchParams) {
 const [currency,from,to]=["currency","from","to"].map(k=>params.get(k)??"");
 const valid=(s:string)=>/^20\d\d-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
 if(!["NGN","USD","GBP","EUR"].includes(currency)||!valid(from)||!valid(to)||from>to||Date.parse(to)-Date.parse(from)>=93*86400000)return null;
 return {currency,from,to};
}
type Row={at:string;reference:string;kind:string;amount:string};
export async function walletStatement(company:string,period:NonNullable<ReturnType<typeof statementPeriod>>){
 const {currency,from,to}=period;
 // The opening and all movements share a single PostgreSQL snapshot.
 const {rows:[summary]}=await query<{opening:string;entries:Row[]}>(`
  WITH wallet AS (
   SELECT id FROM ledger_accounts WHERE owner_type='business' AND owner_id=$1 AND currency=$2 AND kind='wallet'
  ), movements AS (
   SELECT e.id, e.created_at AS at, e.journal_id AS reference, coalesce(j.journal_type::text,'entry') AS kind, e.amount_minor::text AS amount
   FROM ledger_entries e JOIN wallet w ON w.id=e.account_id JOIN journals j ON j.id=e.journal_id
   WHERE e.created_at >= $3::timestamptz AND e.created_at < $4::timestamptz
   ORDER BY e.created_at,e.id LIMIT 1001
  )
  SELECT (SELECT coalesce(sum(e.amount_minor),0)::text FROM ledger_entries e JOIN wallet w ON w.id=e.account_id WHERE e.created_at < $3::timestamptz) AS opening,
   coalesce((SELECT json_agg(to_jsonb(m)-'id' ORDER BY m.at,m.id) FROM movements m),'[]') AS entries
 `,[company,currency,from+"T00:00:00Z",new Date(Date.parse(to)+86400000).toISOString()]);
 if(summary.entries.length>1000)return null;
 let balance=BigInt(summary.opening);
 const entries=summary.entries.map(r=>{
  balance+=BigInt(r.amount);
  return {...r,at:new Date(r.at).toISOString(),balance:String(balance)};
 });
 return {...period,opening:summary.opening,closing:String(balance),entries};
}
export function statementCSV(s:NonNullable<Awaited<ReturnType<typeof walletStatement>>>){
 return csv([["UTC date","Journal","Type","Currency","Change (minor units)","Balance (minor units)"],
 [s.from,"","Opening",s.currency,"",s.opening],
 ...s.entries.map(e=>[e.at,e.reference,e.kind,s.currency,e.amount,e.balance]),
 [s.to,"","Closing",s.currency,"",s.closing]]);
}
