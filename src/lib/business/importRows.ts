import {BANKS} from "@/lib/payout/banks";

export function importRows(table:string[][],vendors:boolean) {
 const [header,...rows]=table.map(row=>row.map(x=>x.trim()));
 const columns=vendors?["name","bankcode","accountnumber"]:["fullname","department","network","phone"];
 const map=columns.map(name=>header?.findIndex(x=>x.toLowerCase().replace(/[ _]/g,"")===name)??-1);
 if(map.includes(-1)||header.length!==columns.length)throw Error("Use the column names listed above.");
 if(!rows.length||rows.length>500)throw Error("Choose a file with 1 to 500 records.");
 const seen=new Set<string>();
 return rows.map((row,i)=>{
   const cells=map.map(j=>row[j]||"");
   const [name,second,third,phone]=cells;
   const id=vendors?second+"-"+third:phone;
   if(!name||row.length!==columns.length||cells.some(x=>x.length>120||/[,\r\n]/.test(x)))throw Error("Check the fields on row "+(i+2)+". Remove commas and line breaks.");
   if(seen.has(id))throw Error("Duplicate entry on row "+(i+2));
   seen.add(id);
   if(vendors){
    if(!BANKS.some(b=>b.code===second)||!/^\d{10}$/.test(third))throw Error("Check bank code and account on row "+(i+2));
   }else{
    cells[2]=third.toLowerCase();
    if(!["mtn","airtel","glo","9mobile"].includes(cells[2])||!/^\+?\d{10,15}$/.test(phone))throw Error("Check network and phone on row "+(i+2));
   }
   return cells;
 });
}
