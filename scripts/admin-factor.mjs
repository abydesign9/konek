// Node 24+. Run on a private operator terminal, never from a deployment hook.
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline/promises";
import pg from "pg";
import QRCode from "qrcode";
import { encryptPii, decryptPii } from "../src/lib/crypto/pii.ts";
import { matchingCounter } from "../src/lib/admin/counter.ts";

const [mode, address] = process.argv.slice(2);
const email = address?.trim().toLowerCase();
const stop = message => { throw new Error(message); };
const messages = new Set();
function refuse(message) {
  messages.add(message);
  stop(message);
}
function base32(bytes) {
  const bits = Array.from(bytes, n=>n.toString(2).padStart(8,"0")).join("");
  return bits.match(/.{5}/g).map(b=>"ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"[parseInt(b,2)]).join("");
}
async function run() {
  if (!["status","enroll"].includes(mode) || !/^[^\s@]+@[^\s@]+$/.test(email??""))
    refuse("Usage: node scripts/admin-factor.mjs status|enroll staff@example.org");
  if (!process.env.DATABASE_URL) refuse("Missing DATABASE_URL.");
  const db = new pg.Client({connectionString:process.env.DATABASE_URL});
  await db.connect();
  try {
    const {rows:[staff]} = await db.query(`SELECT a.id, a.active, u.id AS uid,
      u.status, u.password_hash IS NOT NULL AS has_password,
      f.id AS factor, f.disabled_at, f.seed_envelope
      FROM admin_users a LEFT JOIN users u ON u.email=a.email
      LEFT JOIN admin_factors f ON f.admin_id=a.id WHERE a.email=$1`,[email]);
    if (!staff?.active) refuse("An active staff grant is required.");
    if (staff.status!=="active" || !staff.has_password)
      refuse("An active Raviion account with a password and matching email is required.");
    if (staff.disabled_at) refuse("Authenticator disabled. Escalate for verified recovery.");
    if (!process.env.ADMIN_SECRET) refuse("Missing ADMIN_SECRET in the operator environment.");
    if (Buffer.from(process.env.PII_MASTER_KEY??"","base64").length!==32)
      refuse("The existing PII_MASTER_KEY must be configured. Do not replace it.");
    const context="staff-factor:"+staff.id;
    if (staff.factor) {
      if (Buffer.from(decryptPii(staff.seed_envelope,context),"base64").length<20)
        refuse("Invalid enrollment. Escalate for verified recovery.");
      console.log("An authenticator is already enrolled. No changes made.");
      return;
    }
    if (mode==="status") return console.log("Staff account ready for first enrollment.");
    if (!process.stdin.isTTY || !process.stdout.isTTY || process.env.CI)
      refuse("First enrollment requires a private interactive terminal.");
    const rl=createInterface({input:process.stdin,output:process.stdout});
    const seed=randomBytes(20);
    let step;
    try {
      if (await rl.question("Confirm verified staff email to enroll: ")!==email) refuse("Cancelled.");
      const uri="otpauth://totp/Raviion:"+encodeURIComponent(email)+"?secret="+base32(seed)+"&issuer=Raviion&digits=6&period=30";
      console.log("Scan privately with the staff member’s authenticator. Never share this QR.");
      console.log(await QRCode.toString(uri,{type:"terminal",small:true}));
      const code=await rl.question("Enter the six digits from the app: ",{signal:AbortSignal.timeout(120000)});
      step=matchingCounter(seed,code.trim(),Date.now());
      if (step===null) refuse("Code did not match. Nothing saved.");
    } finally {
      rl.close();
      process.stdout.write("\x1b[2J\x1b[3J\x1b[H");
    }
    const envelope=encryptPii(seed.toString("base64"),context);
    seed.fill(0);
    await db.query("BEGIN");
    const valid=await db.query(`SELECT 1 FROM admin_users a JOIN users u ON u.email=a.email
      WHERE a.id=$1 AND u.id=$2 AND a.email=$3 AND a.active AND u.status='active'
      AND u.password_hash IS NOT NULL FOR SHARE OF a,u`,[staff.id,staff.uid,email]);
    if (!valid.rowCount) refuse("Account changed. Nothing saved.");
    await db.query("INSERT INTO admin_factors(admin_id,seed_envelope,last_counter) VALUES ($1,$2,$3)",[staff.id,envelope,step]);
    await db.query("INSERT INTO audit_log(actor,action,entity,entity_id) VALUES ('operator','staff_factor_enrolled','admin_user',$1)",[staff.id]);
    await db.query("COMMIT");
    console.log("Enrolled. Wait for the next code before signing in.");
  } finally {
    await db.end();
  }
}
run().catch(e=>{
  console.error(messages.has(e.message)?e.message:e.code==="42P01"?"Missing database tables. Check migrations through 0064.":"Setup failed. Check database access, account status and encryption configuration.");
  process.exitCode=1;
});
