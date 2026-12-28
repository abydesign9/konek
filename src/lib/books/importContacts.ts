import {check} from "./math";

export function parseContacts(raw:unknown){
 check(Array.isArray(raw)&&raw.length>1&&raw.length<=101,"Import 1 to 100 contacts at a time.");
 const [head,...body]=raw;
 check(Array.isArray(head)&&head.length===5&&head.map(v=>String(v).trim().toLowerCase()).join(",")==="type,name,email,phone,address","Use the five headers in the order shown.");
 const unique=new Set<string>();
 return body.map((row,i)=>{
   const error="Check the contact on row "+(i+2)+".";
   check(Array.isArray(row)&&row.length===5&&row.every(v=>typeof v==="string"&&v.length<=200&&!/[\x00-\x1f]/.test(v)),error);
   const [type,name,email,phone,address]=row.map(v=>v.trim());
   const kind=type.toLowerCase();
   check((kind==="customer"||kind==="supplier")&&name.length>0&&name.length<=120,error);
   check(!email||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),error);
   check(!phone||/^\+?[0-9 ()-]{6,30}$/.test(phone),error);
   const identity=kind+":"+name.toLowerCase();
   check(!unique.has(identity),"Duplicate contact on row "+(i+2)+".");
   unique.add(identity);
   return {kind,name,details:{email,phone,address}};
 });
}
