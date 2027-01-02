import {NextRequest, NextResponse} from "next/server";
import {consumerCheckoutAllowed} from "@/lib/security/programmes";
import {isWallet} from "@/lib/demo/exchange";
import {testStatement} from "@/lib/demo/statements.server";
import {businessRequest,getSessionUserId} from "@/lib/auth/session";
import {query} from "@/lib/db";
import {decimalMinor} from "@/lib/wallet/amount";
import {txnTypeLabel,TXN_STATUS_LABEL} from "@/lib/format";
import {postedCsv,statementRange,type Posting} from "@/lib/wallet/statement";

const headers={"Cache-Control":"private, no-store"};
const error=(message:string,status:number)=>NextResponse.json({error:message},{status,headers});

export async function GET(req: NextRequest) {
  const owner=await getSessionUserId();
  if(!owner) return error("unauthenticated",401);
  const range=statementRange(req.nextUrl.searchParams);
  if(!range) return error("Choose a supported currency and a valid UTC date range.",400);
  const {currency,from,to}=range;

  if(consumerCheckoutAllowed()){
    if(await businessRequest())return error("Choose Personal to download a wallet statement.",403);
    if(!isWallet(currency))return error("Unsupported currency.",400);
    const activity=req.nextUrl.searchParams.get("view")==="activity";
    const result=await testStatement(owner,{currency,from,to},activity);
    if("error" in result)return error(result.error,result.status);
    const name="raviion-simulation-"+(activity?"activity":"statement")+"-"+currency+(result.partial?"-partial":"")+".csv";
    return new NextResponse(result.csv,{headers:{...headers,"Content-Type":"text/csv; charset=utf-8",
      "Content-Disposition":'attachment; filename="'+name+'"'}});
  }
  if(req.nextUrl.searchParams.get("view")==="activity"){
    const {rows}=await query(`
      SELECT id,type,status,currency,amount_minor,fee_minor,vendor,vendor_ref,created_at
      FROM transactions WHERE user_id=$1 AND currency=$2 AND recipient->>'businessAccountId' IS NULL
        AND ($3::date IS NULL OR created_at >= ($3::date::timestamp AT TIME ZONE 'UTC'))
        AND ($4::date IS NULL OR created_at < (($4::date+1)::timestamp AT TIME ZONE 'UTC'))
      ORDER BY created_at DESC,id DESC LIMIT 5001`,[owner,currency,from,to]);
    if(rows.length>5000) return error("More than 5,000 transactions. Choose a shorter date range.",422);
    const cell=(value:string)=>{
      const text=/^\s*[=+@-]/.test(value)?"'"+value:value;
      return '"'+text.replaceAll('"','""')+'"';
    };
    const lines=["Date,Type,Status,Currency,Amount,Fee,Provider,Reference,Transaction ID"];
    for(const t of rows) lines.push([t.created_at.toISOString(),cell(txnTypeLabel(t.type)),
      cell(TXN_STATUS_LABEL[t.status]??t.status),currency,decimalMinor(t.amount_minor),
      decimalMinor(t.fee_minor),cell(t.vendor??""),cell(t.vendor_ref??""),t.id].join(","));
    return new NextResponse(lines.join("\r\n"),{headers:{
      ...headers,"Content-Type":"text/csv; charset=utf-8",
      "Content-Disposition":`attachment; filename="raviion-activity-${currency}.csv"`
    }});
  }

  // A single MVCC snapshot covers both balances, the cache and every displayed
  // posting. A reservation already debits this wallet. Never subtract it again.
  const {rows:[snapshot]}=await query<{
    exists_wallet:boolean; opening:string; closing:string; valid:boolean; generated:Date; entries:Posting[];
  }>(`
    WITH wallet AS (
      SELECT a.id,b.balance_minor FROM ledger_accounts a
      LEFT JOIN account_balances b ON b.account_id=a.id
      WHERE a.owner_id=$1 AND a.owner_type='user' AND a.kind='wallet' AND a.currency=$2
    ), movements AS (
      SELECT e.id,e.created_at,e.amount_minor,e.currency,j.id AS journal,j.journal_type,
        t.id AS txn, t.recipient->>'businessAccountId' AS business,
        e.created_at < ($3::date::timestamp AT TIME ZONE 'UTC') AS earlier,
        ($4::date IS NULL OR e.created_at < (($4::date+1)::timestamp AT TIME ZONE 'UTC')) AS included
      FROM wallet w JOIN ledger_entries e ON e.account_id=w.id
      JOIN journals j ON j.id=e.journal_id LEFT JOIN transactions t ON t.id=j.txn_id
    ), selected AS (
      SELECT * FROM movements WHERE earlier IS NOT TRUE AND included
      ORDER BY created_at,id LIMIT 5001
    )
    SELECT now() AS generated, EXISTS(SELECT 1 FROM wallet) AS exists_wallet,
      coalesce(sum(amount_minor) FILTER (WHERE earlier),0)::text AS opening,
      coalesce(sum(amount_minor) FILTER (WHERE included),0)::text AS closing,
      coalesce(bool_and(currency=$2 AND business IS NULL),true)
        AND (count(*)=0 OR (SELECT balance_minor FROM wallet) IS NOT NULL)
        AND coalesce(sum(amount_minor),0)=coalesce((SELECT balance_minor FROM wallet),0) AS valid,
      coalesce((SELECT json_agg(json_build_object(
        'at',to_char(s.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
        'reference',coalesce(own.id,s.journal),
        'kind',CASE WHEN s.journal_type ~ '^[a-z_]+$' THEN s.journal_type ELSE 'posting' END,
        'minor',s.amount_minor::text) ORDER BY s.created_at,s.id)
        FROM selected s LEFT JOIN transactions own ON own.id=s.txn AND own.user_id=$1),'[]'::json) AS entries
    FROM movements`,[owner,currency,from,to]);
  if(snapshot.entries.length>5000) return error("More than 5,000 postings. Choose a shorter date range.",422);
  const generated=snapshot.generated.toISOString();
  if(!snapshot.exists_wallet) return new NextResponse("Currency,Status,Generated UTC\r\n"+currency+",No wallet,"+generated,
    {headers:{...headers,"Content-Type":"text/csv; charset=utf-8","Content-Disposition":"attachment; filename=raviion-wallet-status.csv"}});
  const csv=snapshot.valid && postedCsv(currency,snapshot.opening,snapshot.closing,snapshot.entries,generated);
  if(!csv) return error("We could not reconcile this wallet. Contact support for a statement.",409);
  return new NextResponse(csv,{headers:{
    ...headers,"Content-Type":"text/csv; charset=utf-8",
    "Content-Disposition":`attachment; filename="raviion-statement-${currency}-${generated.slice(0,10)}.csv"`
  }});
}
