import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { registerTeam, TeamEntryError } from "@/lib/team-entries";

// Team-Modus (lib/team-entries.ts): POST { squadId, lineup: userId[] } meldet ein Team mit Lineup an.
// Ist das Team schon gemeldet, wird das Lineup ersetzt.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const { id: eventId } = await params;
  const body = await req.json().catch(() => ({}));
  if (typeof body.squadId !== "string") return NextResponse.json({ error: "Team fehlt" }, { status: 400 });
  try {
    const entry = await registerTeam(user, eventId, body.squadId, body.lineup);
    return NextResponse.json({ ok: true, entryId: entry.id }, { status: 201 });
  } catch (err) {
    if (err instanceof TeamEntryError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
}
