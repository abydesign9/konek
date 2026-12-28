import {randomUUID} from "node:crypto";
import type {Pool} from "pg";
import {detectMimeType} from "@/lib/kyc/documentStorage";
import {encryptPii,decryptPii} from "@/lib/crypto/pii";
import {check} from "./math";

type DB=Pick<Pool,"query">;
const context=(company:string,quote:string,id:string)=>"books:"+company+":quote:"+quote+":"+id;

export async function addQuoteFile(db:DB,company:string,quote:string,actor:string,key:string,input:Record<string,unknown>){
  const {value,label,shared,binary}=input;
  check(typeof label==="string"&&label.trim()&&label.length<=90&&!/[\x00-\x1f\x7f]/.test(label),"Add a short file label.");
  check(typeof value==="string"&&value.trim()&&typeof shared==="boolean"&&typeof binary==="boolean","Choose a file.");
  const bytes=Buffer.from(value,binary?"base64":"utf8");
  let mime="text/plain";
  if(binary){
    const detected=detectMimeType(bytes);
    check(!shared&&detected&&bytes.length<=2097152&&bytes.toString("base64")===value,
      "Binary files stay internal. Use PDF, JPEG or PNG up to 2 MB.");
    mime=detected;
  }else check(bytes.length<=32768&&bytes.toString("utf8")===value&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\ufffd]/.test(value),
    "Use plain UTF-8 text up to 32 KB.");
  const count=await db.query("SELECT 1 FROM business_books.quote_files WHERE company=$1 AND document=$2",[company,quote]);
  check((count.rowCount??0)<8,"This draft has reached its eight-file history limit. Create a revision to start a new file list.");
  const id=randomUUID(),payload=encryptPii(value,context(company,quote,id));
  await db.query(`INSERT INTO business_books.quote_files(company,document,id,actor,request,label,shared,payload,mime,size_bytes)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,[company,quote,id,actor,key,label.trim(),shared,payload,mime,bytes.length]);
  return id;
}

export async function quoteDownload(db:DB,company:string,quote:string,id:string){
  const {rows:[file]}=await db.query(`SELECT payload,mime FROM business_books.quote_files f WHERE company=$1 AND document=$2 AND id=$3
    AND NOT EXISTS(SELECT 1 FROM business_books.quote_file_withdrawals w WHERE w.company=f.company AND w.file=f.id)`,[company,quote,id]);
  check(file,"Attachment unavailable.",404);
  return {content:decryptPii(file.payload,context(company,quote,id)),mime:file.mime as string};
}

export async function buyerFiles(db:DB,company:string,quote:string){
  const {rows}=await db.query(`SELECT id,label,payload FROM business_books.quote_files f
    WHERE company=$1 AND document=$2 AND shared AND mime='text/plain'
    AND NOT EXISTS(SELECT 1 FROM business_books.quote_file_withdrawals w WHERE w.company=f.company AND w.file=f.id)
    ORDER BY created_at`,[company,quote]);
  return rows.map(f=>({label:String(f.label),content:decryptPii(f.payload,context(company,quote,f.id))}));
}
