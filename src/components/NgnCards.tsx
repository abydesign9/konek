import type { CSSProperties } from "react";
import type { Movement } from "@/lib/wallet/ngnActivity";

const card:CSSProperties={display:"flex",flexDirection:"column",backgroundColor:"white",color:"#22315c",width:"100%",borderRadius:20,padding:20,fontSize:15};
const line:CSSProperties={display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",marginTop:12};
const small:CSSProperties={display:"flex",fontSize:13,color:"#52617b",marginTop:10};
const action:CSSProperties={display:"flex",justifyContent:"center",alignItems:"center",minHeight:48,borderRadius:12,backgroundColor:"#067451",color:"white",marginTop:18};
function cash(value:string|number) {
  const digits=String(value).replace("-","").padStart(3,"0");
  return (String(value).startsWith("-")?"-":"")+"NGN "+digits.slice(0,-2).replace(/\B(?=(\d{3})+(?!\d))/g,",")+"."+digits.slice(-2);
}
export function NgnSummary({available,held,pending}:{available:string;held:string;pending:string}) {
  return <section style={{...card,backgroundColor:"#22315c",color:"white"}}>
    <span style={{color:"#a6efcf",fontSize:14}}>Available to spend</span>
    <strong style={{display:"flex",fontSize:24,marginTop:6,marginBottom:14}}>{cash(available)}</strong>
    <div style={line}><span>Pending deposits</span><span>{cash(pending)}</span></div>
    <div style={line}><span>On hold</span><span>{cash(held)}</span></div>
    <div style={{...small,color:"#dae3f4",marginTop:18}}>Pending and held funds are excluded from your available balance.</div>
  </section>;
}
export function NgnQuote({amount,destination}:{amount:number;destination?:string}) {
  return <section style={card}>
    <strong style={{fontSize:18}}>{destination?"Review withdrawal":"Review deposit"}</strong>
    <div style={small}>{destination||"Personal NGN wallet"}</div>
    <div style={line}><span>{destination?"Wallet debit":"You pay"}</span><span>{cash(amount)}</span></div>
    <div style={line}><span>Test fee</span><span>NGN 0.00</span></div>
    <div style={{...line,borderTop:"1px solid #dce3ee",paddingTop:14,color:"#046347"}}><strong>{destination?"Bank receives":"Wallet receives"}</strong><strong>{cash(amount)}</strong></div>
    <div style={small}>{destination?"Test withdrawal to your own account only.":"Test deposit. Funds become available after confirmation."}</div>
  </section>;
}
export function NgnMovement({item}:{item:Movement}) {
  const incoming=item.type==="fund_wallet";
  const complete=item.status==="delivered";
  const returned=["returned","reversed","refunded"].includes(item.status);
  const failed=item.status==="failed";
  const title=item.cancelled?"Cancelled":returned?"Returned":failed?"Failed":complete?(incoming?"Credited":"Sent"):item.ready?"Checkout open":"Processing";
  const detail=returned?"Check the credit on your original receipt.":failed?"This payment did not complete.":complete?"Payment confirmed.":item.ready?"Resume or cancel this checkout.":"We’re checking the original payment. Please do not send it again.";
  return <section style={card}>
    <div style={{...line,marginTop:0}}><strong>{incoming?"Deposit":"Withdrawal"}</strong>
      <span style={{backgroundColor:complete||returned?"#dbf6ea":"#fff1d3",color:complete||returned?"#075f45":"#78480e",padding:"5px 10px",borderRadius:14,fontSize:13}}>{title}</span></div>
    <strong style={{fontSize:23,marginTop:14}}>{cash(item.amount)}</strong>
    <div style={small}>{(item.ending?"Bank •••• "+item.ending+" · ":"")+item.updated.slice(0,16).replace("T"," ")+" UTC"}</div>
    <div style={small}>{detail}</div>
    <a style={action} href={item.ready?"/wallet/fund/mock-checkout?reference="+item.id:"/wallet/receipt/"+item.id}>{item.ready?"Resume checkout":"View receipt"}</a>
  </section>;
}
