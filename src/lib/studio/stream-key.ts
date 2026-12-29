/**
 * Twitch-Stream-Schlüssel für OMA Hub Studio ("Von Twitch holen"). Das Recht dafür bekommt die Webseite nur, wenn der
 * Streamer die Anmeldung aus der App heraus startet (?streamKey=1) — nicht bei jedem Twitch-Login.
 * Der Schlüssel wird nur durchgereicht: nie speichern, nie ins Log schreiben.
 * Hier nur die reinen Hilfen — testbar ohne Netz.
 */

export const STREAM_KEY_SCOPE = "channel:read:stream_key";

export const STREAM_KEY_LOGIN_PATH = "/api/twitch/broadcaster/login?streamKey=1&returnTo=/profile";

export type StreamKeyResult =
  | { key: string; login: string }
  | { need: "login" } // nicht mit Twitch angemeldet oder das Recht fehlt noch
  | { error: string; status: number };

export const hasStreamKeyScope = (scopes: string) => scopes.split(" ").includes(STREAM_KEY_SCOPE);

/** Antwort von Helix "Get Stream Key" umformen. */
export function streamKeyFromTwitch(status: number, body: unknown, login: string): StreamKeyResult {
  if (status === 401) return { need: "login" };
  if (status === 403) {
    return { error: "Twitch gibt für dieses Konto noch keinen Schlüssel heraus. Im Creator-Dashboard fehlt ein Schritt zum Streamen (z. B. die Zwei-Faktor-Anmeldung).", status: 422 };
  }
  const key = (body as { data?: { stream_key?: unknown }[] } | null)?.data?.[0]?.stream_key;
  if (status !== 200 || typeof key !== "string" || !key) return { error: "Twitch hat keinen Schlüssel geliefert – bitte später noch einmal versuchen", status: 502 };
  return { key, login };
}
