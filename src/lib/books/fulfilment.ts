import {mainStock} from "./workflows";
import type {Pool} from "pg";
import type {Doc,Item,Fulfilment} from "./model";
import {check,integer,portion} from "./math";

type Context={company:string;actor:string;request:string};
type Input={item:Item;quantity:unknown;reference:string;kind:Fulfilment["kind"];expected:unknown};
// Runs inside the Books transaction after workspace and document locks.
// Cumulative rounding ensures split receipts and returns conserve the final kobo.
export async function fulfil(db:Pick<Pool,"query">,ctx:Context,d:Doc,input:Input){
 const {company,actor,request}=ctx,{item,kind,reference}=input;
 const inbound=d.kind==="purchase",back=kind==="supplier_return"||kind==="customer_return";
 const line=d.body.lines.find(l=>l.item===item.id);
 check(line&&reference.length>0,"Choose a line and a unique movement reference.");
 check(inbound?d.state==="approved"&&(kind==="receipt"||kind==="supplier_return"):
   d.kind==="invoice"&&d.state==="issued"&&!d.disputed&&(kind==="dispatch"||kind==="customer_return"),"Review the document status.",409);
 const base=inbound?"receipt":"dispatch",undo=inbound?"supplier_return":"customer_return";
 const rows=(await db.query<Fulfilment>(`SELECT item,kind,quantity,cost::float8 FROM business_books.fulfilments
   WHERE company=$1 AND document=$2`,[company,d.id])).rows;
 const sum=(id:string,action:string,key:"cost"|"quantity"="quantity")=>rows.filter(r=>r.item===id&&r.kind===action)
   .reduce((n,r)=>integer(n+r[key]),0);
 const done=sum(item.id,base),returned=sum(item.id,undo),n=integer(input.quantity,1000000,1);
 check(integer(input.expected,1000000)===(back?returned:done),"This line has changed. Refresh before continuing.",409);
 check(back?n<=done-returned:n<=line.quantity-done,"Quantity exceeds the remaining units.",409);
 if(!back){
   check(inbound?["open","partial"].includes(d.delivery):["open","reserved","partial"].includes(d.delivery),"Delivery already closed.",409);
   if(!inbound&&d.delivery==="open"){
     const stock=await db.query("SELECT 1 FROM business_books.items WHERE company=$1 AND id=ANY($2::uuid[]) AND kind='stock'",[company,d.body.lines.map(l=>l.item)]);
     check(!stock.rowCount,"Reserve inventory before dispatch.");
   }
 }else {
   const remainderClosed=!inbound&&d.delivery==="partial"&&(await db.query(
     "SELECT 1 FROM business_books.dispatch_closures WHERE company=$1 AND document=$2",[company,d.id])).rowCount;
   check(d.delivery===(inbound?"received":"delivered")||!!remainderClosed,"Finish fulfilment before recording returns.",409);
 }
 let cost=0;
 if(item.kind==="stock"){
   let held=0,delta=0;
   if(kind==="receipt"){
     const net=integer(line.quantity*line.price-line.discount);
     cost=portion(net,done+n,line.quantity)-portion(net,done,line.quantity);
     delta=n;
   }else if(kind==="dispatch"){
     check(item.reserved>=n&&item.quantity>=n,"Reserved stock is unavailable.",409);
     held=-n;delta=-n;cost=portion(item.valuation,n,item.quantity);
   }else if(kind==="customer_return"){
     const spent=sum(item.id,base,"cost");
     cost=portion(spent,returned+n,done)-portion(spent,returned,done);
     delta=n;
   }else{
     check(mainStock(item)-item.reserved>=n,"Available stock is insufficient for this return.",409);
     delta=-n;cost=portion(item.valuation,n,item.quantity);
   }
   const change=delta>0?cost:-cost;
   integer(item.valuation+change);integer(item.quantity+delta,2e9);
   await db.query("UPDATE business_books.items SET quantity=quantity+$3,reserved=reserved+$4,valuation=valuation+$5 WHERE company=$1 AND id=$2",
     [company,item.id,delta,held,change]);
   await db.query(`INSERT INTO business_books.movements(company,document,item,quantity,cost,kind)
      VALUES($1,$2,$3,$4,$5,$6)`,[company,d.id,item.id,delta,change,kind]);
 }
 await db.query(`INSERT INTO business_books.fulfilments(company,document,item,request,actor,kind,quantity,cost,reference)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,[company,d.id,item.id,request,actor,kind,n,cost,reference]);
 const complete=d.body.lines.every(l=>sum(l.item,back?undo:base)+(l.item===item.id?n:0)===(back&&!inbound?sum(l.item,base):l.quantity));
 if(!back)await db.query("UPDATE business_books.documents SET delivery=$3 WHERE company=$1 AND id=$2",
   [company,d.id,complete?(inbound?"received":"delivered"):"partial"]);
 if(complete&&back&&!inbound&&d.source)await db.query("UPDATE business_books.documents SET state='returned' WHERE company=$1 AND id=$2 AND kind='order'",[company,d.source]);
}
