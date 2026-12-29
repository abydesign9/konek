import {BodyLimit,boundedText,consume,network,refusal} from "./budget";

export async function loginInput(req:Request,staff:boolean){
  const prefix=staff?"staff":"customer";
  try{
    await consume([prefix+"-network",network(req),staff?15:30,900000]);
    const body=JSON.parse(await boundedText(req,8192));
    if(typeof body?.email!=="string"||body.email.length>320||!body.email.trim())throw new SyntaxError();
    await consume([prefix+"-account",body.email.trim().toLowerCase(),staff?5:8,900000]);
    return {body};
  }catch(e){
    if(e instanceof SyntaxError||e instanceof BodyLimit||e instanceof TypeError)
      return {response:Response.json({error:"Check your sign-in details."},{status:e instanceof BodyLimit?413:400})};
    return {response:refusal(e)};
  }
}
