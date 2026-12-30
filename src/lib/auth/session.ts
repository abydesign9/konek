import {hasProduct} from "./product";
import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { query, withTransaction } from "@/lib/db";

const cookieName=(business:boolean)=>business?"ravion_business_session":"raviion_session";
export async function businessRequest(){return (await headers()).get("x-ravion-portal")==="business";}
const SESSION_TTL_DAYS = 30;

function hashToken(token: string,business:boolean) {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("Missing SESSION_SECRET env var");
  return crypto.createHmac("sha256", secret).update(business?"business:"+token:token).digest("hex");
}

export async function createSession(userId: string, meta?: { userAgent?: string | null; ip?: string | null; verifiedHash?: string; business?:boolean }) {
  const token = crypto.randomBytes(32).toString("hex");
  const business=meta?.business===true;
  const tokenHash = hashToken(token,business);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  await withTransaction(async client => {
    if (meta?.verifiedHash) {
      const valid = await client.query("SELECT id FROM users WHERE id=$1 AND status='active' AND password_hash=$2 FOR UPDATE",[userId,meta.verifiedHash]);
      if (!valid.rowCount) throw new Error("Sign in again");
    }
    await client.query(
    `INSERT INTO sessions (user_id, token_hash, expires_at, user_agent, ip) VALUES ($1, $2, $3, $4, $5)`,
    [userId, tokenHash, expiresAt, meta?.userAgent ?? null, meta?.ip ?? null]
  );
  });

  (await cookies()).set(cookieName(business), token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    expires: expiresAt,
    path: "/",
  });
}

export async function getSessionUserId(): Promise<string | null> {
  const business = await businessRequest();
  const token = (await cookies()).get(cookieName(business))?.value;
  if (!token||!/^[a-f0-9]{64}$/.test(token)) return null;

  const tokenHash = hashToken(token,business);
  const { rows } = await query<{ user_id: string }>(
    `SELECT s.user_id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now() AND u.status='active'`,
    [tokenHash]
  );
  const actor=rows[0]?.user_id;
  return actor&&await hasProduct(actor,business?"business":"personal")?actor:null;
}

// The session id for the *current* browser, so the sessions-management
// screen can mark it "This device" and refuse to let it revoke itself.
export async function getCurrentSessionId(): Promise<string | null> {
  const business = await businessRequest();
  const token = (await cookies()).get(cookieName(business))?.value;
  if (!token||!/^[a-f0-9]{64}$/.test(token)) return null;
  const tokenHash = hashToken(token,business);
  const { rows } = await query<{ id: string }>(
    `SELECT id FROM sessions WHERE token_hash = $1 AND expires_at > now()`,
    [tokenHash]
  );
  return rows[0]?.id ?? null;
}

// Cheap heartbeat — called from the sessions-management screen itself
// (not every request) so "last seen" is meaningful without adding a write
// to every authenticated page load.
export async function touchCurrentSession(): Promise<void> {
  const business = await businessRequest();
  const token = (await cookies()).get(cookieName(business))?.value;
  if (!token||!/^[a-f0-9]{64}$/.test(token)) return;
  const tokenHash = hashToken(token,business);
  await query(`UPDATE sessions SET last_seen_at = now() WHERE token_hash = $1`, [tokenHash]);
}

export async function clearSession() {
  const business = await businessRequest();
  const token = (await cookies()).get(cookieName(business))?.value;
  if (token&&/^[a-f0-9]{64}$/.test(token)) await query("DELETE FROM sessions WHERE token_hash=$1",[hashToken(token,business)]);
  (await cookies()).delete(cookieName(business));
}
