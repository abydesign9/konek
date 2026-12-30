import {createHash} from "node:crypto";
import {withTransaction} from "@/lib/db";
import {emailSender,isEmailDeliveryConfigured} from "@/lib/email";
import {consume} from "@/lib/budget";
import {access} from "./service";
import {cashier} from "./model";
import {check} from "./math";
import {uuid,type Data} from "./inputs";

export async function emailInvoice(scope:{actor:string;company:string},b:Data){
 const token=b.token;
 check(uuid(b.id)&&typeof token==="string"&&/^[a-f0-9]{64}$/.test(token),"Choose a valid private link.");
 await consume(["invoice-mail",scope.actor,10,3600000]);
 const hash=createHash("sha256").update(token).digest("hex");
 const email=await withTransaction(async db=>{
   const a=await access(db,scope,true);
   check(cashier(a.role),"Finance access required.",403);
   const {rows:[doc]}=await db.query(`SELECT d.body->>'email' AS email FROM business_books.documents d
     JOIN business_books.contacts c ON c.company=d.company AND c.id=d.contact
     WHERE d.company=$1 AND d.id=$2 AND d.kind='invoice' AND d.state='issued' AND NOT d.disputed
     AND NOT c.archived AND lower(c.details->>'email')=lower(d.body->>'email')
     AND d.link_digest=$3 AND d.request_expires_at>now() AND d.guest_digest IS NULL`,[scope.company,b.id,hash]);
   check(doc&&/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(doc.email),"Refresh the invoice and verify the recipient.");
   return String(doc.email);
 });
 if(process.env.INVOICE_EMAIL_ENABLED!=="true"||process.env.VERCEL_ENV!=="production"||
    process.env.KONEK_PROVIDER_DISABLED==="true"||!isEmailDeliveryConfigured()||!process.env.RESEND_FROM?.trim())
   return {message:"Email delivery is disabled. Nothing was sent. Copy the private link to share it manually."};
 const link="https://konekapp.vercel.app/review-invoice#"+token;
 await emailSender.send(email,"Your private Raviion invoice",'<p>Your invoice is ready. <a href="'+link+'">Open invoice</a></p>',"Open your private invoice: "+link);
 return {message:"The email provider accepted the invoice for delivery."};
}
