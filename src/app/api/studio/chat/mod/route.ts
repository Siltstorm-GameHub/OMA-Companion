import { NextRequest, NextResponse } from "next/server";
import { getStudioUser } from "@/lib/studio/auth";
import { moderateChat } from "@/lib/twitch-broadcaster";
import { parseModAction, createChatLimiter } from "@/lib/studio/chat";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const limiter = createChatLimiter();

/**
 * POST /api/studio/chat/mod — Moderieren aus OMA Hub Studio (z. B. vom Touchscreen-Widget):
 * { action: "delete", broadcasterId, messageId } | { action: "timeout", broadcasterId, userId, duration, reason? }
 * | { action: "ban", broadcasterId, userId, reason? } | { action: "unban", broadcasterId, userId }.
 * Moderator ist immer der eigene Twitch-Login des Streamers; Twitch prüft, ob er im Kanal Mod ist.
 */
export async function POST(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  const parsed = parseModAction(await req.json().catch(() => null));
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400, headers: NO_STORE });
  const ok = limiter.take(user.id);
  if (ok !== true) return NextResponse.json({ error: "Zu viele Aktionen – kurz warten", retryMs: ok }, { status: 429, headers: NO_STORE });
  const r = await moderateChat(user.id, parsed);
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: r.status, headers: NO_STORE });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
