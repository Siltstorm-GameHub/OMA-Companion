import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStudioUser } from "@/lib/studio/auth";
import { sendChatMessage } from "@/lib/twitch-broadcaster";
import { pollIfDue } from "@/lib/twitch-events";
import { WRITE_SCOPE, MOD_SCOPES, parseChatMessage, eventsSince, createChatLimiter, mapChatEvents } from "@/lib/studio/chat";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const limiter = createChatLimiter();

/**
 * GET /api/studio/chat?since=<ms> — Twitch-Login-Status (canWrite = darf Chat-Nachrichten senden) und
 * Ereignisse des eigenen Kanals seit "since" (Follow, Sub, Gift, Cheer, Raid; höchstens 10 Minuten zurück).
 * Die App fragt das alle paar Sekunden ab, solange der Multichat läuft — deshalb nur zwei kleine Abfragen.
 */
export async function GET(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  const row = await prisma.twitchBroadcaster.findUnique({ where: { userId: user.id }, select: { login: true, scopes: true } });
  if (!row) return NextResponse.json({ twitch: { connected: false }, events: [], profileUrl: `${req.nextUrl.origin}/profile` }, { headers: NO_STORE });
  // Ohne Webhook kommen neue Follower nur über die Abfrage – im Hintergrund anstoßen
  void pollIfDue(user.id).catch(() => {});
  const rows = await prisma.twitchStreamEvent.findMany({
    where: { userId: user.id, createdAt: { gt: eventsSince(req.nextUrl.searchParams.get("since")) } },
    orderBy: { createdAt: "asc" }, take: 30,
    select: { id: true, type: true, name: true, amount: true, tier: true, message: true, test: true, createdAt: true },
  });
  return NextResponse.json({
    twitch: {
      connected: true, login: row.login, canWrite: row.scopes.split(" ").includes(WRITE_SCOPE),
      canMod: MOD_SCOPES.every(s => row.scopes.split(" ").includes(s)),
    },
    events: mapChatEvents(rows),
    profileUrl: `${req.nextUrl.origin}/profile`,
  }, { headers: NO_STORE });
}

/** POST /api/studio/chat — { message } im eigenen Twitch-Chat senden (vom Twitch-Konto des Streamers). */
export async function POST(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  const parsed = parseChatMessage(await req.json().catch(() => null));
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400, headers: NO_STORE });
  const ok = limiter.take(user.id);
  if (ok !== true) return NextResponse.json({ error: "Zu viele Nachrichten – kurz warten", retryMs: ok }, { status: 429, headers: NO_STORE });
  const r = await sendChatMessage(user.id, parsed.message);
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: r.status, headers: NO_STORE });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
