import { createHash } from "crypto";
import type { StreamerOverlayPayload } from "@/components/overlay/types";

/**
 * Regeln der Datenabfrage für das Overlay, das im OMA Hub Studio auf dem PC läuft
 * (/api/overlay/streamer/[userId]/data). Das Programm bringt die Overlay-Seite selbst mit
 * (scripts/build-studio-overlay.mjs) und holt hier nur noch Daten.
 */

/** Form der Daten. Nur erhöhen, wenn ältere mitgelieferte Overlays sie nicht mehr anzeigen können —
 *  das Programm nimmt dann wieder die Webseite, bis es aktualisiert wird. */
export const STUDIO_DATA_SCHEMA = 1;

/** Kennung eines Stands: unverändert = die Antwort bleibt leer. */
export const overlayRev = (payload: StreamerOverlayPayload) => createHash("sha1").update(JSON.stringify(payload)).digest("hex").slice(0, 16);

/**
 * Empfohlener Abstand bis zur nächsten Abfrage: `live` beim Streamen oder Aufnehmen, sonst `idle`.
 * watched = die Live-Steuerung ist gerade offen: Befehle sollen sofort ankommen.
 * direct = die App bekommt Alerts selbst von Twitch und braucht die Webseite dafür nicht.
 */
export function overlayPace(p: Pick<StreamerOverlayPayload, "mode" | "twitch">, { watched = false, direct = false } = {}): { live: number; idle: number } {
  if (watched) return { live: 1000, idle: 1000 };
  if (p.mode === "event") return { live: 3000, idle: 10_000 };
  return { live: p.twitch?.connected && !direct ? 5000 : 10_000, idle: 30_000 };
}
