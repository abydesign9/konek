import { checkRateLimit, RateLimitExceededError } from "@/lib/rateLimit";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId, businessRequest } from "@/lib/auth/session";
import { listPublishedFaqs } from "@/lib/support/faqService";
import { answerSupportInquiry } from "@/lib/support/aiSupport";
import { createMessage } from "@/lib/support/supportService";

export async function POST(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const question = typeof body?.question === "string" ? body.question.trim() : "";
  if (!question) {
    return NextResponse.json({ error: "question is required" }, { status: 400 });
  }

  if (question.length > 1000) return NextResponse.json({error:"Keep your question under 1,001 characters."},{status:400});
  try {
    await checkRateLimit("help_search:"+userId,30,60000);
  } catch (error) {
    if (error instanceof RateLimitExceededError) return NextResponse.json({error:"Please wait a minute and try again."},{status:429});
    throw error;
  }
  const faqs = await listPublishedFaqs();
  const reply = answerSupportInquiry(question, faqs);

  if (reply.needsHumanSupport) {
    try {
      await checkRateLimit("support_create:"+userId,5,3600000);
    } catch (error) {
      if (error instanceof RateLimitExceededError) return NextResponse.json({error:"You’ve reached the hourly limit for new conversations. Open an existing conversation to follow up."},{status:429});
      throw error;
    }
    const ticket = await createMessage(
      userId,
      "Help request",
      question,
      "other",
      "medium",await businessRequest()
    );

    return NextResponse.json({
      ...reply,
      answer: "Your question was sent to the support team. You can follow up in your conversation.",
      ticketId: ticket.id,
      escalationCreated: true,
    });
  }

  return NextResponse.json({
    ...reply,
    escalationCreated: false,
  });
}
