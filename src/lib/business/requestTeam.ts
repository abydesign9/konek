import { headers } from "next/headers";
import {getMembership as resolve, requireVerifiedBusiness as verify} from "./teamService";
export * from "./teamService";

// The header selects a workspace. Only the database can grant membership.
export function getMembership(userId:string) {
  return resolve(userId,headers().get("x-konek-workspace"));
}
export function requireVerifiedBusiness(userId:string) {
  return verify(userId,headers().get("x-konek-workspace"));
}
