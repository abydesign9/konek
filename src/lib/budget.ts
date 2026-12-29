import {createHmac,randomUUID} from "node:crypto";
import {isIP} from "node:net";
import {withTransaction} from "@/lib/db";

export class Throttled extends Error {
  constructor(readonly seconds:number){super("Request quota exhausted");}
}
export class Capacity extends Error {}
export class BodyLimit extends Error {}
export function network(req:Request){
  const ip=req.headers.get("x-real-ip")?.trim()??"";
  return process.env.VERCEL==="1"&&isIP(ip)?ip:"shared";
}
export function refusal(e:unknown){
  const quota=e instanceof Throttled;
  const seconds=quota?e.seconds:5;
  return Response.json({error:quota?"Too many requests. Please wait before trying again.":"Temporarily unavailable. Please try again later.",
    code:quota?"rate_limited":"capacity_unavailable",retryAfter:seconds,requestId:randomUUID()},
    {status:quota?429:503,headers:{"Retry-After":String(seconds),"Cache-Control":"private, no-store"}});
}
export async function boundedText(req:Request,max:number){
  if(Number(req.headers.get("content-length"))>max)throw new BodyLimit();
  const reader=req.body?.getReader();
  if(!reader)return "";
  let size=0,body="";
  const decoder=new TextDecoder("utf-8",{fatal:true});
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      size+=value.byteLength;
      if(size>max){await reader.cancel();throw new BodyLimit();}
      body+=decoder.decode(value,{stream:true});
    }
    return body+decoder.decode();
  }finally{reader.releaseLock();}
}
type Budget=[scope:string,subject:string,burst:number,periodMs:number];
export async function consume(...rules:Budget[]){
  const secret=process.env.SESSION_SECRET;
  if(!secret)throw new Capacity();
  const keys=rules.map(([scope,subject,n,ms])=>({
    id:createHmac("sha256",secret).update(JSON.stringify(["budget-v1",scope,subject])).digest("hex"),n,ms
  })).sort((a,b)=>a.id.localeCompare(b.id));
  try{
    await withTransaction(async c=>{
      await c.query("SET LOCAL lock_timeout='250ms'; SET LOCAL statement_timeout='750ms'");
      for(const {id,n,ms} of keys){
        const {rows:[r]}=await c.query(`WITH t AS (SELECT floor(extract(epoch from clock_timestamp())*1000)::bigint AS stamp)
          INSERT INTO request_buckets AS b(digest,tokens,updated_ms,expiry_ms)
          SELECT $1,$2::numeric,stamp,stamp+$3::bigint*2 FROM t
          ON CONFLICT(digest) DO UPDATE SET tokens=least($2::numeric,b.tokens+
           greatest(0,excluded.updated_ms-b.updated_ms)*$2::numeric/$3::bigint),
           updated_ms=greatest(excluded.updated_ms,b.updated_ms),expiry_ms=excluded.expiry_ms
          RETURNING ceil((1-tokens)*$3::bigint/$2::numeric/1000)::int AS delay`,[id,n,ms]);
        if(r.delay>0)throw new Throttled(r.delay);
        await c.query("UPDATE request_buckets SET tokens=tokens-1 WHERE digest=$1",[id]);
      }
      await c.query(`DELETE FROM request_buckets WHERE digest IN
        (SELECT digest FROM request_buckets WHERE expiry_ms<extract(epoch from now())*1000
         ORDER BY expiry_ms LIMIT 8 FOR UPDATE SKIP LOCKED)`);
    });
  }catch(e){if(e instanceof Throttled)throw e;throw new Capacity();}
}
