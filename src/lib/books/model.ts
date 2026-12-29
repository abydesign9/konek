export const recordScopes=["products","inventory","quotations","orders","purchases","bills","expenses","receipts"] as const;
export type RecordScope=typeof recordScopes[number];
export const invoiceLayouts=["Corporate Classic","Executive","Minimal","Bold Header","Creative Studio","Consulting","Professional Services","Wholesale","Hospitality Supply","Construction","Logistics","International","Subscription","Deposit and Balance","Formal Letter"];
import type {Line} from "./math";
export type Contact={assigned_employee?:string|null;merged_into?:string|null;tax_suffix?:string|null;id:string;revision:number;created_at:string;kind:"customer"|"supplier";name:string;archived:boolean;details:Record<string,string>};
export type Item={locations?:Record<string,number>;stock_version?:number;backorders?:boolean;archived?:boolean;details?:{alternatives?:string[];category:string;description:string;barcode:string;cost:number;taxCategory:string;supplier:string};id:string;name:string;kind:"stock"|"service"|"order";sku:string;unit:string;currency:string;price:number;minimum:number;quantity:number;reserved:number;valuation:number};
export type Body={
  workBranch?:string;
  expenseDraft?:{monthly:boolean;orderId?:string};
  allocations?:{name:string;amount:number}[];
  awards?:{id:string;amount:number}[];
  payee?:string;compensation?:string;location?:string;matched?:boolean;department?:string;taxTreatment?:string;vendor?:string;method?:string;
  cardTransaction?:string;expenseDate?:string;claim?:boolean;statutory?:number;overtime?:number;reimbursement?:number;claimId?:string;claimAmounts?:Record<string,number>;employer?:number;
  salespersonId?:string;salesOrder?:string;replacementOf?:string;logo?:string;ink?:string;typeface?:string;spacing?:string;signer?:string;
  customerOrder?:string;deliveryTerms?:string;paymentTerms?:string;footer?:string;
  managementOnly?:boolean;stage?:"deposit"|"balance"|"milestone";milestone?:{position:number;count:number;label:string};quotation?:string;stageCommission?:number;total?:number;
  issuer:string;company:string;brand:string;registration:string;contact:string;address:string;email:string;
  layout?:string;lines:Line[];template:string;accent:string;terms:string;notes:string;reference:string;
  subtotal:number;net:number;tax:number;discount:number;delivery:number;extra:number;deposit:number;
  taxRate:number;commission:number;agent:string;category?:string;employee?:string;period?:string;
  base?:number;allowances?:number;bonus?:number;deductions?:number;gross?:number;incentive?:number;
};
export type CreditNote={id:string;document:string;number:string;amount:number;reason:string;reverses:string|null;created_at:string;balance_after:number};
export type Doc={
  closed_at?:string|null;decision_reason?:string;cost_month?:string;parent_expense?:string;next_expense?:string;
  origin_ref?:string;claim_reviewer?:string;payroll_cycle?:string;
  order_id?:string|null;supplier_reference?:string|null;receipt_only?:boolean;draft_revision?:number;sent_at?:string|null;auto_due_days?:number|null;cancelled_reason?:string|null;
  replaces?:string|null;refunded?:number;credited?:number;request_expires_at?:string|null;reminder_days?:number[];subscribed?:boolean;
  repeat_frequency:import("./recurrence").Frequency|null;repeat_start:string|null;repeat_days:number|null;repeat_end:string|null;
  viewed_at:string|null;answered_at:string|null;shared:boolean;repeat_state:string|null;next_issue:string|null;series:string|null;cycle:string|null;id:string;number:string;kind:"quote"|"invoice"|"order"|"purchase"|"bill"|"expense"|"payroll";currency:string;contact:string;source:string;project:string;branch:string;total:number;paid:number;state:string;delivery:string;disputed:boolean;due:string;issued:string;body:Body;author:string;reviewer:string};
export type Payment={receipt_no:string;balance_after:number;issuer_role:string;id:string;document:string;reference:string;amount:number;method:string;created_at:string;reversed_at:string|null;reason:string};
export type Movement={item:string;document:string;kind:string;quantity:number;cost:number;created_at:string};
export const reminderDays=[-7,-3,0,3,7,14,30];
export const generationReasons={
  dispute:"Resolve the dispute before continuing.",
  archived:"The customer is archived. Review the customer record.",
  contact_changed:"Customer details have changed. Check the original invoice and start a new schedule with current details.",
  invalid_due:"Choose a valid due date today or later."
};
export type GenerationReason=keyof typeof generationReasons;
export type Refund={document:string;payment:string;credit:string;number:string;amount:number;reference:string;reason:string;created_at:string};
export type QuoteFile={document:string;id:string;label:string;mime:string;size_bytes:number;shared:boolean};
export type Fulfilment={request?:string;document:string;item:string;kind:"receipt"|"dispatch"|"customer_return"|"supplier_return";quantity:number;cost:number;reference:string;created_at:string};
export type Desk={
  independentOnly?:boolean;
  managementOnly?:boolean;
  paymentRights?:string[]|null;
  operations?:import('./workflows').Operations;
  fulfilments?:Fulfilment[];
  corrections?:{document:string;revision:number;field:string;value:string;created_at:string}[];
  lab?:boolean;dispatches?:{document:string;payment:string|null;channel:string;created_at:string}[];
  logos:Record<string,string>;refunds:Refund[];quoteFiles:QuoteFile[];
  generationFailures:{series:string;cycle:string;reason:GenerationReason;created_at:string}[];
  assignees:{id:string;full_name:string}[];
  attachments:{id:string;contact:string;created_at:string;size_bytes:number;mime?:string}[];reminders:{document:string;day_offset:number;late_days?:number;outcome:string;created_at:string}[];credits:CreditNote[];brand:string;name:string;role:string;actor:string;plan:string;sandboxPlan?:{inbox?:import("./testDelivery").Inbox;catalogue?:import("./trialTerms").Catalogue;version:number;credential:string|null;expires_at:string|null;keys:{id:string;label:string}[]};preferences:Record<string,string>;contacts:Contact[];items:Item[];documents:Doc[];payments:Payment[];movements:Movement[];employees:{id:string;full_name:string;department:string}[];history:{operation:string;result:string;created_at:string}[]};
export const editor=(role:string)=>["owner","finance","admin","preparer"].includes(role);
export const reviewer=(role:string)=>["owner","finance","approver"].includes(role);
export const cashier=(role:string)=>["owner","finance"].includes(role);
export const today=()=>new Date().toISOString().slice(0,10);
export function status(d:Doc){
  if(d.state==="replaced")return "replaced";
  if(d.state==="void"||d.state==="cancelled")return d.state;
  if(d.disputed)return "disputed";
  if(d.kind==="quote")return d.state==="sent"&&d.due<today()?"expired":d.state;
  if(d.state!=="issued")return d.state;
  if(d.refunded)return (d.paid?"partially refunded":"refunded")+(d.total>d.paid+(d.credited??0)?" · balance due":"");
  if(d.credited&&d.paid+d.credited===d.total)return d.paid?"settled with credit":"credited";
  if(d.total===d.paid)return "paid";
  return (d.due<today()?"overdue · ":"")+(d.paid?"partially paid":"unpaid");
}

// Only fields explicitly marked customer-facing at creation may cross a private link.
// In particular do not expose a legacy free-form invoice note, reference or address.
export function buyerDetails(b:Body){
  return {
    salesOrder:b.salesOrder,ink:b.ink,typeface:b.typeface,spacing:b.spacing,signer:b.signer,replacementOf:b.replacementOf,customerOrder:b.customerOrder,deliveryTerms:b.deliveryTerms,paymentTerms:b.paymentTerms,footer:b.footer,
    lines:b.lines.map(({name,description,unit,quantity,price,discount})=>({name,description,unit,quantity,price,discount}))
  };
}
