import { NextRequest, NextResponse } from "next/server";
import { createAdminSession } from "@/lib/admin/session";
import {loginInput} from "@/lib/loginBudget";

export async function POST(req: NextRequest) {
  const input=await loginInput(req,true);
  if(input.response)return input.response;
  const body=input.body;
  const email = typeof body?.email==="string" ? body.email.trim().toLowerCase() : "";
  // Accept either field name: "password" (per-admin) or legacy "secret".
  const credential = typeof body?.password === "string" ? body.password : body?.secret;
  if (typeof credential !== "string" || credential.length === 0) {
    return NextResponse.json({ error: "password is required" }, { status: 400 });
  }
  if (typeof email !== "string" || !email.includes("@")) {
    return NextResponse.json({ error: "a valid email is required" }, { status: 400 });
  }

  const ok = await createAdminSession(email, credential, body?.code);
  if (!ok) return NextResponse.json({ error: "Invalid credentials or authenticator code" }, { status: 401 });

  return NextResponse.json({ ok: true });
}
