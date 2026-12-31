import { NextRequest, NextResponse } from "next/server";
import { POST as completeEventRoute } from "@/app/api/admin/events/[id]/complete/route";
import { runAutoCompletions, type CompleteCall } from "@/lib/challenge-auto-complete";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Derselbe Abschluss-Endpunkt wie für Verwalter — identische Sperre und Auszahlung */
const complete: CompleteCall = async (eventId, body) => {
  const req = new NextRequest(`http://internal.local/api/admin/events/${eventId}/complete`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${process.env.CRON_SECRET}` },
    body: JSON.stringify(body),
  });
  const res = await completeEventRoute(req, { params: Promise.resolve({ id: eventId }) });
  const data = res.ok ? null : await res.json().catch(() => null) as { error?: string } | null;
  return { ok: res.ok, status: res.status, error: data?.error };
};

/** Alle 15 Minuten: Challenges mit automatischem Abschluss (lib/challenge-auto-complete.ts) */
export async function GET(req: NextRequest) {
  // Ohne Secret könnte der interne Abschluss nicht als Systemaufruf laufen
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await runAutoCompletions(complete);
  return NextResponse.json({ ok: result.failed.length === 0, ...result }, { status: result.failed.length ? 500 : 200 });
}
