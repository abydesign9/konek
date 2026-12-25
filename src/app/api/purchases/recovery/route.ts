import {getSessionUserId} from "@/lib/auth/session";
import {privateResponse} from "@/lib/purchases/protectedDelivery";
import {recoveryOrders} from "@/lib/purchases/recovery";

export async function GET(){
  const user=await getSessionUserId();
  if(!user) return privateResponse({error:"Sign in again."},401);
  return privateResponse({items:await recoveryOrders(user)});
}
