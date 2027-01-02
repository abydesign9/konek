import {getSessionUserId,businessRequest} from "@/lib/auth/session";
import {query} from "@/lib/db";
import {desk} from "@/lib/demo/service";
import {consumerCheckoutAllowed} from "@/lib/security/programmes";
import {personalBalances} from "./personalBalances";
import {personal} from "@/lib/profile/personal";

export async function signedInHome(){
  if(await businessRequest())return null;
  const owner=await getSessionUserId();
  if(!owner)return null;
  const test=consumerCheckoutAllowed();
  const [profile,saved,simulation,accounts]=await Promise.all([
    query<{first_name:string|null;avatar_url:string|null;unread:number}>(
      `SELECT split_part(trim(full_name),' ',1) AS first_name,avatar_url,
        (SELECT count(*)::int FROM notifications WHERE user_id=$1 AND read_at IS NULL) AS unread
        FROM users WHERE id=$1 AND status='active'`,[owner]),
    personal(owner),test?desk(owner,"personal"):null,test?[]:personalBalances(owner)
  ]);
  const user=profile.rows[0];
  if(!user)return null;
  const balances=simulation?[
    {currency:"NGN" as const,flag:"🇳🇬",minor:simulation.state.balance},
    {currency:"USD" as const,flag:"🇺🇸",minor:simulation.state.usd},
    {currency:"GBP" as const,flag:"🇬🇧",minor:simulation.state.gbp??0},
    {currency:"EUR" as const,flag:"🇪🇺",minor:simulation.state.eur??0}
  ]:accounts;
  return {owner,saved,simulation,balances,firstName:user.first_name||"there",avatar:user.avatar_url,unread:user.unread};
}
