import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { getMembership } from "@/lib/business/requestTeam";
import { query } from "@/lib/db";

// Attribute to the current member only, never to a workspace owner or another tab.
export async function GET(){
  const actor=await getSessionUserId();
  if(!actor)return NextResponse.json({error:"Sign in required"},{status:401});
  if(!await getMembership(actor))return NextResponse.json({error:"Workspace unavailable"},{status:403});
  const [self,recent]=await Promise.all([
    query(`SELECT coalesce(username,referral_code) AS handle,
      (SELECT coalesce(sum(credit_minor),0) FROM reward_events
       WHERE user_id=$1 AND kind='referral' AND meta->>'role'='referrer') AS earned
      FROM users WHERE id=$1`,[actor]),
    query(`SELECT u.created_at,rc.status,rc.referrer_credit_minor FROM users u
      LEFT JOIN referral_conversions rc ON rc.referred_user_id=u.id
      WHERE u.referred_by=$1 ORDER BY u.created_at DESC LIMIT 20`,[actor])
  ]);
  return NextResponse.json({referralHandle:self.rows[0]?.handle??null,earnedMinor:Number(self.rows[0]?.earned??0),
    friends:recent.rows.map((r,i)=>({name:"Signup "+(i+1),joinedAt:r.created_at,status:r.status??"pending",rewardMinor:Number(r.referrer_credit_minor??0)}))
  },{headers:{"Cache-Control":"private, no-store"}});
}
