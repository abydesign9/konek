import {cashier,editor,today,type Desk,type Doc} from "@/lib/books/model";
import {orderResult} from "@/lib/books/report";
import {outstanding} from "@/lib/books/balances";
import {minor,money} from "@/lib/books/math";
import {Field,type Run} from "./Compose";

type Props={data:Desk;d:Doc;run:Run;open:(id:string)=>void};
export function OrderPanel({data,d,run,open}:Props){
 const edit=data.plan==="standard"&&editor(data.role);
 const cash=edit&&cashier(data.role);
 const format=(n:number)=>money(n,d.currency);
 const invoice=data.documents.find(x=>x.kind==="invoice"&&x.source===d.id);
 const purchases=data.documents.filter(x=>x.kind==="purchase"&&x.order_id===d.id);
 const active=purchases.filter(x=>!["rejected","cancelled"].includes(x.state));
 const ordered=active.reduce((n,x)=>n+x.total,0);
 const paid=invoice?.paid??0;
 const closed=["completed","cancelled","returned"].includes(d.state);
 const settlement=!invoice?"Not invoiced":invoice.disputed?"Disputed":!outstanding(invoice)?"Settled":paid<d.body.deposit?"Awaiting deposit":
   d.body.deposit?"Deposit received":paid?"Partly paid":"Unpaid";
 const stages:Record<string,[string,string]>={draft:["confirmed","Confirm order"],confirmed:["processing","Start processing"],
  procurement:["processing","Start processing"],processing:["ready","Ready for delivery"],ready:["completed","Complete order"]};
 const step=stages[d.state];
 const ready=d.state!=="processing"||active.every(x=>x.delivery==="received");
 const next=(state:string,label:string)=>{
   const reason=state==="cancelled"?prompt("Why cancel this order?"):undefined;
   if(state==="cancelled"?!reason?.trim():!confirm(label+" · "+d.number+"?"))return;
   void run({action:"orderStage",id:d.id,expectedState:d.state,next:state,reason});
 };
 const delivered=invoice&&invoice.delivery==="delivered";
 const result=orderResult(data,d);
 return <section className="panel order-panel no-print">
   <div className="row"><div><p className="eyebrow">Sales order · {d.number}</p><h2>{d.body.contact}</h2></div><span className="pill">{d.state==="ready"?"Ready for delivery":d.state}</span></div>
   <div className="order-facts">
     <div><small>Order value</small><strong>{format(d.total)}</strong></div>
     <div><small>{settlement}</small><strong>{format(paid)}</strong></div>
     <div><small>Supplier orders</small><strong>{format(ordered)}</strong></div>
   </div>
   <p className="muted">Expected delivery · {d.due}{d.branch?" · "+d.branch:""}{d.project?" · "+d.project:""}</p>
   {d.body.agent&&<p className="muted">Salesperson · {d.body.agent}</p>}
   <div className="entry row"><strong>Customer invoice</strong>
    {invoice?<button onClick={()=>open(invoice.id)}>{invoice.number} · {invoice.delivery}</button>:<span>None issued</span>}</div>
   {invoice&&<div className="row"><span>Outstanding</span><strong>{format(outstanding(invoice))}</strong></div>}
   {purchases.map(po=><div className="entry row" key={po.id}><span>{po.body.contact} · {po.state}</span>
    <button onClick={()=>open(po.id)}>{po.number} · {po.delivery}</button></div>)}
   {result.expenses.map(x=><div key={x.id} className="entry row"><span>{x.body.category} · {x.state==="issued"?"approved":x.state}</span>
     <button onClick={()=>open(x.id)}>{x.number} · {format(x.total)}</button></div>)}
   {delivered&&<div className="entry"><h3>Order profitability</h3>
     <p>Sales before tax · {format(result.revenue)}</p>
     <p>Stock and supplier costs · {format(result.stock+result.services)}</p>
     <p>Approved direct expenses · {format(result.direct)}</p>
     <p><strong>Gross profit · {format(result.gross)}{result.revenue?" · "+(100*result.gross/result.revenue).toFixed(1)+"%":""}</strong></p>
     <p>Earned commission · {format(result.earned)}</p>
     <p><strong>After commission · {format(result.contribution)}</strong></p>
     <p className="muted">Includes approved linked costs only. Review returns separately for any credit or refund.</p></div>}
   {!closed&&edit&&<>
    {!invoice&&d.state!=="draft"&&<form className="entry bar" onSubmit={e=>{
      e.preventDefault();if(confirm("Issue one invoice for "+format(d.total)+"?"))void run({action:"billOrder",id:d.id,expectedState:d.state,due:new FormData(e.currentTarget).get("due")});
    }}><Field label="Payment due" name="due" type="date" value={d.due>=today()?d.due:today()} required/><button className="primary">Invoice order</button></form>}
    <div className="bar mt-3">
     {step&&(d.state!=="ready"||cash&&delivered&&!invoice.disputed&&!outstanding(invoice))&&<button className="primary" disabled={!ready} onClick={()=>next(step[0],step[1])}>{step[1]}</button>}
     {d.state==="confirmed"&&<button onClick={()=>next("procurement","Begin procurement")}>Begin procurement</button>}
     {!invoice&&!active.length&&!result.expenses.length&&<button onClick={()=>next("cancelled","Cancel order")}>Cancel order</button>}
    </div>
    {!ready&&<p>Receive all open purchases before marking this order ready.</p>}
    {["confirmed","processing","procurement"].includes(d.state)&&<p className="muted mt-3">To source items, select this order when creating a purchase order in Purchases.</p>}
    {d.state==="ready"&&invoice&&<p className="muted mt-3">Record deliveries on {invoice.number}. Settle the balance before completing this order.</p>}
   </>}
   {d.cancelled_reason&&<p>Cancelled · {d.cancelled_reason}</p>}
 </section>;
}

export function FulfilmentPanel({data,d,run,open}:Props){
 const purchase=d.kind==="purchase",edit=data.plan==="standard"&&editor(data.role),cash=edit&&cashier(data.role);
 const order=data.documents.find(x=>x.kind==="order"&&x.id===(purchase?d.order_id:d.source));
 const events=(data.fulfilments??[]).filter(x=>x.document===d.id);
 const isDone=d.delivery===(purchase?"received":"delivered");
 const needsStock=!purchase&&d.delivery==="open"&&d.body.lines.some(l=>data.items.some(i=>i.id===l.item&&i.kind==="stock"));
 const canMove=purchase||!order||order.state==="ready";
 const invoice=data.documents.find(x=>x.kind==="bill"&&x.state!=="rejected"&&x.source===d.id);
 if(!order&&!events.length&&isDone)return null;
 const hasReturn=events.some(e=>e.kind==="customer_return"||e.kind==="supplier_return"&&!data.operations?.returns.some(r=>r.movement===e.request));
 return <section className="panel no-print">
   <div className="row"><h3>{purchase?"Goods received":"Delivery progress"}</h3>
   {order&&<button onClick={()=>open(order.id)}>{order.number} · {order.state}</button>}</div>
   {needsStock&&<p className="muted">Reserve stock before recording the first dispatch.</p>}
   {!canMove&&!isDone&&<p className="muted">Mark the sales order ready for delivery first.</p>}
   {d.body.lines.map(line=>{
     const rows=events.filter(r=>r.item===line.item);
     const moved=rows.filter(x=>x.kind==="receipt"||x.kind==="dispatch").reduce((n,x)=>n+x.quantity,0);
     const returned=rows.reduce((n,x)=>n+(x.kind.endsWith("return")?x.quantity:0),0);
     const limit=isDone?moved-returned:line.quantity-moved;
     const kind=purchase?(isDone?"supplier_return":"receipt"):(isDone?"customer_return":"dispatch");
     const label=isDone?"Record return":purchase?"Receive units":"Dispatch units";
     return <div className="entry" key={line.item}>
       <div className="row"><b>{line.name}</b><span>{moved} of {line.quantity} {line.unit}{returned?" · "+returned+" returned":""}</span></div>
       <progress className="order-progress" value={moved} max={line.quantity}/>
       {edit&&!d.disputed&&limit>0&&(isDone?cash:canMove&&!needsStock)&&<form className="bar" onSubmit={e=>{
         e.preventDefault();const f=new FormData(e.currentTarget);
         if(confirm(label+" · "+f.get("quantity")+" "+line.unit+"? This does not move money."))void run({
           action:"fulfil",id:d.id,item:line.item,kind,quantity:Number(f.get("quantity")),reference:f.get("reference"),expected:isDone?returned:moved});
       }}>
         <label>Quantity<input name="quantity" type="number" min="1" max={limit} defaultValue={limit} required/></label>
         <Field label="Movement reference" name="reference" max={100} required/>
         <button className="primary">{label}</button>
       </form>}
       {rows.map(x=><p className="muted" key={x.kind+x.reference}>{x.created_at.slice(0,10)} · {x.kind.replace("_"," ")} · {x.quantity} · {x.reference}</p>)}
     </div>;
   })}
   {hasReturn&&<p className="alert">Physical returns are recorded separately. Review credits, refunds and any supplier balance before settlement.</p>}
   {purchase&&(order||d.body.matched)&&isDone&&!invoice&&edit&&!hasReturn&&<form className="entry" onSubmit={e=>{
     e.preventDefault();const f=new FormData(e.currentTarget);
     void run({action:"bill",id:d.id,due:f.get("due"),supplierTotal:minor(String(f.get("supplierTotal"))),supplierReference:f.get("supplierReference")});
   }}><h3>Match supplier invoice</h3><p>All quantities received · Expected {money(d.total,d.currency)}</p>
     <div className="fields"><Field label="Supplier invoice number" name="supplierReference" max={100} required/>
     <Field label="Supplier total" name="supplierTotal" type="money" required/><Field label="Due date" name="due" type="date" required/></div>
     <button className="primary">Match and create bill</button>
   </form>}
 </section>;
}
