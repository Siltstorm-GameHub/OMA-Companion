import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStudioUser } from "@/lib/studio/auth";
import { resolveGameKey } from "@/lib/studio/calibration";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Namen im Spiel (je Spiel einer) für die Ergebniserkennung im Scoreboard. Teilnehmer und Verwalter eines Events
 * sehen sie in der Desktop-App, damit beim Einlesen eines Scoreboards die Zeilen den Teilnehmern zugeordnet werden.
 *   GET  /api/studio/identities          -> { identities: [{ game, name }] } (eigene)
 *   PUT  /api/studio/identities { game, name }  (leerer Name = löschen)
 */
export async function GET(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  const rows = await prisma.gameIdentity.findMany({ where: { userId: user.id }, orderBy: { gameName: "asc" }, take: 200 });
  return NextResponse.json({ identities: rows.map((r) => ({ game: r.gameName, key: r.gameKey, name: r.name })) }, { headers: NO_STORE });
}

export async function PUT(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  const body = await req.json().catch(() => null);
  const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, max) : "");
  const game = await resolveGameKey(clean(body?.game, 80));
  if (!game) return NextResponse.json({ error: "Spiel fehlt." }, { status: 400, headers: NO_STORE });
  const name = clean(body?.name, 40);
  if (!name) {
    await prisma.gameIdentity.deleteMany({ where: { userId: user.id, gameKey: game.key } });
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  }
  await prisma.gameIdentity.upsert({
    where: { userId_gameKey: { userId: user.id, gameKey: game.key } },
    create: { userId: user.id, gameKey: game.key, gameName: game.name, name },
    update: { gameName: game.name, name },
  });
  return NextResponse.json({ ok: true, game: game.name }, { headers: NO_STORE });
}
