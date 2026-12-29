import {headers} from "next/headers";
import { NextResponse } from "next/server";
import { clearSession } from "@/lib/auth/session";

export async function POST(req: Request) {
  await clearSession();
  if((await headers()).get("x-ravion-portal")==="business")return NextResponse.json({ok:true});
  return NextResponse.redirect(new URL("/login", req.url));
}
