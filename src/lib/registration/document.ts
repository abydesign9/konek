import {randomUUID} from "node:crypto";
import {encryptPii,decryptPii,type EncryptedEnvelope} from "@/lib/crypto/pii";
import {check} from "@/lib/books/math";
import {readPrivateDocument,detectMimeType} from "@/lib/kyc/documentStorage";

export function sealDocument(application:string,bytes:Buffer){
 const mime=detectMimeType(bytes);
 check(mime && bytes.length<=2097152,"Choose a PDF, PNG or JPEG no larger than 2 MB.");
 if(mime==="application/pdf"){
   const body=bytes.toString("latin1");
   check(/^%PDF-[12]\.\d[\r\n]/.test(body)&&/%%EOF\s*$/.test(body)&&
     !/\/(?:JavaScript|JS|Launch|OpenAction|RichMedia|EmbeddedFile|XFA|AA)\b/i.test(body),"Select a static PDF without interactive content.");
 }else if(mime==="image/png"){
   check(bytes.length>=45 && bytes.toString("ascii",12,16)==="IHDR" && bytes.subarray(-12).toString("hex")==="0000000049454e44ae426082" &&
     bytes.readUInt32BE(16)>0 && bytes.readUInt32BE(20)>0 && bytes.readUInt32BE(16)*bytes.readUInt32BE(20)<=24000000,"Check the PNG file.");
 }else check(bytes.length>=16&&bytes.subarray(-2).toString("hex")==="ffd9","Check the JPEG file.");
 const key="db/"+randomUUID();
 return {key,mime,payload:encryptPii(bytes.toString("base64"),"registration:"+application+":"+key)};
}
export async function openDocument(application:string,file:{storage_key:string;size_bytes:number;mime:string},payload?:EncryptedEnvelope){
 if(!file.storage_key.startsWith("db/"))return readPrivateDocument({userId:"registration-"+application,storageKey:file.storage_key});
 check(payload,"Document unavailable.",404);
 const bytes=Buffer.from(decryptPii(payload,"registration:"+application+":"+file.storage_key),"base64");
 check(bytes.length===file.size_bytes&&detectMimeType(bytes)===file.mime,"Document unavailable.",409);
 return bytes;
}
