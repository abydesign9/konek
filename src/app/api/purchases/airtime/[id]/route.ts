import {getSessionUserId} from "@/lib/auth/session";
import {privateResponse} from "@/lib/purchases/protectedDelivery";
import {query} from "@/lib/db";
import {checkRateLimit,RateLimitExceededError} from "@/lib/rateLimit";
import {requeryAirtime} from "@/vendors/vtpass";
import {releaseReservation,settleReservation} from "@/lib/ledger/reservations";

export async function POST(_:Request,{params: paramsPromise}:{params: Promise<{id:string}>}){
  const {id} = await paramsPromise;
  const user=await getSessionUserId();
  if(!user)return privateResponse({error:"Sign in again."},401);
  if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))return privateResponse({error:"Not found."},404);
  try{
    await checkRateLimit("airtime-status:"+user,6,60000);
    const {rows:[txn]}=await query(`SELECT t.vendor_ref FROM transactions t JOIN reservations r ON r.txn_id=t.id
      WHERE t.id=$1 AND t.user_id=$2 AND t.vendor='vtpass' AND t.type='airtime' AND t.status='pending_vendor'
      AND r.user_id=t.user_id AND r.currency=t.currency AND r.amount_minor=t.amount_minor AND r.status='held'`,[id,user]);
    if(!txn?.vendor_ref)return privateResponse({error:"No pending purchase found. Refresh your activity."},404);
    const proof=await requeryAirtime(txn.vendor_ref);
    if(proof.status==="delivered")await settleReservation(id,proof);
    if(proof.status==="failed")await releaseReservation(id,{reason:"vendor_verify_failed",vendorRef:txn.vendor_ref,raw:proof.raw});
    return privateResponse({status:proof.status});
  }catch(e){
    if(e instanceof RateLimitExceededError)return privateResponse({error:"Wait a minute before checking again."},429);
    return privateResponse({error:"Still checking. Please do not buy again."},503);
  }
}
