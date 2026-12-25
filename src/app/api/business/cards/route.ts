import {serveCards} from "@/lib/cards/http";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { requireVerifiedBusiness } from "@/lib/business/requestTeam";
import { listBusinessCards } from "@/lib/business/businessCardService";
export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const gate = await requireVerifiedBusiness(userId);
  if (!gate.ok) return NextResponse.json({ error: gate.error, code: gate.code }, { status: gate.status });

  const cards = await listBusinessCards(gate.membership.businessAccountId);
  return NextResponse.json({ cards });
}

export async function POST(req:Request){return serveCards(req,true,true);}
