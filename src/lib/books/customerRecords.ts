import {detectMimeType} from "@/lib/kyc/documentStorage";
import {randomUUID} from "node:crypto";
import {encryptPii,decryptPii} from "@/lib/crypto/pii";
import {withTransaction} from "@/lib/db";
import {check,integer} from "./math";
import {cashier} from "./model";
import {access,type Scope} from "./service";

const validId=(value:unknown):value is string=>typeof value==="string"&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
// Keep sensitive values out of the normal read model and command fingerprints.
// Revision checks make retried uploads fail closed instead of duplicating files.
export async function customerRecord(scope:Scope,input:Record<string,unknown>){
  const {id,action,value,file}=input,{actor,company}=scope;
  check(validId(id)&&["saveTax","clearTax","addFile","readFile"].includes(String(action)));
  return withTransaction(async db=>{
    const a=await access(db,scope,true);
    check(cashier(a.role),"Finance access required.",403);
    const {rows:[c]}=await db.query(`SELECT archived,revision FROM business_books.contacts
      WHERE company=$1 AND id=$2 AND kind IN ('customer','supplier') FOR UPDATE`,[company,id]);
    check(c&&c.revision===integer(input.revision,2147483647,1),"Contact record changed. Refresh before continuing.",409);
    const context="books:"+company+":"+id;
    const log=async(fileId?:string)=>db.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,$2,'business_books',$3,$4)",
      [actor,"book_"+action,id,{businessId:company,fileId}]);
    if(action==="readFile"){
      check(validId(file));
      const {rows:[f]}=await db.query("SELECT payload,mime FROM business_books.customer_files WHERE company=$1 AND contact=$2 AND id=$3",[company,id,file]);
      check(f,"Attachment unavailable.",404);
      const content=decryptPii(f.payload,context+":file:"+file);
      await log(file);
      return f.mime==="text/plain"?{content}:{content,mime:f.mime};
    }
    check(!c.archived,"This contact is archived.");
    let fileId:string|undefined;
    if(action==="addFile"){
      check(typeof value==="string"&&value.trim(),"Choose a file.");
      let mime="text/plain",size=Buffer.byteLength(value);
      if(input.binary===true){
        const bytes=Buffer.from(value,"base64"),detected=detectMimeType(bytes);
        check(bytes.length<=2097152&&detected&&bytes.toString("base64")===value,"Choose a PDF, JPEG or PNG up to 2 MB.");
        mime=detected;size=bytes.length;
      }else check(size<=32768&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\ufffd]/.test(value),"Choose a UTF-8 text file up to 32 KB.");
      fileId=randomUUID();
      const envelope=encryptPii(value,context+":file:"+fileId);
      await db.query("INSERT INTO business_books.customer_files(company,contact,id,actor,payload,size_bytes,mime) VALUES($1,$2,$3,$4,$5,$6,$7)",
        [company,id,fileId,actor,envelope,size,mime]);
    }else{
      check(action==="clearTax"||action==="saveTax"&&typeof value==="string"&&/^[A-Za-z0-9][A-Za-z0-9 -]{5,38}[A-Za-z0-9]$/.test(value),"Check the tax identifier.");
      const tax=action==="saveTax"?String(value):null;
      await db.query("UPDATE business_books.contacts SET tax_envelope=$3,tax_suffix=$4 WHERE company=$1 AND id=$2",
        [company,id,tax?encryptPii(tax,context+":tax"):null,tax?.slice(-4)??null]);
    }
    await db.query("UPDATE business_books.contacts SET revision=revision+1,updated_by=$3,updated_at=now() WHERE company=$1 AND id=$2",[company,id,actor]);
    await log(fileId);
    return {id};
  });
}
