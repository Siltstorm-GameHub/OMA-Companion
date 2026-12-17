import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { createFeedback, listFeedback } from "@/lib/funktionen/feedback";

/** Feedback einer Funktion — ?feature=slug */
export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  const feature = req.nextUrl.searchParams.get("feature") ?? "";
  return NextResponse.json({ feedback: await listFeedback(feature, user) });
}

/** Neues Feedback — { feature, kind, body, imageUrls?, path? } */
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const result = await createFeedback(user, await req.json().catch(() => ({})), req.headers.get("user-agent") ?? "");
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status ?? 400 });
  return NextResponse.json(result);
}
