import { logAudit } from "@/lib/audit";

export async function recordCheckConsent(userId:string, body:unknown, channel:string) {
  if (!body || typeof body!=="object" || !("consent" in body) || body.consent!==true ||
      !("version" in body) || body.version!=="identity-check-v1") return false;
  await logAudit(userId,"identity_check_consent","user",userId,{version:body.version,channel});
  return true;
}
