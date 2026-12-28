import { NextRequest, NextResponse } from "next/server";
import { getDiscoverItems, refreshDiscoverFeeds } from "@/lib/games/discover";
import { refreshDiscoverCache } from "@/lib/games/discover-cache";
import { DISCOVER_SOURCES } from "@/lib/games/deck-plan";
import { ensureWeeklyDrop } from "@/lib/games/drop";
import { notifySwipeUsers } from "@/lib/games/swipe-notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function isAuthorized(req: NextRequest): boolean {
  return req.headers.get("authorization") === `Bearer ${process.env.CRON_SECRET}`;
}

// GameSwipe frisch halten: Entdecken-Feeds neu aufbauen (Gratis-Aktionen bei Epic/Steam, Erscheint bald aus
// IGDB, neu im Game Pass — lib/games/discover.ts), montags den Drop der Woche zusammenstellen (drop.ts) und
// auf den Drop bzw. neue Karten hinweisen (swipe-notify.ts). Täglich um 06:10 UTC per Vercel Cron, nach
// game-list-sync (Preise, Game Pass) und game-trends (Steam-Trends).
export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const feeds = await refreshDiscoverFeeds();
  refreshDiscoverCache("games-discover-feeds");
  const { drop, created } = await ensureWeeklyDrop();
  const notified = await notifySwipeUsers({ dropCreated: created }).catch(err => {
    console.error("[games] GameSwipe-Benachrichtigungen", err);
    return { error: String(err) };
  });
  // Was davon im Stapel landen kann (nach Sperren: Solospiele im Pool, IGDB-Abgleich)
  const available = await getDiscoverItems({ fresh: true })
    .then(items => Object.fromEntries(DISCOVER_SOURCES.map(s => [s, items.filter(i => i.source === s).length])))
    .catch(err => ({ error: String(err) }));
  const result = { feeds, drop: { week: drop.week, items: drop.items.length, created }, notified, available };
  console.log("[games] Cron game-discover", JSON.stringify(result));
  return NextResponse.json(result);
}
