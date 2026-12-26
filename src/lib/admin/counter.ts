import { createHmac, timingSafeEqual } from "node:crypto";

// RFC 6238, SHA-1, six digits, 30 seconds. Only operator-enrolled keys.
export function matchingCounter(seed:Buffer,code:string,time:number) {
  if (seed.length<20 || !/^[0-9]{6}$/.test(code)) return null;
  const current=Math.floor(time/30000);
  for (const step of [current,current-1,current+1]) {
    if (step<0) continue;
    const data=Buffer.alloc(8);
    data.writeBigUInt64BE(BigInt(step));
    const digest=createHmac("sha1",seed).update(data).digest();
    const number=(digest.readUInt32BE(digest[digest.length-1]&15)&0x7fffffff)%1000000;
    if (timingSafeEqual(Buffer.from(String(number).padStart(6,"0")),Buffer.from(code))) return step;
  }
  return null;
}
