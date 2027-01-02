import {query} from "@/lib/db";
import {postedCsv, type Posting} from "@/lib/wallet/statement";
import {decimalMinor} from "@/lib/wallet/amount";
import {actions,type Receipt,type Snapshot} from "./catalog";
import {walletCodes,walletKey,type WalletCode} from "./exchange";
import {consumerCheckoutAllowed} from "@/lib/security/programmes";

// Captured under the same row lock as the mock debit. Never derive a second
// posting from a quoted payout (an international transfer isn't a conversion).
export function walletRecord(before:Snapshot,after:Snapshot){
 return Object.fromEntries(walletCodes.map(c=>[c,[before[walletKey[c]]??0,after[walletKey[c]]??0]]));
}

type Line={revision:number;receipt:Receipt;balances:[number,number]};
type Range={currency:WalletCode;from:string|null;to:string|null};
type Export={status:number;error:string}|{csv:string;partial:boolean};
export async function testStatement(owner:string,range:Range,activity:boolean):Promise<Export>{
 if(!consumerCheckoutAllowed())return {status:404,error:"Unavailable."};
 const {currency,from,to}=range;
 // One database snapshot for the requested window, adjacent balance and
 // coverage boundary. Earlier builds retained only the most recent 50 rows.
 const {rows:[data]}=await query<{
   revision:number;current:string;first:number|null;since:string|null;
   previous:string|null;following:string|null;lines:Line[];
 }>(`WITH records AS (
   SELECT revision,receipt,command->'walletRecord'->$2::text AS balances,
     substring(receipt->>'at',1,10) AS day
   FROM raviion_demo.activity WHERE owner_id=$1 AND area='personal' AND command ? 'walletRecord'
 ), selected AS (
   SELECT revision,receipt,balances FROM records
   WHERE ($3::text IS NULL OR day >= $3) AND ($4::text IS NULL OR day <= $4)
   ORDER BY revision LIMIT 5001
 )
 SELECT s.revision,coalesce(s.snapshot->>$5::text,'0') AS current,
 (SELECT min(revision) FROM records) AS first,(SELECT min(day) FROM records) AS since,
 (SELECT balances->>1 FROM records WHERE day<$3 ORDER BY revision DESC LIMIT 1) AS previous,
 (SELECT balances->>0 FROM records WHERE day>$4 ORDER BY revision LIMIT 1) AS following,
 (SELECT coalesce(jsonb_agg(selected ORDER BY revision),'[]'::jsonb) FROM selected) AS lines
 FROM raviion_demo.sessions s WHERE owner_id=$1 AND area='personal'`,
 [owner,currency,from,to,walletKey[currency]]);
 const unavailable={status:409,error:"No verified wallet records for this period yet."};
 if(!data||!data.first||!data.since||(data.first>1&&to&&to<data.since))return unavailable;
 if(data.lines.length>5000)return {status:422,error:"Choose a shorter date range."};
 const partial=data.first>1&&(!from||from<=data.since);
 const invalid={status:409,error:"Wallet movements could not be reconciled."};
 const opening=data.previous??String(data.lines[0]?.balances[0]??data.following??data.current);
 const closing=data.following??data.current;
 const posted:Posting[]=[];
 const events=["UTC,Movement,Status,Reference,Currency,Amount,Balance"];
 let expected=Number(opening);
 let last=0;
 for(const {receipt:r,revision,balances:[start,end]} of data.lines){
  if((last&&revision!==last+1)||start!==expected||![start,end].every(n=>Number.isSafeInteger(n)&&n>=0)||
    !/^DEMO-[A-F0-9]{8}$/.test(r.ref)||!Object.hasOwn(actions,r.action)||new Date(r.at).toISOString()!==r.at)return invalid;
  last=revision;
  expected=end;
  const delta=end-start;
  const status=r.status??"confirmed";
  if(!["confirmed","pending","failed"].includes(status)||(delta&&status!=="confirmed"))return invalid;
  const kind=actions[r.action];
  if(delta)posted.push({at:r.at,kind,reference:r.ref,minor:String(delta)});
  if(delta||r.currency===currency)events.push([r.at,kind,status,r.ref,currency,decimalMinor(delta||r.amount),decimalMinor(end)].join(","));
 }
 if(expected!==Number(closing)||(!data.following&&last&&last!==data.revision))return invalid;
 const csv=activity?events.join("\r\n"):postedCsv(currency,opening,closing,posted,new Date().toISOString());
 if(!csv)return invalid;
 const note=partial?"Simulation - limited history from "+data.since:"Simulation";
 return {csv:csv.split("\r\n").map((row,i)=>row+","+(i?note:"Record source")).join("\r\n"),partial};
}
