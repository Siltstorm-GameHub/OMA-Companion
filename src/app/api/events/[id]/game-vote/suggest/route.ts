import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { suggestCandidate, suggestableGames } from "@/lib/game-vote/service";

/** GET — Spiele zum Vorschlagen (passend zur Reihe; falsches Genre ist markiert, aber nicht wählbar). */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht eingeloggt" }, { status: 401 });
  const { id } = await params;
  return NextResponse.json({ games: await suggestableGames(id) });
}

/** POST { gameId } — Spiel vorschlagen: kommt direkt in die Abstimmung, wenn es zu den erlaubten Spielgenres passt. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht eingeloggt" }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => ({})) as { gameId?: unknown };
  const result = await suggestCandidate(user.id, id, body.gameId);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}
