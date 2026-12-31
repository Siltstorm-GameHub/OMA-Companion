import { invalidateDirectChannels } from "@/lib/overlay-clips";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/roles";
import { BROADCASTER_SCOPES, disconnectBroadcaster, ensureEventSub, eventSubCallbackUrl } from "@/lib/twitch-broadcaster";
import { invalidateTwitchOverlay } from "@/lib/twitch-events";

export const dynamic = "force-dynamic";

/** Status des Twitch-Logins fürs Profil: verbunden? Echtzeit (Webhook) aktiv? */
export async function GET() {
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  let row = await prisma.twitchBroadcaster.findUnique({
    where: { userId: me.id }, select: { login: true, scopes: true, eventSubAt: true, followerTotal: true, createdAt: true },
  });
  // Abos fehlen (z.B. von Twitch widerrufen oder Login lief lokal): beim Öffnen erneut versuchen.
  if (row && !row.eventSubAt && eventSubCallbackUrl()) {
    await ensureEventSub(me.id).catch(() => false);
    row = await prisma.twitchBroadcaster.findUnique({
      where: { userId: me.id }, select: { login: true, scopes: true, eventSubAt: true, followerTotal: true, createdAt: true },
    });
  }
  if (!row) return NextResponse.json({ connected: false });
  const scopes = row.scopes.split(" ");
  return NextResponse.json({
    connected: true,
    login: row.login,
    realtime: !!row.eventSubAt,
    followers: row.followerTotal,
    missingScopes: BROADCASTER_SCOPES.filter(s => !scopes.includes(s)),
    since: row.createdAt.toISOString(),
  });
}

/** Twitch-Login trennen — der Kanalname im Profil bleibt erhalten. */
export async function DELETE() {
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await disconnectBroadcaster(me.id);
  invalidateTwitchOverlay(me.id);
  invalidateDirectChannels();
  return NextResponse.json({ connected: false });
}
