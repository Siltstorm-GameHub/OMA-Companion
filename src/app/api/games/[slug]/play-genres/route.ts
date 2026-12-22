import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, hasMinRole } from "@/lib/roles";
import { setPlayGenres } from "@/lib/games/play-genres-server";

/**
 * Spielgenres von Hand zuordnen (nur Mods/Admins). Leere Liste = wieder automatisch.
 * PUT /api/games/[slug]/play-genres  { genres: PlayGenre[] }
 */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht eingeloggt" }, { status: 401 });
  const { slug } = await params;
  const body = await req.json().catch(() => null) as { genres?: unknown } | null;
  const r = await setPlayGenres({ id: user.id, isModerator: hasMinRole(user.role, "moderator") }, slug, body?.genres);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
  return NextResponse.json({ playGenres: r.playGenres, manual: r.manual });
}
