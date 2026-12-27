import type {Line} from "./math";
export type Contact={version:string;id:string;kind:"customer"|"supplier";name:string;archived:boolean;details:Record<string,string>};
export type Item={id:string;name:string;kind:"stock"|"service"|"order";sku:string;unit:string;currency:string;price:number;minimum:number;quantity:number;reserved:number;valuation:number};
export type Body={
  issuer:string;company:string;brand:string;registration:string;contact:string;address:string;email:string;
  lines:Line[];template:string;accent:string;terms:string;notes:string;reference:string;
  subtotal:number;net:number;tax:number;discount:number;delivery:number;extra:number;deposit:number;
  taxRate:number;commission:number;agent:string;category?:string;employee?:string;period?:string;
  base?:number;allowances?:number;bonus?:number;deductions?:number;gross?:number;incentive?:number;
};
export type Doc={viewed_at:string|null;answered_at:string|null;shared:boolean;repeat_state:string|null;next_issue:string|null;series:string|null;cycle:string|null;id:string;number:string;kind:"quote"|"invoice"|"purchase"|"bill"|"expense"|"payroll";currency:string;contact:string;source:string;project:string;branch:string;total:number;paid:number;state:string;delivery:string;disputed:boolean;due:string;issued:string;body:Body;author:string;reviewer:string};
export type Payment={receipt_no:string;balance_after:number;issuer_role:string;id:string;document:string;reference:string;amount:number;method:string;created_at:string;reversed_at:string|null;reason:string};
export type Movement={item:string;document:string;kind:string;quantity:number;cost:number;created_at:string};
export type Desk={brand:string;name:string;role:string;actor:string;plan:string;preferences:Record<string,string>;contacts:Contact[];items:Item[];documents:Doc[];payments:Payment[];movements:Movement[];employees:{id:string;full_name:string;department:string}[];history:{operation:string;result:string;created_at:string}[]};
export const editor=(role:string)=>["owner","finance","admin","preparer"].includes(role);
export const reviewer=(role:string)=>["owner","finance","approver"].includes(role);
export const cashier=(role:string)=>["owner","finance"].includes(role);
export const today=()=>new Date().toISOString().slice(0,10);
export function status(d:Doc){
  if(d.state==="void"||d.state==="cancelled")return d.state;
  if(d.disputed)return "disputed";
  if(d.kind==="quote")return d.state==="sent"&&d.due<today()?"expired":d.state;
  if(d.state!=="issued")return d.state;
  if(d.total===d.paid)return "paid";
  return (d.due<today()?"overdue · ":"")+(d.paid?"partially paid":"unpaid");
}
