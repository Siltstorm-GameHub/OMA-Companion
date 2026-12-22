import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { closeEventCommentPoll, voteEventCommentPoll } from "@/lib/event-comments";

type Ctx = { params: Promise<{ id: string; commentId: string }> };

/** Eigene Stimme setzen ({ optionIds }) — vollständige Auswahl, leer = zurücknehmen. */
export async function PUT(req: NextRequest, { params }: Ctx) {
  const { commentId } = await params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const { optionIds } = await req.json().catch(() => ({}));
  const res = await voteEventCommentPoll(user, commentId, optionIds);
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status });
  return NextResponse.json(res.data);
}

/** Umfrage beenden (Event-Verwalter). */
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { commentId } = await params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const res = await closeEventCommentPoll(user, commentId);
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status });
  return NextResponse.json(res.data);
}
