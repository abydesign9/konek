import {headers} from "next/headers";
import { NextResponse } from "next/server";
import { clearSession } from "@/lib/auth/session";

export async function POST(req: Request) {
  await clearSession();
  if(req.headers.get("accept")==="application/json" || (await headers()).get("x-ravion-portal")==="business")return NextResponse.json({ok:true});
  return NextResponse.redirect(new URL("/login", req.url), 303);
}
