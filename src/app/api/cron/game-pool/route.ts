import { NextRequest, NextResponse } from "next/server";
import { refreshDiscoverPool } from "@/lib/games/discover-pool";
import { refreshDiscoverCache } from "@/lib/games/discover-cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function isAuthorized(req: NextRequest): boolean {
  return req.headers.get("authorization") === `Bearer ${process.env.CRON_SECRET}`;
}

// GameSwipe-Entdecken-Pool wachsen lassen: Steams Topseller je Mehrspieler-Tag weiterblättern und die
// Details der beliebtesten offenen Kandidaten nachladen (lib/games/discover-pool.ts). Zweimal täglich
// (05:55 und 17:55 UTC) per Vercel Cron — zwischen game-trends und game-discover.
export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await refreshDiscoverPool();
  refreshDiscoverCache("games-discover-pool");
  // Zusammenfassung ins Vercel-Log — so sieht man, ob der Nachschub stimmt
  console.log("[games] Cron game-pool", JSON.stringify(result));
  return NextResponse.json(result);
}
