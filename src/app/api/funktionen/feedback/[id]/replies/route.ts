import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { replyToFeedback } from "@/lib/funktionen/feedback";

/** Antwort schreiben — { body } */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return NextResponse.json({ error: "Ungültig" }, { status: 400 });
  const result = await replyToFeedback(user, id, await req.json().catch(() => ({})));
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status ?? 400 });
  return NextResponse.json(result);
}
