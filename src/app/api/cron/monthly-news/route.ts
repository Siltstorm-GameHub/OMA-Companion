import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { dispatchNotification } from "@/lib/notify-dispatch";
import { buildIssue, publishMonthlyIssue } from "@/lib/news/service";
import { NEWS_MONTHS, newsSlug } from "@/lib/news/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * OMA Rewind: am 1. jedes Monats um 17:00 UTC (18 Uhr Winterzeit, laut vercel.json) erscheint die
 * Monatsausgabe für den Vormonat — automatisch, ohne Freigabe. Danach einmal Push, In-App und
 * Discord-Kanal (Regel news_monthly_ready, Text im Admin anpassbar).
 * Der Clip des Monats steht dann meist noch zur Wahl; die Folie wird nach der Auswertung von selbst
 * zur Gewinnerfolie (die Folien entstehen live aus den Daten), ohne weitere Meldung.
 * Läuft der Cron doppelt, wird weder die Ausgabe noch die Meldung doppelt angelegt.
 */
export async function GET(req: NextRequest) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { issue, created } = await publishMonthlyIssue(new Date());
  if (!created) return NextResponse.json({ ok: true, skipped: `Ausgabe ${newsSlug(issue.year, issue.month)} gibt es schon` });

  const data = await buildIssue(issue, null, { audience: "public" });
  const highlight = highlightSentence(data.slides);
  const events = data.slides.find(s => s.key === "numbers")?.stats?.[0]?.value ?? 0;
  const users = (await prisma.user.findMany({ where: { deletedAt: null }, select: { id: true } })).map(u => u.id);

  await dispatchNotification("news_monthly_ready", {
    users,
    placeholders: {
      "{month}": NEWS_MONTHS[issue.month - 1],
      "{number}": String(data.number),
      "{events}": events.toLocaleString("de-DE"),
      "{highlight}": highlight,
    },
    urlOverride: `/rewind/${newsSlug(issue.year, issue.month)}/story`,
    discordColor: 0xfb923c,
  });
  return NextResponse.json({ ok: true, issue: newsSlug(issue.year, issue.month), slides: data.slides.length, notified: users.length });
}

/** Ein Satz zum stärksten Highlight für Push und Discord. */
function highlightSentence(slides: { kind: string; title: string }[]): string {
  const best = slides.find(s => s.kind === "trophy" || s.kind === "winners" || s.kind === "clip" || s.kind === "app");
  return best ? `${best.title.replace(/[.!]+$/, "")}!` : "Sieger, Pokale, Clips, Neues in der App und aus der Gaming-Welt.";
}
