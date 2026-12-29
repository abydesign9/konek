import bcrypt from "bcryptjs";
import {query} from "@/lib/db";
import {checkRateLimit,RateLimitExceededError} from "@/lib/rateLimit";
import {verifyPin,IncorrectPinError,PinLockedError,PinNotSetError,InvalidPinFormatError} from "./pin";

// Bind the confirmation to the signed-in owner and the exact credential versions.
export async function confirmChange(owner:string,pin:unknown,password:unknown){
 const deny=(error:string,status=403)=>Response.json({error},{status});
 if(typeof pin!=="string"||!/^\d{4}$/.test(pin)||typeof password!=="string"||!password||Buffer.byteLength(password)>72)
   return deny("Enter your current PIN and account password.",400);
 try{
   await checkRateLimit("confirm-change:"+owner,6,900000);
   const {rows:[row]}=await query<{pin_hash:string|null;password_hash:string|null}>(
     "SELECT pin_hash,password_hash FROM users WHERE id=$1",[owner]);
   if(!row?.pin_hash)return deny("Set up a transaction PIN in Settings first.",409);
   if(!row.password_hash||!await bcrypt.compare(password,row.password_hash))return deny("Check your PIN and account password.");
   await verifyPin(owner,pin);
   return {pinHash:row.pin_hash,passwordHash:row.password_hash};
 }catch(error){
   if(error instanceof RateLimitExceededError||error instanceof PinLockedError)return deny("Too many attempts. Wait before trying again.",429);
   if(error instanceof IncorrectPinError||error instanceof PinNotSetError||error instanceof InvalidPinFormatError)return deny("Check your PIN and account password.");
   throw error;
 }
}
