import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { findSimilarFeedback } from "@/lib/funktionen/feedback";
import { isFeedbackKind } from "@/lib/funktionen/feedback-shared";

/** Ähnliche offene Meldungen — ?feature=&kind=&q= */
export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  const p = req.nextUrl.searchParams;
  const kind = p.get("kind");
  if (!isFeedbackKind(kind)) return NextResponse.json({ similar: [] });
  const similar = await findSimilarFeedback(p.get("feature") ?? "", kind, (p.get("q") ?? "").slice(0, 500), user);
  return NextResponse.json({ similar });
}
