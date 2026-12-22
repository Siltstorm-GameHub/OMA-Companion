import { NextRequest, NextResponse, after } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { closeExpiredCommentPolls, createEventComment, createEventCommentPoll, createEventStatus, eventCommentsVersion, listEventComments, notifyNewEventComment } from "@/lib/event-comments";

export const dynamic = "force-dynamic";

/**
 * Absprachen eines Events (nur für angemeldete Mitglieder). Polling-freundlich: Hat sich seit dem
 * mitgeschickten ETag (If-None-Match) nichts geändert, kommt 304 ohne Inhalt.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const etag = await eventCommentsVersion(user, id);
  const headers = { "Cache-Control": "no-store", ...(etag ? { ETag: etag } : {}) };
  if (etag && req.headers.get("if-none-match") === etag) return new NextResponse(null, { status: 304, headers });
  const res = await listEventComments(user, id);
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status });
  after(() => closeExpiredCommentPolls(id).catch(e => console.error("[event-comments] Umfragen abschließen fehlgeschlagen:", e)));
  return NextResponse.json(res.data, { headers });
}

/** Neue Nachricht ({ content }), Umfrage ({ poll: { question, options, multiple, endsAt } }) oder Status-Meldung ({ status: "late" | "absent" | "ready", lateMin? }). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const body = await req.json().catch(() => ({}));

  const res = body.poll !== undefined
    ? await createEventCommentPoll(user, id, body.poll)
    : body.status !== undefined
    ? await createEventStatus(user, id, body.status, body.lateMin)
    : await createEventComment(user, id, body.content);
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status });

  after(() => notifyNewEventComment(res.data).catch(e => console.error("[event-comments] Benachrichtigung fehlgeschlagen:", e)));
  return NextResponse.json({ id: res.data.id, checkedIn: res.data.checkedIn ?? false, mirrored: res.data.mirrored ?? false }, { status: 201 });
}
