import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStreamerConfig, getStreamerOverlayPayload, refreshStreamerConfig } from "@/lib/overlay-state";
import { withTogether } from "@/lib/overlay-together";
import { isControlOpen, STUDIO_PRESENCE } from "@/lib/overlay-watch";
import { overlayPace, overlayRev, STUDIO_DATA_SCHEMA } from "@/lib/overlay-data-rules";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
/** Lebenszeichen ("verbunden") höchstens so oft schreiben. */
const PRESENCE_MS = 25_000;
const lastPresence = new Map<string, number>();
/** Bei wem die Live-Steuerung zuletzt offen war: dort keinen gemerkten Stand nehmen. */
const watchedUsers = new Set<string>();

/**
 * Stand des Streamer-Overlays als einzelne Antwort — für OMA Hub Studio, das die Overlay-Seite selbst
 * mitbringt. Anders als der Stream daneben hält das keine Verbindung offen. Der Link-Schlüssel kommt im
 * Header `x-overlay-token`; mit `?rev=` (letzte Kennung) bleibt die Antwort klein, solange sich nichts ändert.
 * `?direct=1`: Die App hat eine eigene Leitung zu Twitch (/api/studio/twitch-line) und darf seltener fragen.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const token = req.headers.get("x-overlay-token");
  if (!token) return NextResponse.json({ error: "Missing token" }, { status: 401, headers: NO_STORE });
  if (watchedUsers.has(userId)) refreshStreamerConfig(userId);
  const stored = await getStreamerConfig(userId);
  if (!stored?.token || stored.token !== token) return NextResponse.json({ error: "Invalid token" }, { status: 403, headers: NO_STORE });

  if (Date.now() - (lastPresence.get(userId) ?? 0) > PRESENCE_MS) {
    lastPresence.set(userId, Date.now());
    await prisma.overlayPresence.upsert({
      where: { userId_scene: { userId, scene: STUDIO_PRESENCE } },
      create: { userId, scene: STUDIO_PRESENCE, isObs: true, lastSeenAt: new Date() },
      update: { isObs: true, lastSeenAt: new Date() },
    }).catch(() => {});
  }

  const [base, watched] = await Promise.all([getStreamerOverlayPayload(userId, stored.config, stored.control), isControlOpen(userId)]);
  if (watched) watchedUsers.add(userId); else watchedUsers.delete(userId);
  if (!base) return NextResponse.json({ error: "Kein Overlay" }, { status: 404, headers: NO_STORE });
  const payload = await withTogether(base, userId, false);
  const rev = overlayRev(payload);
  const head = { schema: STUDIO_DATA_SCHEMA, rev, pace: overlayPace(payload, { watched, direct: req.nextUrl.searchParams.get("direct") === "1" }) };
  return NextResponse.json(req.nextUrl.searchParams.get("rev") === rev ? { ...head, same: true } : { ...head, payload }, { headers: NO_STORE });
}
