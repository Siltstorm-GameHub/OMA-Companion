/**
 * Multichat in OMA Hub Studio: Twitch-Ereignisse des eigenen Kanals (Follow, Sub, Gift, Cheer, Raid) für die
 * Chat-Anzeige und automatische Chat-Nachrichten, die der Streamer in der App selbst einschaltet.
 * Senden geht nur mit dem Twitch-Login im Profil samt Recht "user:write:chat" — die Nachricht kommt vom
 * eigenen Twitch-Konto des Streamers. Die App schreibt nur, was der Streamer dort eingestellt hat.
 */

export const WRITE_SCOPE = "user:write:chat";
/** Moderieren aus OMA Hub Studio: beide Rechte nötig (Nachrichten löschen, Timeout/Bann). */
export const MOD_SCOPES = ["moderator:manage:chat_messages", "moderator:manage:banned_users"];
/** Twitch erlaubt höchstens 500 Zeichen je Nachricht. */
export const MAX_CHAT_CHARS = 500;
/** Ereignisse höchstens so weit zurück (App holt alle paar Sekunden ab). */
export const EVENTS_MAX_AGE_MS = 10 * 60_000;

/** Nachricht prüfen: Zeilenumbrüche zu Leerzeichen, getrimmt, 1–500 Zeichen (Unicode-Zeichen gezählt). */
export function parseChatMessage(body: unknown): { message: string } | { error: string } {
  const raw = body && typeof body === "object" ? (body as { message?: unknown }).message : undefined;
  if (typeof raw !== "string") return { error: "Nachricht fehlt" };
  const message = raw.replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim();
  if (!message) return { error: "Nachricht ist leer" };
  if (Array.from(message).length > MAX_CHAT_CHARS) return { error: `Höchstens ${MAX_CHAT_CHARS} Zeichen` };
  return { message };
}

/** Ab wann Ereignisse geliefert werden: "since" (ms) aus der Abfrage, höchstens EVENTS_MAX_AGE_MS zurück. */
export function eventsSince(param: string | null, now = Date.now()): Date {
  const n = Number(param);
  const min = now - EVENTS_MAX_AGE_MS;
  return new Date(Number.isFinite(n) && n > min ? Math.min(n, now) : min);
}

/**
 * Bremse je Streamer (im Speicher des Servers): mindestens MIN_GAP_MS zwischen zwei Nachrichten und
 * höchstens MAX_PER_WINDOW in WINDOW_MS — schützt vor Fehlern in der App (Twitch erlaubt mehr).
 */
export const MIN_GAP_MS = 1500;
export const WINDOW_MS = 30_000;
export const MAX_PER_WINDOW = 15;

export function createChatLimiter() {
  const sent = new Map<string, number[]>();
  return {
    /** true = darf senden (und zählt die Nachricht), sonst Wartezeit in ms. */
    take(userId: string, now = Date.now()): true | number {
      const list = (sent.get(userId) ?? []).filter(t => now - t < WINDOW_MS);
      const last = list[list.length - 1];
      if (last !== undefined && now - last < MIN_GAP_MS) return MIN_GAP_MS - (now - last);
      if (list.length >= MAX_PER_WINDOW) return WINDOW_MS - (now - list[0]);
      list.push(now);
      sent.set(userId, list);
      return true;
    },
  };
}

export type StudioChatEvent = {
  id: string; type: string; name: string; amount: number | null; tier: string | null; message: string | null; test: boolean; at: number;
};

type EventRow = { id: string; type: string; name: string; amount: number | null; tier: string | null; message: string | null; test: boolean; createdAt: Date };

export function mapChatEvents(rows: EventRow[]): StudioChatEvent[] {
  return rows.map(r => ({
    id: r.id, type: r.type, name: r.name, amount: r.amount, tier: r.tier, message: r.message, test: r.test, at: r.createdAt.getTime(),
  }));
}

/** Twitch: Timeout höchstens zwei Wochen. */
export const MAX_TIMEOUT_SEC = 1_209_600;

export type ModAction =
  | { action: "delete"; broadcasterId: string; messageId: string }
  | { action: "timeout"; broadcasterId: string; userId: string; duration: number; reason?: string }
  | { action: "ban"; broadcasterId: string; userId: string; reason?: string }
  | { action: "unban"; broadcasterId: string; userId: string };

const TWITCH_ID = /^\d{1,20}$/;
const MSG_ID = /^[0-9a-f-]{8,64}$/i;

/** Moderations-Aktion aus der App prüfen (Kanal- und Nutzer-IDs von Twitch, Nachrichten-ID als UUID). */
export function parseModAction(body: unknown): ModAction | { error: string } {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const broadcasterId = String(b.broadcasterId ?? "");
  if (!TWITCH_ID.test(broadcasterId)) return { error: "Kanal fehlt" };
  const reason = typeof b.reason === "string" ? b.reason.replace(/[\r\n\t]+/g, " ").trim().slice(0, 500) : "";
  const userId = String(b.userId ?? "");
  switch (b.action) {
    case "delete": {
      const messageId = String(b.messageId ?? "");
      return MSG_ID.test(messageId) ? { action: "delete", broadcasterId, messageId } : { error: "Nachricht fehlt" };
    }
    case "timeout": {
      if (!TWITCH_ID.test(userId)) return { error: "Nutzer fehlt" };
      const duration = Math.round(Number(b.duration));
      if (!Number.isFinite(duration) || duration < 1 || duration > MAX_TIMEOUT_SEC) return { error: "Dauer zwischen 1 Sekunde und 14 Tagen" };
      return { action: "timeout", broadcasterId, userId, duration, ...(reason ? { reason } : {}) };
    }
    case "ban":
      if (!TWITCH_ID.test(userId)) return { error: "Nutzer fehlt" };
      return { action: "ban", broadcasterId, userId, ...(reason ? { reason } : {}) };
    case "unban":
      if (!TWITCH_ID.test(userId)) return { error: "Nutzer fehlt" };
      return { action: "unban", broadcasterId, userId };
    default:
      return { error: "Unbekannte Aktion" };
  }
}
