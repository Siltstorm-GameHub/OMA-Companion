import { NextRequest, NextResponse } from "next/server";
import { canLead, leadState, leadUser } from "@/lib/studio/lead-server";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };

/**
 * GET /api/studio/lead/[eventId] — Stand eines Events für die Leitung in OMA Hub Studio:
 * Event (Format, Stat-Werte, Match Win), Spieler (mit Namen im Spiel) und alle Matches/Runden.
 * Ändern läuft über die Verwaltungs-Routen (/api/tournaments/[id]/…) und /api/studio/lead/[eventId]/result.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const user = await leadUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  if (!(await canLead(user, eventId))) return NextResponse.json({ error: "Du verwaltest dieses Event nicht" }, { status: 403, headers: NO_STORE });
  const state = await leadState(eventId, req.nextUrl.origin);
  if (!state) return NextResponse.json({ error: "Event nicht gefunden" }, { status: 404, headers: NO_STORE });
  return NextResponse.json(state, { headers: NO_STORE });
}
