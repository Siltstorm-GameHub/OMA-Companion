/**
 * Multichat in OMA Hub Studio: Twitch-Ereignisse des eigenen Kanals (Follow, Sub, Gift, Cheer, Raid) für die
 * Chat-Anzeige und automatische Chat-Nachrichten, die der Streamer in der App selbst einschaltet.
 * Senden geht nur mit dem Twitch-Login im Profil samt Recht "user:write:chat" — die Nachricht kommt vom
 * eigenen Twitch-Konto des Streamers. Die App schreibt nur, was der Streamer dort eingestellt hat.
 */

export const WRITE_SCOPE = "user:write:chat";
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
