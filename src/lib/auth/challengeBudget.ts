import {BodyLimit,boundedText,consume,network,refusal} from "@/lib/budget";

export async function challengeInput(req:Request){
 try{
  await consume(["challenge-network",network(req),20,900000]);
  const body=JSON.parse(await boundedText(req,8192));
  if(!body||typeof body!=="object"||Array.isArray(body))throw new SyntaxError();
  return {body};
 }catch(e){
  if(e instanceof BodyLimit||e instanceof SyntaxError||e instanceof TypeError)
   return {response:Response.json({error:"Invalid request."},{status:e instanceof BodyLimit?413:400})};
  return {response:refusal(e)};
 }
}

// Keep a single destination budget across signup, sign-in and recovery.
export function admitDelivery(destination:string,channel:"sms"|"email"="email"){
 const target=destination.trim().toLowerCase();
 return consume(["send-minute",target,1,60000],["send-quarter",target,3,900000],
   ["send-day",target,10,86400000],["send-channel",channel,100,60000]);
}
