"use client";
import {lineAmount} from "@/lib/books/invoiceReview";
import {invoiceLayouts} from "@/lib/books/model";
import {Layouts} from "./Layouts";
import {categories} from "@/lib/books/workflows";
import {Branding} from "./Branding";
import {useEffect,useState} from "react";
import {currencies,minor,money,totals,salary} from "@/lib/books/math";
import {today,type Contact,type Doc,type Desk} from "@/lib/books/model";

function moneyOrHint(amount:number|null,currency:string){
 return amount===null?"Check quantity, price and discount":money(amount,currency);
}
export type Run=(body:Record<string,unknown>)=>Promise<void>;
export const names:Record<string,string>={customer:"Customer",supplier:"Supplier",item:"Product or service",quote:"Quotation",invoice:"Invoice",order:"Sales order",purchase:"Purchase order",expense:"Expense",payroll:"Payroll entry",settings:"Document settings",bill:"Supplier bill"};
export function Field({label,name,value="",type="text",required=false,max=120}:{label:string;name:string;value?:string;type?:string;required?:boolean;max?:number}){
  return <label>{label}<input name={name} type={type==="money"?"text":type} inputMode={type==="money"?"decimal":undefined} defaultValue={value} maxLength={max} required={required} placeholder={type==="money"?"0.00":undefined}/></label>;
}
export function Select({label,name,values,value}:{label:string;name:string;values:string[];value?:string}){
  return <label>{label}<select name={name} defaultValue={value}>{values.map(v=><option key={v}>{v}</option>)}</select></label>;
}
type Row={title?:string;description:string;item:string;quantity:string;price:string;discount:string};
const blank:Row={description:"",item:"",quantity:"1",price:"",discount:""};
export function Compose({refresh,initialLayout,kind,data,run,cancel,busy,selected,original,revise,replace}:{refresh:()=>void;initialLayout?:string;replace?:boolean;original?:Doc;revise?:boolean;selected?:Contact;kind:string;data:Desk;run:Run;cancel:()=>void;busy:boolean}){
  const [saved,setSaved]=useState(Boolean(original||selected));
  const typing=kind==="invoice"&&!original&&!saved;
  const prior=original?.body;
  const expenseDraft=kind==="expense"&&original?.kind==="expense"&&original.state==="draft"?original:undefined;
  const draft=kind==="invoice"&&original?.kind==="invoice"&&original.state==="draft";
  const format=(value:number)=>(value/100).toFixed(2);
  const [rows,change]=useState<Row[]>(()=>prior?prior.lines.map(l=>({description:l.description??"",item:l.item,quantity:String(l.quantity),price:format(l.price),discount:format(l.discount)})):[blank]);
  const editing=selected&&kind===selected.kind?selected:undefined;
  const profile=editing?.details??{};
  const [currency,choose]=useState(original?.currency||selected?.details.preferredCurrency||"NGN");
  const splitUnits=Array.from(new Set((data.operations?.oversight?.units||[]).filter(x=>!x.archived&&["Department","Cost centre"].includes(x.kind)).map(x=>x.name)));
  const savedAllocations=new Map(expenseDraft?.body.allocations?.map(row=>[row.name,row.amount]));
  const retiredAllocations=[...savedAllocations.keys()].filter(name=>!splitUnits.includes(name));
  const [fields,set]=useState<Record<string,string>>(():Record<string,string>=>expenseDraft?{
    split:"on",amount:format(expenseDraft.total),category:expenseDraft.body.category??"Operating",orderId:expenseDraft.body.expenseDraft?.orderId??"",
    ...Object.fromEntries(splitUnits.map((name,i)=>["split"+i,format(savedAllocations.get(name)??0)]))
  }:prior?{
    salespersonId:prior.salespersonId??"",discount:format(prior.discount),taxRate:format(prior.taxRate),commission:format(prior.commission),
    delivery:format(prior.delivery),extra:format(prior.extra),depositFixed:format(prior.deposit)
  }:{});
  const [layout,selectLayout]=useState(prior?.layout||initialLayout||"");
  const [design,style]=useState({ink:data.preferences.ink||"#5144dc",typeface:prior?.typeface||data.preferences.typeface||"Sans",spacing:prior?.spacing||data.preferences.spacing||"Comfortable"});
  const [preset,namePreset]=useState("");
  const [templates,saveTemplates]=useState<Record<string,{design:typeof design;layout:string}>>({});
  const keyForTemplates=()=>"invoice-designs:"+data.actor+":"+documentRoot();
  function documentRoot(){return window.document.querySelector<HTMLElement>("[data-business-scope]")?.dataset.businessScope||"";}
  const [dirty,mark]=useState(false);
  const [error,warn]=useState("");
  const [review,preview]=useState(false);
  useEffect(()=>{if(review)window.document.getElementById("confirm-document")?.focus();},[review]);
  useEffect(()=>{
    if(!dirty)return;
    function stop(e:BeforeUnloadEvent){e.preventDefault();e.returnValue=true;}
    window.addEventListener("beforeunload",stop);return ()=>window.removeEventListener("beforeunload",stop);
  },[dirty]);
  const contact=["customer","supplier"].includes(kind),document=["quote","invoice","order","purchase"].includes(kind);
  const financial=document||kind==="expense"||kind==="payroll";
  const prefs:Record<string,string>=kind==="invoice"?{...data.preferences,...design}:data.preferences;
  const update=(i:number,p:Partial<Row>)=>change(rows.map((r,j)=>i===j?{...r,...p}:r));
  const value=(name:string)=>minor(fields[name]||"");
  const lines=rows.map(r=>({...r,name:r.title??"",unit:"",quantity:Number(r.quantity),price:minor(r.price),discount:minor(r.discount)}));
  function moveLine(index:number,delta:number){
    const next=rows.slice();
    const [row]=next.splice(index,1);
    next.splice(index+delta,0,row);
    change(next);mark(true);preview(false);
  }
  const charges={discount:value("discount"),delivery:value("delivery"),extra:value("extra"),taxRate:value("taxRate"),depositRate:value("depositRate"),depositFixed:value("depositFixed"),commission:value("commission")};
  const pay={base:value("base"),bonus:value("bonus"),incentive:value("incentive"),allowances:value("allowances"),deductions:value("deductions")};
  function calculation():{label:string;summary?:ReturnType<typeof totals>}{
    try{
      if(kind==="payroll")return {label:"Net pay · "+money(salary(pay.base,pay.allowances,pay.bonus,pay.incentive,pay.deductions).net,currency)};
      if(document){
        const t=totals(lines,charges.discount,charges.taxRate,charges.delivery,charges.extra,charges.depositRate,charges.depositFixed);
        return {summary:t,label:"Total "+money(t.total,currency)+" · Tax "+money(t.tax,currency)+" · Deposit "+money(t.deposit,currency)};
      }
      return {label:""};
    }catch{return {label:"Check amounts, percentages and discounts."};}
  }
  const allocations=(values:Record<string,string>)=>splitUnits.map((name,i)=>({name,amount:minor(values["split"+i]||"")})).filter(x=>x.amount!==0);
  const remaining=value("amount")-allocations(fields).reduce((n,x)=>n+x.amount,0);
  const {label:calc,summary}=calculation();
  const previewTotal=summary?.total;
  const customer=typing?{name:fields.customerName}:data.contacts.find(c=>c.id===(fields.contact??original?.contact??selected?.id));
  const logo=data.logos?.[prefs.logo];
  const showPreview=document&&kind!=="purchase";
  return <div className={showPreview?"rv-studio":"rv-editor"}><form className="panel" onChange={e=>{mark(true);preview(false);set(Object.fromEntries(new FormData(e.currentTarget)) as Record<string,string>);}} onSubmit={e=>{
    e.preventDefault();warn("");
    const b=Object.fromEntries(new FormData(e.currentTarget)) as Record<string,string>;
    const saveExpense=(e.nativeEvent as SubmitEvent).submitter?.getAttribute("value")==="saveExpenseDraft";
    if(!saveExpense&&b.split&&(allocations(b).length<2||allocations(b).some(x=>x.amount<1)||allocations(b).reduce((n,x)=>n+x.amount,0)!==minor(b.amount)))return warn("Fully allocate the amount across at least two units.");
    if(b.preparingLogo)return warn("Wait for the logo to finish loading.");
    if(calc.startsWith("Check"))return warn(calc);
    const saveDraft=draft||(e.nativeEvent as SubmitEvent).submitter?.getAttribute("value")==="saveDraft";
    if(financial&&!saveDraft&&!saveExpense&&!review){preview(true);return;}
    void run({...b,...(kind==="invoice"?design:{}),...(kind==="purchase"?{matched:true,saveOnly:b.saveOnly==="on"}:kind==="expense"?{monthly:b.monthly==="on"}:kind==="item"?{alternatives:new FormData(e.currentTarget).getAll("alternatives")}:{ }),...((revise||replace)&&original?{id:original.id,expectedState:original.state,contact:original.contact}:{}),...(draft?{id:original.id,revision:original.draft_revision}:expenseDraft?{id:expenseDraft.id,revision:expenseDraft.draft_revision}:{}),action:saveExpense?"saveExpenseDraft":saveDraft?"saveDraft":replace?"replaceInvoice":revise?"reviseQuote":editing?"editContact":contact?"contact":kind,kind,currency,...(editing?{id:editing.id,revision:editing.revision}:{}),...(document?{lines,...charges}:kind==="payroll"?pay:kind==="item"?{price:minor(b.price),cost:minor(b.cost),minimum:Number(b.minimum||0),kind:b.type}:kind==="expense"?{amount:minor(b.amount),allocations:b.split?allocations(b):undefined}:{})});
  }}>
    <div className="row"><h2>{editing&&"Edit "}{names[kind]}</h2><button type="button" onClick={()=>{if(!dirty||confirm("Discard unsaved changes?"))cancel();}}>Close</button></div>
    {kind==="invoice"&&<div className="invoice-progress"><strong>1 · Invoice details</strong><span/><strong aria-current={review?"step":undefined}>2 · Review</strong></div>}
    {showPreview&&<div className="rv-actions mb-4"><a className="rv-ctl" href="#draft-view">Live preview ↓</a>
      {data.role==="owner"&&<a className="rv-ctl" href="/business/books?view=Preferences&new=settings" target="_blank" rel="noopener noreferrer">Logo &amp; colours ↗</a>}</div>}
    {kind==="invoice"&&<section className="entry"><h3>Template</h3>
     <div className="grid grid-cols-2 gap-2 my-3 lg:grid-cols-4">{invoiceLayouts.slice(0,4).map((x,i)=><button key={x} type="button" aria-pressed={(layout||invoiceLayouts[0])===x} onClick={()=>{selectLayout(x);mark(true);preview(false);}}>
      <span className="block rounded-md bg-white p-2 mb-2"><span className="block mb-2" style={{height:i===2?2:i===3?14:8,background:design.ink,borderRadius:i===1?8:0}}/><span className="block h-3 border-y border-slate-200"/></span>{x}</button>)}</div>
    </section>}
    {kind==="invoice"&&<details className="entry">
      <summary>Invoice layout · {layout||prefs.template||"Classic"}</summary>
      <p className="muted">Choose a print layout for this business copy. The amount and payment terms stay the same.</p>
      {layout&&<input type="hidden" name="layout" value={layout}/>}
      <Layouts brand={data.brand} currency={currency} selected={layout} ink={prefs.ink} customer={customer?.name}
        lines={lines.map(l=>({...l,name:l.name||data.items.find(i=>i.id===l.item)?.name||""}))} total={previewTotal}
        onChoose={label=>{selectLayout(label);mark(true);preview(false);}}/>
    </details>}
    {showPreview&&<><h3>Customer &amp; dates</h3>
      {!revise&&!replace&&<div className="rv-actions mb-4">
       <a className="rv-ctl" href="/business/books?view=Contacts&new=customer" target="_blank" rel="noopener noreferrer">Add customer ↗</a>
       <button type="button" onClick={refresh}>Refresh contacts &amp; branding</button>
      </div>}</>}
    {replace&&original&&<div className="panel">
      <h3>Replace {original.number}</h3><p>The original stays in the history. Saving ends its payment link and reminders. Check all corrected amounts before issuing a new number.</p>
      <Field label="Reason for replacement · internal" name="reason" max={300} required/>
    </div>}
    {original&&!replace&&<p role="note" className="my-3">{revise?
      "Saving a revision withdraws any outstanding offer and invalidates its private link. The original stays in the history.":
      "This copy will have its own number and decision. The original stays unchanged."} Source · {original.number}. Check the new expiry and the deposit, copied as a fixed amount.</p>}
    <fieldset disabled={busy}>
    <div className="fields">
      {contact&&<>
        <Field label="Name or company" name="name" required value={editing?.name}/>
        <Select label="Contact type" name="type" values={["","Individual","Company"]} value={profile.type}/>
        <Select label="Preferred currency" name="preferredCurrency" values={["",...currencies]} value={profile.preferredCurrency}/>
        {Object.entries({companyName:"Company name",person:"Contact person",email:"Email",phone:"Phone",whatsapp:"WhatsApp",
          address:"Billing address",delivery:"Delivery address",city:"City",state:"State",country:"Country",category:"Category",tags:"Tags",terms:"Payment terms"})
          .map(([name,label])=><Field key={name} name={name} label={label} value={profile[name]} max={200}
            type={name==="email"?"email":["phone","whatsapp"].includes(name)?"tel":"text"}/>)}
        {kind==="customer"&&<label>Assigned employee<select name="assignedEmployee" defaultValue={editing?.assigned_employee||""}>
          <option value="">Unassigned</option>
          {editing?.assigned_employee&&!data.assignees?.some(e=>e.id===editing.assigned_employee)&&<option value={editing.assigned_employee}>Inactive · reassign</option>}
          {data.assignees?.map(e=><option key={e.id} value={e.id}>{e.full_name}</option>)}
        </select></label>}
        {editing&&<p>Changes apply to this contact. Previously issued documents keep their original details.</p>}
      </>}
      {kind==="item"&&<>
        <Field label="Item name" name="name" required/><Field label="SKU or code" name="sku" required max={48}/>
        <Select label="Type" name="type" values={["service","order","stock"]}/>
        <Field label="Unit" name="unit" value="each" max={24} required/><Field label="Unit price" type="money" name="price" required/>
        <Field label="Category" name="category"/><Field label="Barcode (optional)" name="barcode" max={64}/>
        <Field label="Description" name="description" max={300}/><Field label="Tax category" name="taxCategory"/>
        <Field label="Estimated unit cost" name="cost" type="money"/>
        <label>Preferred supplier<select name="supplier"><option value="">None</option>
          {data.contacts.filter(c=>c.kind==="supplier"&&!c.archived).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>Alternative suppliers<select name="alternatives" multiple>{data.contacts.filter(c=>c.kind==="supplier"&&!c.archived).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        <Field label="Low stock level" name="minimum" type="number"/>
      </>}
      {kind==="settings"&&<>
        <Field label="Invoice prefix" name="prefix" required value={prefs.prefix||"INV"} max={10}/>
        <Select label="Template" name="template" values={["Classic","Modern","Minimal"]} value={prefs.template}/>
        <Select label="Accent" name="accent" values={["Indigo","Emerald","Navy"]} value={prefs.accent}/>
        <Field label="Address and contact" name="address" value={prefs.address} max={240}/>
        <Field label="Customer document footer" name="footer" value={prefs.footer} max={180}/>
        <Select label="Approval policy" name="approval" values={data.independentOnly?["Independent"]:["Independent","Owner operated"]} value={prefs.approval}/>
      </>}
      {(financial||kind==="item")&&<label>Currency<select disabled={revise||replace} value={currency} onChange={e=>{choose(e.target.value);change([blank]);}}>{currencies.map(c=><option key={c}>{c}</option>)}</select></label>}
      {kind==="invoice"&&!original&&<button type="button" onClick={()=>{setSaved(!saved);preview(false);}}>{saved?"Enter customer details":"Use saved customer"}</button>}
      {typing&&<>
        <label>Customer name<input name="customerName" maxLength={100} required defaultValue={fields.customerName}/></label>
        <label>Email (optional)<input type="email" name="customerEmail" defaultValue={fields.customerEmail}/></label>
        <label>Phone (optional)<input type="tel" name="customerPhone" defaultValue={fields.customerPhone}/></label>
      </>}
      {document&&!typing&&<label>{kind==="purchase"?"Supplier":"Customer"}<select name="contact" required disabled={revise||replace} defaultValue={original?.contact||selected?.id||""}><option value="">Choose a contact</option>
        {data.contacts.filter(c=>!c.archived&&c.kind===(kind==="purchase"?"supplier":"customer")).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
      {kind==="purchase"&&<><Field name="location" label="Delivery location" max={200}/><Field name="paymentTerms" label="Supplier payment terms" max={200}/>
       <label><input type="checkbox" name="saveOnly"/>Save a draft before approval</label></>}
      {kind==="purchase"&&<label>Customer order (optional)<select name="orderId" key={currency}>
        <option value="">Independent purchase</option>
        {data.documents.filter(x=>x.kind==="order"&&x.currency===currency&&["confirmed","procurement","processing"].includes(x.state)).map(x=>
          <option key={x.id} value={x.id}>{x.number} · {x.body.contact}</option>)}
      </select></label>}
      {kind==="expense"&&<><Field label="Payee" name="name" value={expenseDraft?.body.contact} required/><Field label="Amount" type="money" name="amount" value={expenseDraft?format(expenseDraft.total):undefined} required/>
        <Select label="Expense category" name="category" values={data.operations?.categories??categories} value={expenseDraft?.body.category??"Operating"}/>
        <Field label="Expense date" name="expenseDate" type="date" value={expenseDraft?.body.expenseDate??today()} required/>
        {(splitUnits.length>=2||expenseDraft)&&<label><input name="split" type="checkbox" defaultChecked={!!expenseDraft}/> Split across departments or cost centres</label>}
        {fields.split?<div className="entry">{splitUnits.map((name,i)=><Field key={name} name={"split"+i} label={name} type="money" value={savedAllocations.has(name)?format(savedAllocations.get(name)!):undefined}/>)}
        {retiredAllocations.length>0&&<p className="alert">Reallocate amounts from inactive units · {retiredAllocations.join(", ")}</p>}
        <strong role="status">{remaining<0?"Overallocated":"Unallocated"} · {money(Math.abs(remaining),currency)}</strong></div>:<label>Department<input name="department" list="books-departments" maxLength={80}/><datalist id="books-departments">
        {data.operations?.oversight?.units.filter(x=>x.kind==="Department"&&!x.archived).map(x=><option value={x.name} key={x.id}/>)}</datalist></label>}<Field label="Tax treatment" name="taxTreatment" max={100} value={expenseDraft?.body.taxTreatment}/>
        <Select label="Payment method" name="method" values={["Other","Cash","Card","Wallet","Bank transfer"]} value={expenseDraft?.body.method}/>
        <Field label="Related transaction reference" name="originRef" value={expenseDraft?.origin_ref??undefined}/>
        <label>Supplier<select name="vendor" defaultValue={expenseDraft?.body.vendor}><option value="">No supplier</option>{data.contacts.filter(x=>x.kind==="supplier"&&!x.archived).map(x=><option value={x.id} key={x.id}>{x.name}</option>)}</select></label>
        <label>Employee<select name="employee" defaultValue={expenseDraft?.body.employee} required={fields.category==="Reimbursement"}><option value="">Select employee</option>{data.assignees.map(x=><option key={x.id} value={x.id}>{x.full_name}</option>)}</select></label>
        {fields.category==="Reimbursement"?<p>Attach your receipt to the saved request for manager and finance review.</p>:!fields.orderId&&<label><input type="checkbox" name="monthly" defaultChecked={expenseDraft?.body.expenseDraft?.monthly}/>Repeat monthly for approval</label>}
        {["Delivery","Direct cost"].includes(fields.category)&&<label>Charge to order (optional)<select name="orderId" key={currency} defaultValue={expenseDraft?.body.expenseDraft?.orderId}>
          <option value="">No order</option>
          {data.documents.filter(x=>x.kind==="order"&&x.currency===currency&&["confirmed","procurement","processing","ready","completed"].includes(x.state)).map(x=>
            <option key={x.id} value={x.id}>{x.number} · {x.body.contact}</option>)}
        </select><small>Linked expenses use the order’s branch and project.</small></label>}</>}
      {kind==="payroll"&&<>
        <label>Employee<select name="employee" required><option value="">Choose an employee</option>{data.employees.map(e=><option key={e.id} value={e.id}>{e.full_name}</option>)}</select></label>
        <Field label="Pay period" name="period" type="month" required/>
        {Object.keys(pay).map(k=><Field key={k} name={k} type="money" label={k==="incentive"?"Commission":k[0].toUpperCase()+k.slice(1)}/>)}
      </>}
      {financial&&<>
        <Field label={kind==="quote"?"Expiry date":kind==="order"?"Expected delivery":"Due date"} name="due" type="date" value={expenseDraft?.due??(original&&original.due>today()?original.due:today())} required/>
        <label>Branch<input name="branch" maxLength={120} list="books-branches" defaultValue={original?.branch}/><datalist id="books-branches">
        {data.operations?.oversight?.units.filter(x=>x.kind==="Branch"&&!x.archived).map(x=><option value={x.name} key={x.id}/>)}</datalist></label><label>Project<input name="project" maxLength={100} defaultValue={original?.project} list="contract-options"/></label>
        <datalist id="contract-options">{data.operations?.projects.filter(x=>x.currency===currency&&!x.closed_at).map(x=><option key={x.id} value={x.name}/>)}</datalist>
        <Field label="Reference" name="reference" value={prior?.reference} required={kind==="expense"}/>
      </>}
    </div>
    {kind==="settings"&&<Branding data={data}/>}
    {document&&<>
      <h3>Items</h3>{kind==="invoice"?<p className="muted">Type each service or choose a saved item. Prices are in {currency}. Save a draft to add attachments before issuing.</p>:<p className="muted">Choose records in {currency}. Add each item once. For stock purchases, apply discounts per line and record delivery costs separately.</p>}
      {kind!=="purchase"&&<p className="muted">Descriptions, customer order number and delivery and payment terms appear on private links.</p>}
      {rows.map((r,i)=><div key={i} className="compose-line"><div className="line">
        {kind==="invoice"?<div><label>Product or service<input required maxLength={120} value={r.title??data.items.find(x=>x.id===r.item)?.name??""} onChange={e=>update(i,{title:e.target.value,item:""})}/></label>
          <details><summary>Use saved item</summary><select aria-label="Saved item" value={r.item} onChange={e=>{
            const x=data.items.find(x=>x.id===e.target.value);
            if(x)update(i,{title:x.name,item:x.id,price:format(x.price)});
          }}><option value="">Choose an item</option>{data.items.filter(x=>x.currency===currency&&!x.archived).map(x=><option key={x.id} value={x.id}>{x.name} · {x.sku}</option>)}</select></details>
        </div>:<label>Item<select required value={r.item} onChange={e=>{const item=data.items.find(x=>x.id===e.target.value);update(i,{item:e.target.value,description:"",price:item?(item.price/100).toFixed(2):""});}}>
          <option value="">Choose an item</option>{data.items.filter(x=>x.currency===currency&&!x.archived).map(x=><option key={x.id} value={x.id}>{x.name} · {x.sku}</option>)}
        </select></label>}
        <label>Quantity<input required type="number" min="1" value={r.quantity} onChange={e=>update(i,{quantity:e.target.value})}/></label>
        <label>Unit price<input required inputMode="decimal" value={r.price} onChange={e=>update(i,{price:e.target.value})}/></label>
        <label>Discount<input inputMode="decimal" value={r.discount} placeholder="0.00" onChange={e=>update(i,{discount:e.target.value})}/></label>
        <button type="button" disabled={rows.length===1} onClick={()=>{change(rows.filter((_,j)=>i!==j));mark(true);preview(false);}}>Remove</button>
      </div>
      {kind==="invoice"&&<div className="bar">
        <strong>Line {i+1} · {moneyOrHint(lineAmount(lines[i].quantity,lines[i].price,lines[i].discount),currency)}</strong>
        {rows.length>1&&<>{[-1,1].map(delta=><button type="button" key={delta} disabled={!rows[i+delta]} aria-label={"Move line "+(i+1)+(delta<0?" up":" down")} onClick={()=>moveLine(i,delta)}>{delta<0?"Move up":"Move down"}</button>)}</>}
      </div>}
      <label>Description for line {i+1} (optional)<input value={r.description} maxLength={300}
        onChange={e=>update(i,{description:e.target.value})}/></label>
      </div>)}
      <button type="button" disabled={rows.length>=50} onClick={()=>{change([...rows,blank]);mark(true);preview(false);}}>Add line</button>
      <h3 className="mt-5">Pricing &amp; terms</h3>
      <div className="fields">
        {Object.entries({discount:"Overall discount",delivery:"Delivery charge",extra:"Other charges",taxRate:"Tax (%)",depositRate:"Deposit (%)",depositFixed:"Fixed deposit",commission:"Commission (%)"}).filter(([k])=>kind!=="purchase"||k==="taxRate"||k==="delivery").map(([k,label])=><Field key={k} name={k} label={label} value={fields[k]} type="money"/>)}
        {kind!=="purchase"&&<>
          <h3 style={{gridColumn:"1/-1"}}>Internal allocation</h3>
          <label>Salesperson<select name="salespersonId" defaultValue={prior?.salespersonId||""}>
            <option value="">No employee assigned</option>
            {data.assignees?.map(x=><option key={x.id} value={x.id}>{x.full_name}</option>)}
            {prior?.salespersonId&&!data.assignees?.some(x=>x.id===prior.salespersonId)&&<option value={prior.salespersonId}>Inactive · reassign</option>}
          </select></label>
          {!fields.salespersonId&&<Field label="Other salesperson (optional)" name="agent" value={prior?.salespersonId?"":prior?.agent}/>}
          <Field label="Customer order number" name="customerOrder" value={prior?.customerOrder} max={80}/>
        </>}
      </div>
    </>}
    {(kind==="invoice"||kind==="quote")&&<div className="fields">
      <label>Delivery terms<textarea name="deliveryTerms" maxLength={300} defaultValue={prior?.deliveryTerms}/></label>
      <label>Payment terms<textarea name="paymentTerms" maxLength={300} defaultValue={prior?.paymentTerms}/></label>
    </div>}
    {(document||kind==="settings")&&<label>Terms and payment instructions<textarea name="terms" maxLength={600} defaultValue={prior?.terms??prefs.terms}/></label>}
    {kind!=="settings"&&<label>{document?"Notes for the printed copy":"Notes"}<textarea name="notes" defaultValue={prior?.notes??profile.notes} maxLength={contact?500:600}/></label>}
    <p className="my-3 muted">{kind==="settings"?"Owner operated allows the owner to approve their own entries. Independent requires another reviewer.":kind==="payroll"?"Enter reviewed deductions. No statutory rates are assumed. This creates a pay record only.":kind==="item"?"Stock tracks quantities. Order items are sourced after sale. Services need no stock.":"Recording a document never moves money."}</p>
    {calc&&<p className="my-3 font-semibold" aria-live="polite">{calc}</p>}
    {error&&<p role="alert" className="alert">{error}</p>}
    {review&&<section tabIndex={-1} className="rv-surface my-4 scroll-mt-24" id="confirm-document">
      <h3>Review {names[kind].toLowerCase()}</h3>
      <p>{customer?.name||fields.name||data.brand} · {currency}</p>
      {fields.due&&<p>{kind==="quote"?"Valid until":"Due"} · {fields.due}</p>}
      {document&&lines.map((line,i)=><div className="rv-fee-line" key={i}>
        <span>{line.quantity} × {data.items.find(x=>x.id===line.item)?.name}</span>
        <b>{money(line.price*line.quantity-line.discount,currency)}</b>
      </div>)}
      <strong>{calc}</strong>
      {summary&&summary.deposit>0&&<p>Deposit requested · {money(summary.deposit,currency)}</p>}
      <p className="muted">Check the details before saving. No funds will move.</p>
      <button type="button" onClick={e=>{preview(false);e.currentTarget.form?.scrollIntoView({block:"start"});}}>Edit details</button>
    </section>}
    {kind==="invoice"&&<p className="muted">Save a draft to attach files before issuing. Create a private link after issuing to email the invoice.</p>}
    {kind==="invoice"&&!replace&&!draft&&<button className="mr-3" type="submit" value="saveDraft">Save as draft</button>}
    {kind==="expense"&&fields.split&&<button className="mr-3" type="submit" value="saveExpenseDraft" disabled={remaining<0}>Save expense draft</button>}
    <button className="primary" disabled={!!fields.split&&(remaining!==0||allocations(fields).length<2||allocations(fields).some(x=>x.amount<1))}>{draft?"Save draft changes":busy?"Saving…":review?(kind==="order"?"Save draft order":"Confirm and save"):showPreview?"Review document":financial?"Review details":"Save"}</button>
    </fieldset>
  </form>
   {showPreview&&<aside id="draft-view" className="rv-preview-column">
     {kind==="invoice"&&<section className="panel mb-4" onChange={()=>{mark(true);preview(false);}}>
      <h2>Customisation</h2>
      <details className="entry" onToggle={e=>{if(e.currentTarget.open)try{saveTemplates(JSON.parse(localStorage.getItem(keyForTemplates())||"{}"));}catch{warn("Browser storage unavailable.");}}}>
      <summary>My templates</summary><p>Save this layout, colour, font and spacing on this browser.</p>
      <label>Template name<input maxLength={42} value={preset} onChange={e=>namePreset(e.target.value)}/></label>
      <button type="button" disabled={!preset.trim()} onClick={()=>{
        const next={...templates,[preset.trim()]:{design,layout:layout||invoiceLayouts[0]}};
        try{localStorage.setItem(keyForTemplates(),JSON.stringify(next));saveTemplates(next);namePreset("");}catch{warn("Could not save template.");}
      }}>Save design</button>
      {Object.entries(templates).map(([name,t])=><div key={name} className="row">
        <button type="button" onClick={()=>{style(t.design);selectLayout(t.layout);mark(true);preview(false);}}>{name}</button>
        <button type="button" onClick={()=>{const next={...templates};delete next[name];try{localStorage.setItem(keyForTemplates(),JSON.stringify(next));saveTemplates(next);}catch{warn("Could not remove template.");}}}>Remove</button></div>)}
      </details><label>Font family<select value={design.typeface} onChange={e=>style({...design,typeface:e.target.value})}>{["Sans","Serif","Mono"].map(x=><option key={x}>{x}</option>)}</select></label>
      <div className="mt-3 text-sm font-semibold">Brand colour</div>
      <div className="my-3 flex gap-2 flex-wrap">{["#5144dc","#155e52","#9f1239","#1e3a8a","#23233e"].map(ink=><button type="button" key={ink} aria-label={"Colour "+ink} aria-pressed={design.ink===ink} style={{background:ink,color:"white",width:34,height:34,padding:0,borderRadius:20}} onClick={()=>{style({...design,ink});mark(true);preview(false);}}>{design.ink===ink?"✓":""}</button>)}</div>
      <label><input type="checkbox" checked={design.spacing==="Compact"} onChange={e=>style({...design,spacing:e.target.checked?"Compact":"Comfortable"})}/> Compact spacing</label>
      <div className="rv-spread mt-4"><b>Total due</b><strong>{summary?money(summary.total,currency):"—"}</strong></div>
     </section>}
     <div className="rv-head"><h2>Live preview</h2><span className="pill">Draft</span></div>
     <article data-typeface={prefs.typeface} data-spacing={prefs.spacing} className="rv-draft-paper" style={{borderColor:prefs.ink||"#5144dc"}}>
      <div className="row">{logo?<span role="img" aria-label="Company logo" className="brand-logo" style={{backgroundImage:"url(data:image/png;base64,"+logo+")"}}/>:<b className="rv-brand-tile">{data.brand.slice(0,1)}</b>}
       <div><strong>{data.brand}</strong><p>{names[kind]} · {currency}</p></div></div>
      <p className="muted">Prepared for</p><h3>{customer?.name||"Choose a customer"}</h3>
      {<p>{kind==="quote"?"Expires":kind==="order"?"Delivery":"Due"} · {fields.due||(original&&original.due>today()?original.due:today())}</p>}
      <div className="rv-draft-total">Total <strong>{summary?money(summary.total,currency):"—"}</strong></div>
      {lines.map((l,i)=><div className="rv-fee-line" key={i}>
        <div><b>{l.name||data.items.find(x=>x.id===l.item)?.name||"Item "+(i+1)}</b>
        <small>{l.description}</small><small>{l.quantity||0} × {Number.isSafeInteger(l.price)&&l.price>=0?money(l.price,currency):"—"}</small></div>
        <strong>{summary?money(l.quantity*l.price-l.discount,currency):"—"}</strong>
      </div>)}
      {summary&&<dl>{([["Subtotal",summary.subtotal],["Discount",charges.discount],["Delivery",charges.delivery],["Other charges",charges.extra],["Tax",summary.tax],["Total",summary.total],["Deposit requested",summary.deposit]] as const).map(([title,v])=><div className="row" key={title}><dt>{title}</dt><dd>{money(v,currency)}</dd></div>)}</dl>}
      {fields.customerOrder&&<p>Order · {fields.customerOrder}</p>}
      {fields.deliveryTerms&&<p>Delivery · {fields.deliveryTerms}</p>}
      {fields.paymentTerms&&<p>Payment · {fields.paymentTerms}</p>}
      <p className="muted">{fields.terms??prior?.terms??prefs.terms}</p>
      {fields.notes&&<p>{fields.notes}</p>}
      {prefs.footer&&<p className="entry">{prefs.footer}</p>}
     </article>
     <p className="muted">{kind==="invoice"?(layout||prefs.template||"Classic")+" · ":""}Final print layout available after saving.</p>
   </aside>}
  </div>;
}
