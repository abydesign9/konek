import {customerLab} from "@/lib/security/customerLab";
import {newOrdersAllowed} from "@/lib/security/programmes";
import {estimate} from "@/lib/money/estimate";
import {checkRateLimit,RateLimitExceededError} from "@/lib/rateLimit";

const reply=(body:object,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(req:Request){
 if(!customerLab()||!newOrdersAllowed())return reply({error:"International transfer pricing is paused. No transfers can be made."},503);
 // A short custom header keeps entered amounts out of URLs and access logs.
 const input=req.headers.get("x-transfer-estimate")??"";
 if(input.length>40||new URL(req.url).search||req.body)return reply({error:"Invalid request."},400);
 const [route,side,value,extra]=input.split("|");
 if(route!=="GB-NG"||extra!==undefined||!value)return reply({error:"Choose UK to Nigeria for this estimate."},422);
 const result=estimate(side,value);
 if(result.error)return reply({error:result.error},422);
 try{
  await checkRateLimit("lab:public-estimates",120,60000);
  return reply({...result,simulation:true,expires:Date.now()+300000});
 }catch(error){
  if(error instanceof RateLimitExceededError)return reply({error:"Too many estimates. Try again in a minute."},429);
  return reply({error:"Pricing unavailable. Try again later."},503);
 }
}
