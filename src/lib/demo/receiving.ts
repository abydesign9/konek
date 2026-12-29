import {createHash} from "node:crypto";

// Display only. Never route, look up an owner or settle funds by these digits.
export function sampleAccount(owner:string){
 const id=createHash("sha256").update("raviion:sim:ngn:"+owner).digest().readUIntBE(0,6);
 return "00"+String(id%100000000).padStart(8,"0");
}
