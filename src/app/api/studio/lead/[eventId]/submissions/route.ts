import { NextRequest, NextResponse } from "next/server";
import { canLead, leadUser } from "@/lib/studio/lead-server";
import { loadReviewData } from "@/lib/tournaments/review-data";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };

/**
 * GET /api/studio/lead/[eventId]/submissions — offene Ergebnis-Meldungen der Spieler für die Event-Leitung in
 * OMA Hub Studio (gleiche Daten wie die Prüf-Seite der Verwaltung, nur "pending").
 * Übernehmen, Korrigieren und Ablehnen läuft über PATCH /api/tournaments/[id]/submissions.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const user = await leadUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  if (!(await canLead(user, eventId))) return NextResponse.json({ error: "Du verwaltest dieses Event nicht" }, { status: 403, headers: NO_STORE });
  const data = await loadReviewData(eventId, { onlyPending: true });
  if (!data) return NextResponse.json({ error: "Event nicht gefunden" }, { status: 404, headers: NO_STORE });
  return NextResponse.json({ matches: data.matches, statFields: data.statFields }, { headers: NO_STORE });
}
