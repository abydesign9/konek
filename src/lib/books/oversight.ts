import {check,integer,currencies} from "./math";
import {choose,date,text,uuid} from "./inputs";
import {cashier,reviewer} from "./model";
import type {Context} from "./operations";
import {syntheticBooks} from "./synthetic";
import {groups,units,type Oversight} from "./intelligence";

export async function readOversight(db:Context["db"],scope:{actor:string;company:string},role:string,lab:boolean){
 const {company,actor}=scope;
 const rows=async(sql:string)=>(await db.query(sql,[company])).rows;
 const inbox=(await db.query("SELECT revision,muted,seen FROM business_books.inbox WHERE company=$1 AND actor=$2",[company,actor])).rows[0];
 const view=lab&&reviewer(role);
 const views=(await db.query("SELECT branch,version,layout,muted FROM business_books.branch_views WHERE company=$1 AND actor=$2",[company,actor])).rows;
 return {views,inbox:inbox||{revision:0,muted:[],seen:[]},
   units:await rows("SELECT id,name,kind,archived,version,"+(reviewer(role)?"manager":"NULL AS manager")+" FROM business_books.units WHERE company=$1 ORDER BY kind,name"),
   lines:view?await rows("SELECT id,day::text,reference,amount::float8,currency,direction,actor FROM business_books.statement_lines WHERE company=$1 ORDER BY day DESC,created_at DESC"):[],
   exceptions:view?await rows("SELECT line,version,status,reason,reviewer,created_at FROM business_books.exceptions WHERE company=$1 ORDER BY created_at DESC,version DESC"):[]
 } as Oversight;
}
export async function oversight({op,one,db,actor,b,role}:Context){
 if(op==="saveUnit"){
   check(role==="owner","Owner access required.",403);
   const manager=b.manager||null;
   if(manager)check(uuid(manager)&&await one(`SELECT 1 FROM business_employees e LEFT JOIN business_books.employment h ON h.company=$1 AND h.employee=e.id
      WHERE e.business_account_id=$1 AND e.id=$2 AND e.status='active' AND coalesce(h.state,'active')='active' FOR SHARE OF e`,manager),"Choose an active manager.");
   if(b.id){
     check(uuid(b.id)&&typeof b.archived==="boolean");
     check(await one("UPDATE business_books.units SET manager=$3,archived=$4,actor=$5,version=version+1 WHERE company=$1 AND id=$2 AND version=$6 RETURNING id",b.id,manager,b.archived,actor,integer(b.version)),"Refresh this unit.",409);
     return b.id;
   }
   const row=await one(`INSERT INTO business_books.units(company,name,kind,manager,actor) VALUES($1,$2,$3,$4,$5)
     ON CONFLICT DO NOTHING RETURNING id`,text(b.name,80,true),choose(b.kind,units),manager,actor);
   check(row,"This unit already exists.",409);return row.id as string;
 }
 if(op==="branchView"){
   check(uuid(b.branch)&&await one("SELECT 1 FROM business_books.units WHERE company=$1 AND id=$2 AND kind='Branch' AND NOT archived",b.branch),"Select an active branch.");
   const prior=await one("SELECT version FROM business_books.branch_views WHERE company=$1 AND branch=$2 AND actor=$3",b.branch,actor);
   check((prior?.version||0)===b.version,"Refresh your branch settings.",409);
   check(Array.isArray(b.muted)&&b.muted.length<=groups.length);
   const muted=[...new Set(b.muted.map(x=>choose(x,groups)))];
   await one(`INSERT INTO business_books.branch_views(company,branch,actor,layout,muted) VALUES($1,$2,$3,$4,$5)
    ON CONFLICT(company,branch,actor) DO UPDATE SET muted=excluded.muted,layout=excluded.layout,version=business_books.branch_views.version+1`,
    b.branch,actor,choose(b.layout,["Grid","List"]),muted);
   return b.branch;
 }
 if(op==="inbox"){
   check(Array.isArray(b.muted)&&Array.isArray(b.seen)&&b.seen.length<=1000&&b.muted.length<=groups.length);
   const muted=[...new Set(b.muted.map(x=>choose(x,groups)))],seen=[...new Set(b.seen.map(x=>text(x,160,true)))];
   const prior=await one("SELECT revision FROM business_books.inbox WHERE company=$1 AND actor=$2",actor);
   check((prior?.revision||0)===b.revision,"Refresh your inbox.",409);
   await one(`INSERT INTO business_books.inbox(company,actor,muted,seen) VALUES($1,$2,$3,$4)
    ON CONFLICT(company,actor) DO UPDATE SET muted=excluded.muted,seen=excluded.seen,revision=business_books.inbox.revision+1`,actor,muted,seen);
   return actor;
 }
 if(!["statementLine","resolveException"].includes(op))return;
 check(reviewer(role)&&await syntheticBooks(db),"Reconciliation requires the isolated test workspace.",403);
 if(op==="statementLine"){
   check(cashier(role),"Finance access required.",403);
   const row=await one(`INSERT INTO business_books.statement_lines(company,actor,reference,day,currency,amount,direction)
      VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING RETURNING id`,actor,text(b.reference,100,true).toUpperCase(),
      date(b.day),choose(b.currency,currencies),integer(b.amount,9e12,1),choose(b.direction,["In","Out"]));
   check(row,"This exact statement line is already recorded.",409);return row.id as string;
 }
 check(uuid(b.id));
 const line=await one("SELECT actor FROM business_books.statement_lines WHERE company=$1 AND id=$2",b.id);
 check(line&&line.actor!==actor,"Independent review required.",403);
 const last=await one("SELECT version,status FROM business_books.exceptions WHERE company=$1 AND line=$2 ORDER BY version DESC LIMIT 1",b.id);
 check((last?.version||0)===b.version,"Refresh this investigation.",409);
 const status=choose(b.status,["Requires investigation","Resolved"]);
 check(status!==last?.status&&(status!=="Resolved"||last),"Investigate the discrepancy first.");
 await one("INSERT INTO business_books.exceptions(company,line,version,reviewer,reason,status) VALUES($1,$2,$3,$4,$5,$6)",b.id,integer(b.version)+1,actor,text(b.reason,300,true),status);
 return b.id;
}
