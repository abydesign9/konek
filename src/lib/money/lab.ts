import {requireSimulation,simulationAllowed} from "@/lib/security/programmes";
import {query} from "@/lib/db";
import {closePersonalInflows,type Movement} from "@/lib/ledger/settlementClose";
import type {Client} from "./transfers";

// Synthetic decisions are written explicitly. Missing or mismatched evidence never advances a stage.
export async function recordLabDecision(c:Client,id:string,stage:string){
  requireSimulation();
  await c.query(`INSERT INTO money_lab_outcomes(quote_id,stage,outcome,terms)
    SELECT id,$2,'confirmed',terms FROM money_quotes WHERE id=$1 AND provider='konek_lab_v1'
    AND state=$2 AND terms IS NOT NULL AND (state='reserved' OR (beneficiary IS NOT NULL AND state IN ('converted','sent')))
    ON CONFLICT DO NOTHING`,[id,stage]);
}
export interface SettlementBatch {provider:"paystack"|"mock_fincra"|"lab_request";start:Date;end:Date;providerLines:Movement[];bankLines:Movement[]}
export async function stageClose(batch:SettlementBatch){
  requireSimulation();
  await query(`INSERT INTO money_close_batches(provider,starts_at,ends_at,provider_lines,bank_lines)
    VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING`,[batch.provider,batch.start,batch.end,JSON.stringify(batch.providerLines),JSON.stringify(batch.bankLines)]);
}
export async function runCloses(){
  if(!simulationAllowed()) return;
  const batches=await query(`SELECT * FROM money_close_batches WHERE checked_at IS NULL AND ends_at<=now() ORDER BY ends_at LIMIT 20`);
  for(const row of batches.rows){
    const result=await closePersonalInflows(row.provider,row.starts_at,row.ends_at,row.provider_lines,row.bank_lines);
    await query(`UPDATE money_close_batches SET checked_at=now(),matched=$3,closed=$4 WHERE provider=$1 AND starts_at=$2`,
      [row.provider,row.starts_at,result.matched,result.closed]);
  }
}
