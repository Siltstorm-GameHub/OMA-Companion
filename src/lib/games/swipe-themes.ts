/**
 * GameSwipe-Themen-Stapel — client-sicher. Ein Thema filtert den ganzen Stapel (Liste, Drop und Entdecken)
 * auf passende Karten, z.B. nur Koop-Spiele oder nur Kostenloses. Die Reihenfolge bleibt die des Stapels.
 */

export const SWIPE_THEMES = {
  sale:     { label: "Angebote",            hint: "Gerade reduziert oder gratis — Wunschspiele zuerst" },
  coop:     { label: "Koop-Abend",          hint: "Gemeinsam statt gegeneinander" },
  pvp:      { label: "Gegeneinander",       hint: "PvP und Wettkampf" },
  free:     { label: "Kostenlos",           hint: "Free-to-Play und Gratis-Aktionen" },
  cheap:    { label: "Unter 10 €",          hint: "Aktueller Steam-Preis höchstens 10 €" },
  survival: { label: "Survival & Server",   hint: "Survival, Sandbox und Spiele für einen OMA-Server" },
  big:      { label: "Große Runden",        hint: "Ab 8 Spielern" },
} as const;

export type SwipeTheme = keyof typeof SWIPE_THEMES;
export const SWIPE_THEME_KEYS = Object.keys(SWIPE_THEMES) as SwipeTheme[];

export function isSwipeTheme(v: unknown): v is SwipeTheme {
  return typeof v === "string" && v in SWIPE_THEMES;
}

export interface ThemeFields {
  modes: readonly string[];
  genres: readonly string[];
  isFree: boolean | null;
  priceCents: number | null;
  maxPlayers: number | null;
  /** Nur Listen-Spiele (server-candidates.ts) */
  serverCapable?: boolean | null;
  /** Steam-Rabatt in Prozent (0 = kein Angebot) */
  discountPercent?: number;
  /** Laufende Gratis-Aktion (Entdecken-Karte "free" bzw. Listen-Spiel mit Hinweis "free") */
  freePromo?: boolean;
}

const CHEAP_MAX_CENTS = 1000;

export function matchesTheme(theme: SwipeTheme, f: ThemeFields): boolean {
  switch (theme) {
    case "sale": return (f.discountPercent ?? 0) > 0 || !!f.freePromo;
    case "coop": return f.modes.includes("coop");
    case "pvp": return f.modes.includes("pvp");
    case "free": return f.isFree === true || !!f.freePromo;
    case "cheap": return f.isFree !== true && !f.freePromo && f.priceCents !== null && f.priceCents > 0 && f.priceCents <= CHEAP_MAX_CENTS;
    case "survival": return f.serverCapable === true || f.genres.includes("survival") || f.genres.includes("sandbox");
    case "big": return (f.maxPlayers ?? 0) >= 8;
  }
}
