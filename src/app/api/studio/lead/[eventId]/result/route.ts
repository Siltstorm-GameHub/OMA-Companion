import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canLead, leadUser } from "@/lib/studio/lead-server";
import { buildRoundEntries, cleanLeadPlayers, isLeadWinner, resultsBlockedReason } from "@/lib/studio/lead";
import { applyMatchResult, ApplyMatchResultError } from "@/lib/tournaments/applyMatchResult";
import { closeSubmissionsAfterAdminEntry, isProofUrl, MAX_SCREENSHOTS } from "@/lib/tournaments/matchSubmissions";
import { isStatFormat, statRoundLabel } from "@/lib/tournaments/stat-rounds";
import { tracksMatchWin } from "@/lib/tournaments/match-win-tracking";
import { singleMatchViolation } from "@/lib/series-schedule-server";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };

const parse = (j: string | null) => {
  try { const s = j ? JSON.parse(j) : null; return s && typeof s === "object" ? s as Record<string, unknown> : null; } catch { return null; }
};

/**
 * POST /api/studio/lead/[eventId]/result — Verwalter trägt das Ergebnis einer Runde (Stat-Formate) direkt
 * endgültig ein, z. B. aus einem Scoreboard-Screenshot in OMA Hub Studio.
 * Body: { matchId? | newRound?: true, title?, players: [{ userId, stats, team?: "own"|"enemy" }],
 *         winner?: "own"|"enemy"|"draw", screenshotUrls?: string[] }
 *  - ohne matchId und mit newRound: neue Runde mit den gemeldeten Spielern anlegen
 *  - Spieler, die noch nicht in der Runde stehen, werden aufgenommen (wie "Spieler hinzufügen")
 *  - Match Win: siehe buildRoundEntries (Team A = Team aus Sicht des Screenshots)
 *  - Screenshots: als bestätigte Meldung des Verwalters je Spieler gespeichert (Nachweis in der Ergebnis-Prüfung)
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const user = await leadUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  if (!(await canLead(user, eventId))) return NextResponse.json({ error: "Du verwaltest dieses Event nicht" }, { status: 403, headers: NO_STORE });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Ungültige Eingabe" }, { status: 400 });
  const players = cleanLeadPlayers(body.players);
  const winner = isLeadWinner(body.winner) ? body.winner : null;
  const urls: unknown = body.screenshotUrls ?? [];
  if (!Array.isArray(urls) || urls.length > MAX_SCREENSHOTS || !urls.every(isProofUrl)) {
    return NextResponse.json({ error: `Höchstens ${MAX_SCREENSHOTS} Screenshots als Nachweis` }, { status: 400 });
  }
  if (!players.length) return NextResponse.json({ error: "Keine Spieler angegeben" }, { status: 400 });

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      format: true, statFields: true, seriesId: true, statConfigJson: true, seriesEventConfigJson: true, completionData: true,
      tournamentStatus: true, status: true, startAt: true, series: { select: { seriesStatConfig: true } },
    },
  });
  if (!event) return NextResponse.json({ error: "Event nicht gefunden" }, { status: 404 });
  if (!isStatFormat(event.format)) {
    return NextResponse.json({ error: "Direkt eintragen geht in der App bisher nur bei Runden mit Stat-Werten." }, { status: 400 });
  }
  // Ab dem Starttermin bis zum Abschluss auf der Website — kein eigenes "Turnier starten" nötig
  const blocked = resultsBlockedReason(event);
  if (blocked) return NextResponse.json({ error: blocked }, { status: 409 });
  if (event.tournamentStatus !== "active") {
    // Läuft ab jetzt auch auf der Website als Turnier (Spielplan, Ergebnis-Prüfung)
    await prisma.event.update({ where: { id: eventId }, data: { tournamentStatus: "active" } });
  }
  const trackMatchWin = tracksMatchWin({ ...event, seriesStatConfig: event.series?.seriesStatConfig ?? null });

  // Runde bestimmen oder neu anlegen
  let matchId = typeof body.matchId === "string" ? body.matchId : null;
  if (!matchId) {
    if (body.newRound !== true) return NextResponse.json({ error: "Runde fehlt" }, { status: 400 });
    const single = await singleMatchViolation(eventId);
    if (single) return NextResponse.json({ error: single }, { status: 409 });
    const max = await prisma.match.aggregate({ where: { eventId }, _max: { position: true } });
    const created = await prisma.match.create({
      data: {
        eventId, round: 1, position: (max._max.position ?? 0) + 1,
        title: typeof body.title === "string" && body.title.trim() ? body.title.trim().slice(0, 100) : null,
      },
      select: { id: true },
    });
    matchId = created.id;
  }
  const match = await prisma.match.findFirst({ where: { id: matchId, eventId }, select: { id: true, position: true, title: true, entries: { select: { id: true, userId: true, statsJson: true } } } });
  if (!match) return NextResponse.json({ error: "Runde nicht gefunden" }, { status: 404 });

  // Fehlende Spieler aufnehmen (Turnier-Teilnehmer + Eintrag in der Runde)
  const have = new Set(match.entries.map((e) => e.userId));
  const missing = players.filter((p) => !have.has(p.userId)).map((p) => p.userId);
  if (missing.length) {
    const known = await prisma.user.findMany({ where: { id: { in: missing } }, select: { id: true } });
    if (known.length !== missing.length) return NextResponse.json({ error: "Unbekannter Spieler" }, { status: 400 });
    const parts = await prisma.tournamentParticipant.findMany({ where: { eventId, userId: { in: missing } }, select: { userId: true } });
    let seed = await prisma.tournamentParticipant.count({ where: { eventId } });
    for (const uid of missing) {
      if (!parts.some((p) => p.userId === uid)) await prisma.tournamentParticipant.create({ data: { eventId, userId: uid, seed: ++seed } });
      const e = await prisma.matchEntry.create({ data: { matchId: match.id, userId: uid }, select: { id: true, userId: true, statsJson: true } });
      match.entries.push(e);
    }
  }

  const entries = buildRoundEntries({
    entries: match.entries.map((e) => ({ id: e.id, userId: e.userId, stats: parse(e.statsJson) })),
    players, trackMatchWin, winner,
  });
  try {
    await applyMatchResult({
      eventId, matchId: match.id,
      entries: entries as { id: string; statsJson: Record<string, number> | null }[],
      actor: { id: user.id, label: "Verwalter (OMA Hub Studio)" },
    });
  } catch (err) {
    if (err instanceof ApplyMatchResultError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
  await closeSubmissionsAfterAdminEntry(eventId, match.id, user.id);

  // Nachweis: Screenshots als bestätigte Meldung des Verwalters je Spieler
  if (urls.length) {
    const now = new Date();
    const statsOf = new Map(entries.map((e) => [match.entries.find((x) => x.id === e.id)?.userId, e.statsJson]));
    for (const p of players) {
      const forUserId = p.userId === user.id ? "" : p.userId;
      const data = {
        eventId, statsJson: statsOf.get(p.userId) ? JSON.stringify(statsOf.get(p.userId)) : null,
        screenshotUrls: JSON.stringify(urls), status: "approved", applied: false,
        reviewedById: user.id, reviewedAt: now, reviewNote: "Vom Verwalter in OMA Hub Studio eingetragen",
        ocrJson: null, originalJson: null, note: null, score1: null, score2: null, placement: null, score: null,
      };
      await prisma.matchResultSubmission.upsert({
        where: { matchId_userId_forUserId: { matchId: match.id, userId: user.id, forUserId } },
        create: { ...data, matchId: match.id, userId: user.id, forUserId },
        update: data,
      });
    }
  }

  return NextResponse.json({ ok: true, matchId: match.id, label: statRoundLabel(match), players: players.length, added: missing.length }, { headers: NO_STORE });
}
