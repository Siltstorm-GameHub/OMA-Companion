import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { dispatchNotification } from "@/lib/notify-dispatch";
import { fromDatetimeLocalBerlin } from "@/lib/time";
import { isYearReviewAnnouncementWindow } from "@/lib/year-review-prompt";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Merker, für welches Jahr die Meldung schon raus ist (BotConfig). */
const DONE_KEY = "year_review_announced_year";

/**
 * Discord-Meldung "Eure Jahresrückblicke sind da" (Regel year_review_ready, Text im Admin anpassbar).
 * Läuft laut vercel.json täglich in der ersten Januarwoche; postet einmal je Jahr — fällt der erste
 * Lauf aus, holt ihn der nächste Tag nach. Dazu Community-Zahlen des Vorjahres als Platzhalter.
 */
export async function GET(req: NextRequest) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const window = isYearReviewAnnouncementWindow();
  if (!window) return NextResponse.json({ ok: true, skipped: "nicht in der ersten Januarwoche" });
  const { year } = window;

  const done = await prisma.botConfig.findUnique({ where: { key: DONE_KEY } });
  if (done?.value === String(year)) return NextResponse.json({ ok: true, skipped: `für ${year} schon gemeldet` });

  const from = fromDatetimeLocalBerlin(`${year}-01-01T00:00`);
  const to = fromDatetimeLocalBerlin(`${year + 1}-01-01T00:00`);
  const [events, players, handovers] = await Promise.all([
    prisma.event.count({ where: { status: "finished", hidden: false, startAt: { gte: from, lt: to } } }),
    prisma.eventRegistration.findMany({
      where: { role: "player", event: { status: "finished", hidden: false, startAt: { gte: from, lt: to } } },
      distinct: ["userId"], select: { userId: true },
    }).then(r => r.length),
    prisma.wanderpokalReign.count({ where: { startedAt: { gte: from, lt: to }, previousHolderIds: { isEmpty: false } } }),
  ]);

  // Erst merken, dann senden: lieber eine verpasste als eine doppelte Meldung.
  await prisma.botConfig.upsert({ where: { key: DONE_KEY }, create: { key: DONE_KEY, value: String(year) }, update: { value: String(year) } });
  await dispatchNotification("year_review_ready", {
    users: [],
    placeholders: {
      "{year}":      String(year),
      "{events}":    events.toLocaleString("de-DE"),
      "{players}":   players.toLocaleString("de-DE"),
      "{handovers}": handovers.toLocaleString("de-DE"),
    },
    discordColor: 0x8b5cf6,
  });
  return NextResponse.json({ ok: true, year, events, players, handovers });
}
