import {check,integer} from "./math";
import {text,choose,data} from "./inputs";
export type Route={kind:string;branch:string;department:string;source:string;floor:number;review:string};
export type PayoutScope={method:string;branch?:string;department?:string};
export const sources=["Any","card","wallet","transfer"];
export const approvalKinds=["Any","payroll","batch"];
export const reviewers=["Two reviewers","Owner","Finance","Approver"];
export function routes(input:unknown){
 if(input===undefined)return [];
 check(Array.isArray(input)&&input.length<=20,"Choose up to 20 approval rules.");
 return input.map(raw=>{
   const r=data(raw);
   return {kind:choose(r.kind,approvalKinds),branch:text(r.branch,100),department:text(r.department,80),
     source:choose(r.source,sources),floor:integer(r.floor),review:choose(r.review,reviewers)};
 });
}
export function requirements(control:{threshold:number;rules?:Route[]}|undefined,kind:string,amount:number,rows:PayoutScope[]){
 let count=control&&amount>=control.threshold?2:1;
 const roles=new Set<string>();
 for(const rule of control?.rules||[]){
   if(rule.floor>amount||rule.kind!=="Any"&&rule.kind!==kind)continue;
   const matches=rows.some(x=>(rule.source==="Any"||rule.source===x.method)&&
    (!rule.branch||!x.branch||rule.branch.toLowerCase()===(x.branch||"").toLowerCase())&&
    (!rule.department||!x.department||rule.department.toLowerCase()===(x.department||"").toLowerCase()));
   if(!matches)continue;
   if(rule.review==="Two reviewers")count=2;
   else roles.add(rule.review.toLowerCase());
 }
 return {count:Math.max(count,roles.size),roles:[...roles]};
}
export const rosterHeader="staffId,workEmail,beneficiary";
export type Candidate={employee:string;email:string;beneficiary:string;eligible:boolean};
export function inspectRoster(source:string,candidates:Candidate[]){
 const lines=source.replace(/^\uFEFF/,"").trim().split(/\r?\n/);
 check(lines.shift()===rosterHeader&&lines.length&&lines.length<=100,"Use the CSV template with 1–100 employee rows.");
 const known=new Set<string>(),people=new Set<string>();
 return lines.map((original,index)=>{
  const [code,mail,label,...extras]=original.split(",").map(s=>s.trim()),staffId=code.toUpperCase();
  const matches=candidates.filter(x=>x.email.toLowerCase()===mail?.toLowerCase());
  const person=matches.length===1?matches[0]:undefined;
  let issue="";
  if(extras.length||!label||!/^[A-Z0-9][A-Z0-9_-]{0,39}$/.test(staffId))issue="Check staff ID and columns";
  else if(known.has(staffId))issue="Duplicate staff ID";
  else if(!person)issue="Check work email";
  else if(people.has(person.employee))issue="Duplicate employee";
  else if(!person.eligible)issue="Review employment or effective pay";
  else if(!/^TEST-[A-Z][A-Z0-9-]{2,48}$/.test(label)||person.beneficiary!==label)issue="Beneficiary not verified";
  known.add(staffId);
  if(!issue&&person)people.add(person.employee);
  return {staffId,row:index+2,employee:person?.employee||"",original,issue};
 });
}

export function nextMonth(previousEnd:string){
 const date=new Date(previousEnd);
 const starts=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,1));
 const ends=new Date(Date.UTC(starts.getUTCFullYear(),starts.getUTCMonth()+1,0));
 return {starts:starts.toISOString().slice(0,10),ends:ends.toISOString().slice(0,10)};
}

export const paymentRights={
 payCycle:"Prepare payroll",cycleStep:"Approve or reject payroll",cyclePay:"Execute test payroll",
 submitBatch:"Prepare payment batches",batchReview:"Review payment batches",batchRun:"Execute test batches",
 commissionRule:"Create commission rules",commissionReview:"Approve commissions",
 proposePayee:"Propose beneficiaries",reviewPayee:"Approve beneficiaries"
};
export function permits(d:{paymentRights?:string[]|null},right:keyof typeof paymentRights){
 return d.paymentRights==null||d.paymentRights.includes(right);
}
