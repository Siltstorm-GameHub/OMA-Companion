/**
 * Event-Looks: Eine Eventreihe oder ein einzelnes Event kann einen Overlay-Stil vorgeben. Er gilt im
 * Overlay der Streamer, solange sie dieses Event streamen. Reihenfolge: Look des Events > Look der Reihe.
 *
 * Bei OMA Originals ist der Look verbindlich (einheitlicher Auftritt). Bei allen anderen Events ist er ein
 * Vorschlag: Die Streamer legen in ihren Einstellungen fest, ob sie ihn ganz, nur seine Farben oder gar
 * nicht übernehmen. Kamera-Rahmen, Namensbanner und Socials bleiben, wo sie sind — sie nehmen nur die
 * Farben und Formen des Looks an. Bewusst ohne React (Server und Einstellungen nutzen es).
 */
import { resolveTheme, sanitizeTheme, type OverlayTheme } from "./theme";

/** Was ein Streamer mit dem Look eines (Nicht-Original-)Events macht. */
export type EventLookPref = "full" | "colors" | "own";
export const EVENT_LOOK_PREFS: EventLookPref[] = ["full", "colors", "own"];
export const DEFAULT_EVENT_LOOK_PREF: EventLookPref = "full";

export const EVENT_LOOK_PREF_LABELS: Record<EventLookPref, { label: string; hint: string }> = {
  full: { label: "Event-Look übernehmen", hint: "Stil und Farben des Events – dein Overlay passt zum Turnier" },
  colors: { label: "Nur die Farben", hint: "Dein Stil, aber in den Farben des Events" },
  own: { label: "Immer mein Stil", hint: "Event-Looks ignorieren (außer bei OMA Originals)" },
};

/** Look eines Events, wie ihn das Overlay bekommt. */
export type EventLook = {
  theme: OverlayTheme;
  /** OMA Original: Look ist verbindlich. */
  original: boolean;
  /** Von der Reihe geerbt (das Event selbst hat keinen eigenen Look). */
  fromSeries: boolean;
};

export function sanitizeEventLookPref(raw: unknown): EventLookPref {
  return typeof raw === "string" && (EVENT_LOOK_PREFS as string[]).includes(raw) ? raw as EventLookPref : DEFAULT_EVENT_LOOK_PREF;
}

/** Gespeicherter Look (Event.overlayThemeJson / EventSeries.overlayThemeJson) → Theme, null = keiner. */
export function parseLookJson(json: string | null | undefined): OverlayTheme | null {
  if (!json) return null;
  try {
    const raw = JSON.parse(json);
    return raw && typeof raw === "object" ? sanitizeTheme(raw, { originals: true }) : null;
  } catch {
    return null;
  }
}

/** Look für das Event bestimmen: eigener Look vor dem der Reihe. */
export function pickEventLook(eventJson: string | null | undefined, seriesJson: string | null | undefined, original: boolean): EventLook | null {
  const own = parseLookJson(eventJson);
  if (own) return { theme: own, original, fromSeries: false };
  const series = parseLookJson(seriesJson);
  return series ? { theme: series, original, fromSeries: true } : null;
}

export type EffectiveTheme = {
  theme: OverlayTheme;
  /** Woher das Design kommt: eigenes, Event-Look oder eigener Stil in den Event-Farben. */
  source: "own" | "event" | "colors";
  /** Verbindlich (OMA Original) — die Wahl des Streamers zählt nicht. */
  enforced: boolean;
};

/** Welches Design gilt im Overlay? */
export function effectiveOverlayTheme(own: OverlayTheme, look: EventLook | null, pref: EventLookPref): EffectiveTheme {
  if (!look) return { theme: own, source: "own", enforced: false };
  if (look.original) return { theme: look.theme, source: "event", enforced: true };
  if (pref === "full") return { theme: look.theme, source: "event", enforced: false };
  if (pref === "colors") {
    const r = resolveTheme(look.theme);
    return { theme: { ...own, accent: r.accent, accent2: r.accent2 }, source: "colors", enforced: false };
  }
  return { theme: own, source: "own", enforced: false };
}
