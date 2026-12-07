import { NextRequest, NextResponse } from "next/server";
import { requireEventManager } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { applyMatchResult, ApplyMatchResultError } from "@/lib/tournaments/applyMatchResult";
import { closeSubmissionsAfterAdminEntry, confirmProvisionalMatch } from "@/lib/tournaments/matchSubmissions";
import { isStatFormat } from "@/lib/tournaments/stat-rounds";
import { singleMatchViolation } from "@/lib/series-schedule-server";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await params;
  await requireEventManager(eventId);
  const { title, round, position, player1Id, player2Id, scheduledAt, notes, entries } = await req.json();

  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { format: true } });
  const single = await singleMatchViolation(eventId);
  if (single) return NextResponse.json({ error: single }, { status: 409 });
  // Stat-Formate: Rundennummer = position (round bleibt 1), ohne Angabe höchste vergebene Nummer + 1
  const statFormat = isStatFormat(event?.format);
  const resolvedRound = statFormat ? 1 : (round ?? 1);
  let resolvedPosition = Number.isInteger(position) && position > 0 ? position : null;
  if (!resolvedPosition) {
    if (statFormat) {
      const max = await prisma.match.aggregate({ where: { eventId }, _max: { position: true } });
      resolvedPosition = (max._max.position ?? 0) + 1;
    } else {
      const count = await prisma.match.count({ where: { eventId, round: resolvedRound } });
      resolvedPosition = count + 1;
    }
  }

  const match = await prisma.match.create({
    data: {
      eventId,
      round: resolvedRound,
      position: resolvedPosition,
      title: typeof title === "string" && title.trim() ? title.trim() : null,
      scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
      notes: notes ?? null,
      player1Id: player1Id ?? null,
      player2Id: player2Id ?? null,
      entries: entries?.length
        ? {
            create: entries.map((e: { userId?: string; teamId?: string }) => ({
              userId: e.userId ?? null,
              teamId: e.teamId ?? null,
            })),
          }
        : undefined,
    },
    include: { entries: true },
  });

  return NextResponse.json(match, { status: 201 });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await params;
  const user = await requireEventManager(eventId);
  const body = await req.json();
  const { matchId, winnerId, score1, score2, isDraw, entries, action } = body;

  // "Läuft gerade" markieren bzw. beenden (Turnierseite/Overlay heben das Match hervor)
  if (action === "start" || action === "stop") {
    const match = await prisma.match.findFirst({ where: { id: matchId, eventId }, select: { id: true, playedAt: true } });
    if (!match) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });
    if (action === "start" && match.playedAt) {
      return NextResponse.json({ error: "Das Match hat schon ein Ergebnis" }, { status: 400 });
    }
    const updated = await prisma.match.update({
      where: { id: match.id },
      data: { startedAt: action === "start" ? new Date() : null },
    });
    return NextResponse.json(updated);
  }

  // Kampflos: Gegner nicht angetreten → winnerId kommt ohne Tore weiter (im K.O.-Baum rückt er auf)
  if (action === "walkover") {
    const match = await prisma.match.findFirst({
      where: { id: matchId, eventId },
      select: { id: true, player1Id: true, player2Id: true, playedAt: true, leg: true },
    });
    if (!match) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });
    if (!match.player1Id || !match.player2Id) return NextResponse.json({ error: "Beide Gegner müssen feststehen." }, { status: 400 });
    if (match.playedAt) return NextResponse.json({ error: "Das Match hat schon ein Ergebnis. Erst zurücksetzen." }, { status: 409 });
    if (match.leg) return NextResponse.json({ error: "Bei Hin- und Rückspiel bitte beide Spiele eintragen." }, { status: 400 });
    if (winnerId !== match.player1Id && winnerId !== match.player2Id) {
      return NextResponse.json({ error: "Wer kommt weiter? Der Spieler muss in diesem Match stehen." }, { status: 400 });
    }
    try {
      await applyMatchResult({ eventId, matchId, winnerId, score1: null, score2: null, actor: { id: user.id, label: "Admin (kampflos)" } });
    } catch (err) {
      if (err instanceof ApplyMatchResultError) return NextResponse.json({ error: err.message }, { status: err.status });
      throw err;
    }
    const updated = await prisma.match.update({ where: { id: match.id }, data: { walkover: true } });
    await closeSubmissionsAfterAdminEntry(eventId, match.id, user.id);
    return NextResponse.json(updated);
  }

  // Vorläufiges Ergebnis (Spieler-Meldung) direkt bestätigen
  if (action === "confirm") {
    try {
      return NextResponse.json({ confirmed: await confirmProvisionalMatch(eventId, matchId, user.id) });
    } catch (err) {
      if (err instanceof ApplyMatchResultError) return NextResponse.json({ error: err.message }, { status: err.status });
      throw err;
    }
  }

  // Stat-Formate: Rundennummer und Zusatz einer bestehenden Runde nachträglich ändern
  if (action === "meta") {
    const { position, title } = body as { position?: unknown; title?: unknown };
    if (!Number.isInteger(position) || (position as number) < 1 || (position as number) > 9999) {
      return NextResponse.json({ error: "Ungültige Rundennummer" }, { status: 400 });
    }
    const match = await prisma.match.findFirst({ where: { id: matchId, eventId }, select: { id: true } });
    if (!match) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });
    const updated = await prisma.match.update({
      where: { id: match.id },
      data: {
        position: position as number,
        title: typeof title === "string" && title.trim() ? title.trim().slice(0, 100) : null,
      },
      select: { id: true, position: true, title: true },
    });
    return NextResponse.json(updated);
  }

  try {
    const result = await applyMatchResult({
      eventId, matchId, winnerId, score1, score2, isDraw, entries, action,
      actor: { id: user.id, label: "Admin" },
    });
    // Ergebnis direkt eingetragen: offene Spieler-Meldungen zu diesem Match sind erledigt
    if (action !== "reset") await closeSubmissionsAfterAdminEntry(eventId, matchId, user.id);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof ApplyMatchResultError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    throw err;
  }
}

/** Änderungsprotokoll eines Matches (neueste zuerst): ?matchId=… */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await params;
  await requireEventManager(eventId);
  const matchId = req.nextUrl.searchParams.get("matchId");
  if (!matchId) return NextResponse.json({ error: "matchId fehlt" }, { status: 400 });
  const logs = await prisma.matchResultLog.findMany({
    where: { eventId, matchId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  const actorIds = [...new Set(logs.map(l => l.actorId).filter((id): id is string => !!id))];
  const actors = new Map((await prisma.user.findMany({
    where: { id: { in: actorIds } },
    select: { id: true, username: true, name: true },
  })).map(u => [u.id, u.username ?? u.name ?? "?"]));
  return NextResponse.json(logs.map(l => ({
    id: l.id,
    action: l.action,
    actor: l.actorId ? `${actors.get(l.actorId) ?? "?"} (${l.actorLabel})` : l.actorLabel,
    before: l.beforeJson ? JSON.parse(l.beforeJson) : null,
    after: l.afterJson ? JSON.parse(l.afterJson) : null,
    createdAt: l.createdAt,
  })));
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await params;
  await requireEventManager(eventId);
  const { matchId } = await req.json();
  // nur Matches dieses Events (der Verwalter könnte sonst fremde Matches löschen)
  const { count } = await prisma.match.deleteMany({ where: { id: String(matchId ?? ""), eventId } });
  if (!count) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });
  return NextResponse.json({ ok: true });
}

/** Spieler zu einem (auch laufenden) Match hinzufügen oder daraus entfernen. */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await params;
  await requireEventManager(eventId);
  const { matchId, action, userId } = await req.json();
  if (!matchId || !userId || (action !== "add" && action !== "remove")) {
    return NextResponse.json({ error: "Ungültige Eingabe" }, { status: 400 });
  }
  const match = await prisma.match.findFirst({ where: { id: matchId, eventId }, select: { id: true } });
  if (!match) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });

  if (action === "add") {
    // Später angemeldete Spieler sind evtl. noch keine Turnier-Teilnehmer → hier automatisch aufnehmen.
    let newParticipant = null;
    const participant = await prisma.tournamentParticipant.findUnique({
      where: { eventId_userId: { eventId, userId } },
      select: { userId: true },
    });
    if (!participant) {
      const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
      if (!user) return NextResponse.json({ error: "User nicht gefunden" }, { status: 404 });
      const count = await prisma.tournamentParticipant.count({ where: { eventId } });
      newParticipant = await prisma.tournamentParticipant.create({
        data: { eventId, userId, seed: count + 1 },
        include: { user: { select: { id: true, name: true, username: true, image: true } } },
      });
    }
    const existing = await prisma.matchEntry.findFirst({ where: { matchId, userId }, select: { id: true } });
    if (existing) return NextResponse.json({ error: "Bereits im Match" }, { status: 409 });
    const entry = await prisma.matchEntry.create({ data: { matchId, userId } });
    return NextResponse.json({ entry, participant: newParticipant }, { status: 201 });
  }

  await prisma.matchEntry.deleteMany({ where: { matchId, userId } });
  return NextResponse.json({ ok: true });
}
