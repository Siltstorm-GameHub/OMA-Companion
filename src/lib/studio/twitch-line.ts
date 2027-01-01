/**
 * Direkte Leitung von OMA Hub Studio zu Twitch (EventSub-WebSocket): Die App öffnet die Verbindung selbst und bekommt
 * Follows, Subs, Bits und Raids ohne Umweg. Anmelden kann die Ereignisse nur, wer den Twitch-Zugang des Streamers hat –
 * das macht die Webseite, der Zugang verlässt den Server nie.
 */

/** Sitzungs-Kennung aus der Begrüßung von Twitch. */
export function parseLineSession(body: unknown): string | null {
  const s = body && typeof body === "object" ? (body as { session?: unknown }).session : null;
  return typeof s === "string" && /^[\w-]{8,200}$/.test(s) ? s : null;
}

/** Nutzer-ID bei Twitch (für das Profilbild im Alert). */
export const parseTwitchId = (v: string | null): string | null => (v && /^\d{1,20}$/.test(v) ? v : null);
