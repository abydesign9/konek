"use client";
import {useEffect,useState} from "react";
import {currencies,minor,money,totals,salary} from "@/lib/books/math";
import {today,type Desk,type Doc,type Contact} from "@/lib/books/model";

export type Run=(body:Record<string,unknown>)=>Promise<void>;
export const names:Record<string,string>={customer:"Customer",supplier:"Supplier",item:"Product or service",quote:"Quotation",invoice:"Invoice",purchase:"Purchase order",expense:"Expense",payroll:"Payroll entry",settings:"Document settings",bill:"Supplier bill"};
export function Field({label,name,value="",type="text",required=false,max=120}:{label:string;name:string;value?:string;type?:string;required?:boolean;max?:number}){
  return <label>{label}<input name={name} type={type==="money"?"text":type} inputMode={type==="money"?"decimal":undefined} defaultValue={value} maxLength={max} required={required} placeholder={type==="money"?"0.00":undefined}/></label>;
}
export function Select({label,name,values,value}:{label:string;name:string;values:string[];value?:string}){
  return <label>{label}<select name={name} defaultValue={value}>{values.map(v=><option key={v}>{v}</option>)}</select></label>;
}
type Row={item:string;quantity:string;price:string;discount:string};
const blank:Row={item:"",quantity:"1",price:"",discount:""};
export function Compose({kind,data,run,cancel,busy,existing,original,revise}:{existing?:Contact;original?:Doc;revise:boolean;kind:string;data:Desk;run:Run;cancel:()=>void;busy:boolean}){
  const fixed=(v=0)=>(v/100).toFixed(2);
  const originalBody=original?.body;
  const defaults:Record<string,string>=originalBody?{
    discount:fixed(originalBody.discount),delivery:fixed(originalBody.delivery),extra:fixed(originalBody.extra),
    taxRate:fixed(originalBody.taxRate),depositFixed:fixed(originalBody.deposit),commission:fixed(originalBody.commission)
  }:{};
  const [rows,change]=useState<Row[]>(originalBody?.lines.map(l=>({item:l.item,quantity:String(l.quantity),price:fixed(l.price),discount:fixed(l.discount)}))||[blank]);
  const [currency,choose]=useState(original?.currency||"NGN");
  const [fields,set]=useState<Record<string,string>>(defaults);
  const [dirty,mark]=useState(false);
  const [error,warn]=useState("");
  const [review,preview]=useState(false);
  useEffect(()=>{
    if(!dirty)return;
    function stop(e:BeforeUnloadEvent){e.preventDefault();e.returnValue=true;}
    window.addEventListener("beforeunload",stop);return ()=>window.removeEventListener("beforeunload",stop);
  },[dirty]);
  const contact=["customer","supplier"].includes(kind),document=["quote","invoice","purchase"].includes(kind);
  const financial=document||kind==="expense"||kind==="payroll";
  const prefs=data.preferences;
  const update=(i:number,p:Partial<Row>)=>change(rows.map((r,j)=>i===j?{...r,...p}:r));
  const value=(name:string)=>minor(fields[name]||"");
  const lines=rows.map(r=>({...r,name:"",unit:"",quantity:Number(r.quantity),price:minor(r.price),discount:minor(r.discount)}));
  const charges={discount:value("discount"),delivery:value("delivery"),extra:value("extra"),taxRate:value("taxRate"),depositRate:value("depositRate"),depositFixed:value("depositFixed"),commission:value("commission")};
  const pay={base:value("base"),bonus:value("bonus"),incentive:value("incentive"),allowances:value("allowances"),deductions:value("deductions")};
  function calculation(){
    try{
      if(kind==="payroll")return "Net pay · "+money(salary(pay.base,pay.allowances,pay.bonus,pay.incentive,pay.deductions).net,currency);
      if(document){
        const t=totals(lines,charges.discount,charges.taxRate,charges.delivery,charges.extra,charges.depositRate,charges.depositFixed);
        return "Total "+money(t.total,currency)+" · Tax "+money(t.tax,currency)+" · Deposit "+money(t.deposit,currency);
      }
      return "";
    }catch{return "Check amounts, percentages and discounts.";}
  }
  const calc=calculation();
  return <form className="panel" onChange={e=>{mark(true);preview(false);set(Object.fromEntries(new FormData(e.currentTarget)) as Record<string,string>);}} onSubmit={e=>{
    e.preventDefault();warn("");
    const b=Object.fromEntries(new FormData(e.currentTarget)) as Record<string,string>;
    if(calc.startsWith("Check"))return warn(calc);
    if(financial&&!review){preview(true);return;}
    void run({...b,action:existing?"correct":contact?"contact":kind,kind,currency,...(existing?{id:existing.id,version:existing.version}:{}),...(revise?{revises:original?.id}:{}),...(document?{lines,...charges}:kind==="payroll"?pay:kind==="item"?{price:minor(b.price),minimum:Number(b.minimum||0),kind:b.type}:kind==="expense"?{amount:minor(b.amount)}:{})});
  }}>
    <div className="row"><h2>{names[kind]}</h2><button type="button" onClick={()=>{if(!dirty||confirm("Discard unsaved changes?"))cancel();}}>Close</button></div>
    {original&&<p className="alert">{revise?"Saving replaces the previous quotation and closes its link.":"This creates a separate document."} Check the new date, customer, prices and fixed deposit before saving.</p>}
    <fieldset disabled={busy}>
    <div className="fields">
      {contact&&<>
        <Field label="Name or company" name="name" value={existing?.name} required/>
        <Field label="Contact person" name="person" value={existing?.details.person}/><Field label="Email" name="email" value={existing?.details.email} type="email"/>
        <Field label="Phone" name="phone" value={existing?.details.phone} type="tel"/><Field label="WhatsApp" name="whatsapp" value={existing?.details.whatsapp} type="tel"/>
        <Field label="Billing address" name="address" value={existing?.details.address} max={200}/><Field label="Delivery address" name="delivery" value={existing?.details.delivery} max={200}/>
        <Field label="City" name="city" value={existing?.details.city}/><Field label="State" name="state" value={existing?.details.state}/><Field label="Country" name="country" value={existing?.details.country}/>
        <Field label="Category" name="category" value={existing?.details.category}/><Field label="Tags" name="tags" value={existing?.details.tags}/><Field label="Payment terms" name="terms" value={existing?.details.terms}/>
      </>}
      {kind==="item"&&<>
        <Field label="Item name" name="name" required/><Field label="SKU or code" name="sku" required max={48}/>
        <Select label="Type" name="type" values={["service","order","stock"]}/>
        <Field label="Unit" name="unit" value="each" max={24} required/><Field label="Unit price" type="money" name="price" required/>
        <Field label="Low stock level" name="minimum" type="number"/>
      </>}
      {kind==="settings"&&<>
        <Field label="Invoice prefix" name="prefix" required value={prefs.prefix||"INV"} max={10}/>
        <Select label="Template" name="template" values={["Classic","Modern","Minimal"]} value={prefs.template}/>
        <Select label="Accent" name="accent" values={["Indigo","Emerald","Navy"]} value={prefs.accent}/>
        <Field label="Address and contact" name="address" value={prefs.address} max={240}/>
        <Select label="Approval policy" name="approval" values={["Independent","Owner operated"]} value={prefs.approval}/>
      </>}
      {(financial||kind==="item")&&<label>Currency<select value={currency} onChange={e=>{choose(e.target.value);change([blank]);}}>{currencies.map(c=><option key={c}>{c}</option>)}</select></label>}
      {document&&<label>{kind==="purchase"?"Supplier":"Customer"}<select name="contact" defaultValue={original?.contact} required><option value="">Choose a contact</option>
        {data.contacts.filter(c=>!c.archived&&c.kind===(kind==="purchase"?"supplier":"customer")).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
      {kind==="expense"&&<><Field label="Payee" name="name" required/><Field label="Amount" type="money" name="amount" required/>
        <Select label="Expense category" name="category" values={["Operating","Delivery","Direct cost","Reimbursement","Capital","Other"]}/></>}
      {kind==="payroll"&&<>
        <label>Employee<select name="employee" required><option value="">Choose an employee</option>{data.employees.map(e=><option key={e.id} value={e.id}>{e.full_name}</option>)}</select></label>
        <Field label="Pay period" name="period" type="month" required/>
        {Object.keys(pay).map(k=><Field key={k} name={k} type="money" label={k==="incentive"?"Commission":k[0].toUpperCase()+k.slice(1)}/>)}
      </>}
      {financial&&<>
        <Field label={kind==="quote"?"Expiry date":"Due date"} name="due" type="date" value={today()} required/>
        <Field label="Branch" name="branch" value={original?.branch}/><Field label="Project" name="project" value={original?.project}/>
        <Field label="Reference" name="reference" required={kind==="expense"}/>
      </>}
    </div>
    {document&&<>
      <h3>Items</h3><p className="muted">Choose records in {currency}. Add each item once. For stock purchases, apply discounts per line and record delivery costs separately.</p>
      {rows.map((r,i)=><div className="line" key={i}>
        <label>Item<select required value={r.item} onChange={e=>{const item=data.items.find(x=>x.id===e.target.value);update(i,{item:e.target.value,price:item?(item.price/100).toFixed(2):""});}}>
          <option value="">Choose an item</option>{data.items.filter(x=>x.currency===currency).map(x=><option key={x.id} value={x.id}>{x.name} · {x.sku}</option>)}
        </select></label>
        <label>Quantity<input required type="number" min="1" value={r.quantity} onChange={e=>update(i,{quantity:e.target.value})}/></label>
        <label>Unit price<input required inputMode="decimal" value={r.price} onChange={e=>update(i,{price:e.target.value})}/></label>
        <label>Discount<input inputMode="decimal" value={r.discount} placeholder="0.00" onChange={e=>update(i,{discount:e.target.value})}/></label>
        <button type="button" disabled={rows.length===1} onClick={()=>{change(rows.filter((_,j)=>i!==j));preview(false);}}>Remove</button>
      </div>)}
      <button type="button" disabled={rows.length>=50} onClick={()=>{change([...rows,blank]);preview(false);}}>Add line</button>
      <div className="fields">
        {Object.entries({discount:"Overall discount",delivery:"Delivery charge",extra:"Other charges",taxRate:"Tax (%)",depositRate:"Deposit (%)",depositFixed:"Fixed deposit",commission:"Commission (%)"}).filter(([k])=>kind!=="purchase"||k==="taxRate").map(([k,label])=><Field key={k} name={k} value={defaults[k]} label={label} type="money"/>)}
        {kind!=="purchase"&&<Field label="Salesperson" name="agent" value={originalBody?.agent}/>}
      </div>
    </>}
    {(document||kind==="settings")&&<label>Terms and payment instructions<textarea name="terms" maxLength={600} defaultValue={originalBody?.terms??prefs.terms}/></label>}
    {kind!=="settings"&&<label>Notes<textarea name="notes" defaultValue={existing?.details.notes??originalBody?.notes} maxLength={500}/></label>}
    <p className="my-3 muted">{kind==="settings"?"Owner operated allows the owner to approve their own entries. Independent requires another reviewer.":kind==="payroll"?"Enter reviewed deductions. No statutory rates are assumed. This creates a pay record only.":kind==="item"?"Stock tracks quantities. Order items are sourced after sale. Services need no stock.":"Recording a document never moves money."}</p>
    {calc&&<p className="my-3 font-semibold" aria-live="polite">{calc}</p>}
    {error&&<p role="alert" className="alert">{error}</p>}
    {review&&<p className="mb-3">Check the details above. Saved financial records cannot be overwritten.</p>}
    <button className="primary">{busy?"Saving…":review?"Confirm and save":financial?"Review details":"Save"}</button>
    </fieldset>
  </form>;
}
