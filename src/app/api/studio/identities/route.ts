import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStudioUser } from "@/lib/studio/auth";
import { canManageEvent } from "@/lib/roles";
import { resolveGameKey } from "@/lib/studio/calibration";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Namen im Spiel (je Spiel einer) für die Ergebniserkennung im Scoreboard. Teilnehmer und Verwalter eines Events
 * sehen sie in der Desktop-App, damit beim Einlesen eines Scoreboards die Zeilen den Teilnehmern zugeordnet werden.
 *   GET  /api/studio/identities          -> { identities: [{ game, name }] } (eigene)
 *   PUT  /api/studio/identities { game, name }  (leerer Name = löschen)
 *   PUT  /api/studio/identities { eventId, userId, name }  Verwalter: Name eines Spielers seines Events
 *        (Spiel = Spiel des Events; der Spieler muss angemeldet, Teilnehmer oder in einem Match sein)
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
  // Verwalter trägt den Namen eines Spielers seines Events ein
  let targetId = user.id;
  let gameName = clean(body?.game, 80);
  const forUser = clean(body?.userId, 64);
  const eventId = clean(body?.eventId, 64);
  // Verwalter trägt sich selbst ein (spielt im eigenen Event mit): Spiel kommt aus dem Event
  if (forUser === user.id && !gameName && eventId) {
    const ev = await prisma.event.findUnique({ where: { id: eventId }, select: { game: true } });
    if (!ev?.game) return NextResponse.json({ error: "Das Event hat kein Spiel." }, { status: 400, headers: NO_STORE });
    gameName = ev.game;
  }
  if (forUser && forUser !== user.id) {
    if (!eventId || !(await canManageEvent(user, eventId))) {
      return NextResponse.json({ error: "Nur Verwalter des Events dürfen Namen anderer Spieler eintragen." }, { status: 403, headers: NO_STORE });
    }
    const ev = await prisma.event.findUnique({
      where: { id: eventId },
      select: {
        game: true,
        registrations: { where: { userId: forUser }, select: { userId: true }, take: 1 },
        participants: { where: { userId: forUser }, select: { userId: true }, take: 1 },
        matches: { where: { OR: [{ player1Id: forUser }, { player2Id: forUser }, { entries: { some: { userId: forUser } } }] }, select: { id: true }, take: 1 },
      },
    });
    if (!ev?.game) return NextResponse.json({ error: "Das Event hat kein Spiel." }, { status: 400, headers: NO_STORE });
    if (!ev.registrations.length && !ev.participants.length && !ev.matches.length) {
      return NextResponse.json({ error: "Der Spieler gehört nicht zu diesem Event." }, { status: 400, headers: NO_STORE });
    }
    targetId = forUser;
    gameName = ev.game;
  }
  const game = await resolveGameKey(gameName);
  if (!game) return NextResponse.json({ error: "Spiel fehlt." }, { status: 400, headers: NO_STORE });
  const name = clean(body?.name, 40);
  if (!name) {
    await prisma.gameIdentity.deleteMany({ where: { userId: targetId, gameKey: game.key } });
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  }
  await prisma.gameIdentity.upsert({
    where: { userId_gameKey: { userId: targetId, gameKey: game.key } },
    create: { userId: targetId, gameKey: game.key, gameName: game.name, name },
    update: { gameName: game.name, name },
  });
  return NextResponse.json({ ok: true, game: game.name }, { headers: NO_STORE });
}
