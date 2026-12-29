import {createHash,timingSafeEqual} from "node:crypto";

// A production hostname may serve a Preview without Vercel team authentication.
// Store only the digest of the generated Basic header in the deployment.
export function testerGate(header:string|null){
  if(process.env.VERCEL_ENV!=="preview" || process.env.APP_ENV!=="prelaunch")return "off";
  const digest=process.env.TESTER_HEADER_SHA256??"";
  if(!/^[a-f0-9]{64}$/.test(digest)||!header?.startsWith("Basic ")||header.length>256)return "deny";
  return timingSafeEqual(createHash("sha256").update(header).digest(),Buffer.from(digest,"hex"))?"allow":"deny";
}
