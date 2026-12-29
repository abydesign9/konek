import {expect,it} from "vitest";
import {createHmac,randomBytes} from "node:crypto";
import {verifyFixture} from "./testDelivery";

it("accepts the original signed test bytes and rejects changed, stale and malformed events",()=>{
 const key=randomBytes(32),body=JSON.stringify({id:"fixture",type:"plan.payment"}),stamp=1700000000000;
 const mac=createHmac("sha256",key).update(stamp+"."+body).digest();
 expect(verifyFixture(key,body,stamp,mac,stamp)).toBe(true);
 expect(verifyFixture(key,body+" ",stamp,mac,stamp)).toBe(false);
 expect(verifyFixture(key,body,stamp,mac,stamp+300001)).toBe(false);
 expect(verifyFixture(key,body,stamp,mac,stamp-300001)).toBe(false);
 expect(verifyFixture(key,body,stamp,mac.subarray(1),stamp)).toBe(false);
});
