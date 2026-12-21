import { NextRequest, NextResponse } from "next/server";
import { teamEntriesAsUsers } from "@/lib/team-entries";
import { prisma } from "@/lib/prisma";
import { requireWidgetKey } from "@/lib/widgetAuth";
import { singleMatchViolation } from "@/lib/series-schedule-server";
import { isStatFormat } from "@/lib/tournaments/stat-rounds";

type UserLite = { id: string; name: string | null; username: string | null; image: string | null; rankPoints: number };

function displayNameOf(u: UserLite | undefined | null): string {
  return u?.username ?? u?.name ?? "Unbekannt";
}

function userSummary(u: UserLite | undefined | null) {
  return {
    displayName: displayNameOf(u),
    image: u?.image ?? null,
    rankPoints: u?.rankPoints ?? 0,
  };
}

/**
 * POST /api/widget/events/[id]/matches
 * Body: { position?: number, round?: number, player1Id?: string, player2Id?: string, entries?: { userId: string }[] }
 *
 * Legt ein neues Match an — identische Semantik zu POST /api/tournaments/[id]/matches
 * (src/app/api/tournaments/[id]/matches/route.ts):
 *   - Stat-Formate (ffa, coop_stats, avg_stats): Match-Nummer = `position`, `round` bleibt 1
 *     (siehe lib/tournaments/stat-rounds.ts). Ältere Widgets schicken die Nummer in `round` — sie
 *     wird dann als Nummer übernommen. Ohne Angabe: höchste vergebene Nummer + 1.
 *   - Übrige Formate: `round` wie angegeben, `position` = count(Matches dieser Runde) + 1.
 * `player1Id`/`player2Id` für 1v1-Formate, `entries` für ffa/coop_stats/avg_stats.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const unauthorized = requireWidgetKey(req);
  if (unauthorized) return unauthorized;

  const { id: eventId } = await params;
  const { round, position, player1Id, player2Id, entries } = await req.json();
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { format: true } });
  if (!event) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });
  const single = await singleMatchViolation(eventId);
  if (single) return NextResponse.json({ error: single }, { status: 409 });

  const validNumber = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0 && (v as number) <= 9999;
  const statFormat = isStatFormat(event.format);
  const resolvedRound = statFormat ? 1 : (validNumber(round) ? round : 1);
  let resolvedPosition = validNumber(position) ? position : statFormat && validNumber(round) ? round : null;
  if (!resolvedPosition) {
    if (statFormat) {
      const max = await prisma.match.aggregate({ where: { eventId }, _max: { position: true } });
      resolvedPosition = (max._max.position ?? 0) + 1;
    } else {
      resolvedPosition = (await prisma.match.count({ where: { eventId, round: resolvedRound } })) + 1;
    }
  }

  const match = await prisma.match.create({
    data: {
      eventId,
      round: resolvedRound,
      position: resolvedPosition,
      player1Id: player1Id ?? null,
      player2Id: player2Id ?? null,
      entries:
        entries?.length
          ? { create: entries.map((e: { userId?: string }) => ({ userId: e.userId ?? null })) }
          : undefined,
    },
    include: { entries: true },
  });

  const userIds = [match.player1Id, match.player2Id, ...match.entries.map((e) => e.userId)].filter(
    (id): id is string => !!id
  );
  const users = userIds.length
    ? await prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, name: true, username: true, image: true, rankPoints: true },
      })
    : [];
  const userMap = new Map(users.map((u) => [u.id, u]));
  // Team-Modus: im Spielplan stehen Team-Meldungen (lib/team-entries.ts) — als "User" mit Teamnamen
  for (const [id, t] of await teamEntriesAsUsers([...new Set([match.player1Id, match.player2Id].filter((x): x is string => !!x && !userMap.has(x)))])) userMap.set(id, t);
  const resolvePlayer = (userId: string | null) => (userId ? { id: userId, ...userSummary(userMap.get(userId)) } : null);

  return NextResponse.json(
    {
      id: match.id,
      round: match.round,
      position: match.position,
      player1: resolvePlayer(match.player1Id),
      player2: resolvePlayer(match.player2Id),
      score1: match.score1,
      score2: match.score2,
      winnerId: match.winnerId,
      isDraw: false,
      playedAt: match.playedAt,
      entries: match.entries.map((e) => ({
        id: e.id,
        userId: e.userId,
        ...(e.userId ? userSummary(userMap.get(e.userId)) : { displayName: null, image: null, rankPoints: 0 }),
        teamId: e.teamId,
        placement: e.placement,
        score: e.score,
        statsJson: e.statsJson ? JSON.parse(e.statsJson) : null,
      })),
    },
    { status: 201 }
  );
}
