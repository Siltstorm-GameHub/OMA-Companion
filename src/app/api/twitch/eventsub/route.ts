import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { eventSubSecret } from "@/lib/twitch-broadcaster";
import { recordTwitchEvent, type NewTwitchEvent } from "@/lib/twitch-events";

export const dynamic = "force-dynamic";

/** Nachrichten älter als das gelten als Wiederholung (Replay-Schutz laut Twitch-Doku). */
const MAX_AGE_MS = 10 * 60_000;

type Notification = {
  subscription: { type: string; condition: Record<string, string> };
  event: Record<string, unknown>;
  challenge?: string;
};

const str = (v: unknown) => (typeof v === "string" ? v : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Twitch-Ereignis → gespeichertes Ereignis (null = ignorieren). */
function mapEvent(type: string, e: Record<string, unknown>): Omit<NewTwitchEvent, "userId" | "messageId"> & { broadcasterId: string | null } | null {
  const broadcasterId = str(e.broadcaster_user_id);
  const anonymous = e.is_anonymous === true;
  switch (type) {
    case "channel.follow":
      return { broadcasterId, type: "follow", name: str(e.user_name) ?? "Jemand", twitchUserId: str(e.user_id) };
    case "channel.subscribe":
      // Verschenkte Subs kommen gesammelt über channel.subscription.gift — sonst ein Alert je Empfänger.
      if (e.is_gift === true) return null;
      return { broadcasterId, type: "sub", name: str(e.user_name) ?? "Jemand", twitchUserId: str(e.user_id), amount: 1, tier: str(e.tier) };
    case "channel.subscription.message": {
      const msg = e.message as { text?: unknown } | undefined;
      return {
        broadcasterId, type: "sub", name: str(e.user_name) ?? "Jemand", twitchUserId: str(e.user_id),
        amount: num(e.cumulative_months) ?? 1, tier: str(e.tier), message: str(msg?.text),
      };
    }
    case "channel.subscription.gift":
      return {
        broadcasterId, type: "gift", name: anonymous ? "Anonym" : str(e.user_name) ?? "Jemand",
        twitchUserId: anonymous ? null : str(e.user_id), amount: num(e.total) ?? 1, tier: str(e.tier),
      };
    case "channel.cheer":
      return {
        broadcasterId, type: "cheer", name: anonymous ? "Anonym" : str(e.user_name) ?? "Jemand",
        twitchUserId: anonymous ? null : str(e.user_id), amount: num(e.bits), message: str(e.message),
      };
    case "channel.raid":
      return {
        broadcasterId: str(e.to_broadcaster_user_id), type: "raid", name: str(e.from_broadcaster_user_name) ?? "Jemand",
        twitchUserId: str(e.from_broadcaster_user_id), amount: num(e.viewers),
      };
    default:
      return null;
  }
}

/**
 * EventSub-Webhook (Twitch → OMA): Follows, Subs, Geschenk-Subs, Bits und Raids der Streamer,
 * die sich im Profil mit Twitch angemeldet haben. Jede Nachricht ist per HMAC signiert.
 */
export async function POST(req: NextRequest) {
  const body = await req.text();
  const id = req.headers.get("twitch-eventsub-message-id") ?? "";
  const timestamp = req.headers.get("twitch-eventsub-message-timestamp") ?? "";
  const signature = req.headers.get("twitch-eventsub-message-signature") ?? "";
  const kind = req.headers.get("twitch-eventsub-message-type") ?? "";

  const expected = `sha256=${createHmac("sha256", eventSubSecret()).update(id + timestamp + body).digest("hex")}`;
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  if (!id || a.length !== b.length || !timingSafeEqual(a, b)) return new Response("Bad signature", { status: 403 });
  const sentAt = Date.parse(timestamp);
  if (!Number.isFinite(sentAt) || Math.abs(Date.now() - sentAt) > MAX_AGE_MS) return new Response("Too old", { status: 403 });

  let n: Notification;
  try { n = JSON.parse(body) as Notification; } catch { return new Response("Bad JSON", { status: 400 }); }

  if (kind === "webhook_callback_verification") {
    return new Response(n.challenge ?? "", { status: 200, headers: { "Content-Type": "text/plain" } });
  }

  if (kind === "revocation") {
    // Abo von Twitch beendet (Zugriff entzogen, Konto gesperrt …) → Abfrage-Modus, Profil zeigt es an.
    const bid = n.subscription.condition.broadcaster_user_id ?? n.subscription.condition.to_broadcaster_user_id;
    if (bid) await prisma.twitchBroadcaster.updateMany({ where: { twitchUserId: bid }, data: { eventSubAt: null } });
    return new Response(null, { status: 204 });
  }

  if (kind === "notification") {
    const mapped = mapEvent(n.subscription.type, n.event ?? {});
    if (mapped?.broadcasterId) {
      const owner = await prisma.twitchBroadcaster.findUnique({ where: { twitchUserId: mapped.broadcasterId }, select: { userId: true } });
      if (owner) {
        const { broadcasterId: _ignored, ...event } = mapped;
        void _ignored;
        await recordTwitchEvent({ ...event, userId: owner.userId, messageId: id });
      }
    }
  }
  // Immer schnell 2xx — sonst wiederholt Twitch und deaktiviert das Abo irgendwann.
  return new Response(null, { status: 204 });
}
