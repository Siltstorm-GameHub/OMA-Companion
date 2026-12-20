/**
 * Hintergründe der Pausen-Szene — vom Streamer in den Overlay-Einstellungen wählbar. Bewusst ohne
 * React, damit Server (Prüfen der Auswahl), Overlay und Einstellungs-Vorschau dieselbe Liste nutzen.
 *
 * Die Bilder (public/overlay/pause/*.jpg, 1920×1080, aus dem Canva-Export in voller Qualität mit
 * JPG-Qualität 92 und ohne Farb-Unterabtastung neu kodiert) wurden mit Canva generiert (Design
 * "OMA Overlay – Pausen-Hintergründe"). Kleine Vorschauen (480×270) liegen unter pause/thumbs/. Jedes bekommt im normalen Modus eine eigene, leichte
 * Effekt-Ebene (siehe PauseBackground.tsx, Schlüssel = key); im Leicht-Modus bleiben sie statisch.
 */

import type { ThemePresetKey } from "./theme";

export type PauseBackground = {
  key: string;
  label: string;
  /** Für welche Art Stream das Motiv gedacht ist — als Hinweis in der Auswahl. */
  hint: string;
  /** null = kein Bild (reine Farbfläche). */
  image: string | null;
  /** CSS-Hintergrund ohne Bild bzw. Abdunklung über dem Bild (damit Text lesbar bleibt). */
  overlay: string;
};

const DIM = "linear-gradient(180deg, rgba(6,6,9,0.35) 0%, rgba(6,6,9,0.2) 35%, rgba(6,6,9,0.55) 100%)";

export const PAUSE_BACKGROUNDS: PauseBackground[] = [
  {
    key: "dark", label: "Dunkel", hint: "Schlicht, deckend", image: null,
    overlay: "radial-gradient(ellipse at 50% 0%, rgba(20,184,166,0.16), rgba(6,6,9,0.96) 60%)",
  },
  {
    key: "transparent", label: "Durchsichtig", hint: "Spiel scheint durch", image: null,
    overlay: "rgba(6,6,9,0.55)",
  },
  { key: "hexagon", label: "OMA Hex-Arena", hint: "OMA-Design", image: "/overlay/pause/hexagon.jpg", overlay: DIM },
  { key: "lounge", label: "OMA Lounge", hint: "OMA-Design", image: "/overlay/pause/lounge.jpg", overlay: DIM },
  { key: "synthwave", label: "Synthwave", hint: "Retro & Arcade", image: "/overlay/pause/synthwave.jpg", overlay: DIM },
  { key: "pixel", label: "Pixel-Nacht", hint: "Indie & Pixel-Games", image: "/overlay/pause/pixel.jpg", overlay: DIM },
  { key: "neonalley", label: "Neon-Gasse", hint: "Shooter & Cyberpunk", image: "/overlay/pause/neonalley.jpg", overlay: DIM },
  { key: "neonstreet", label: "Neon-Straße", hint: "Action & Cyberpunk", image: "/overlay/pause/neonstreet.jpg", overlay: DIM },
  { key: "cyberroom", label: "Cyber-Apartment", hint: "Chill & Cyberpunk", image: "/overlay/pause/cyberroom.jpg", overlay: DIM },
  { key: "esports", label: "Esports-Arena", hint: "Competitive & Turniere", image: "/overlay/pause/esports.jpg", overlay: DIM },
  { key: "cozy", label: "Gemütlich", hint: "Just Chatting & Chill", image: "/overlay/pause/cozy.jpg", overlay: DIM },
  { key: "mountains", label: "Bergsee", hint: "Adventure & Survival", image: "/overlay/pause/mountains.jpg", overlay: DIM },
  { key: "space", label: "Raumstation", hint: "Sci-Fi & Space", image: "/overlay/pause/space.jpg", overlay: DIM },
  { key: "racing", label: "Rennstrecke", hint: "Racing & Sport", image: "/overlay/pause/racing.jpg", overlay: DIM },
  { key: "mansion", label: "Spukhaus", hint: "Horror & Survival", image: "/overlay/pause/mansion.jpg", overlay: DIM },
  { key: "castle", label: "Fantasy-Burg", hint: "Fantasy & RPG", image: "/overlay/pause/castle.jpg", overlay: DIM },
  { key: "rooftop", label: "Anime-Abend", hint: "Anime & Chill", image: "/overlay/pause/rooftop.jpg", overlay: DIM },
  { key: "station", label: "Sternenbahnhof", hint: "Anime & Cozy", image: "/overlay/pause/station.jpg", overlay: DIM },
];

export type PauseBackgroundKey = string;
/** Fester Rückfall, wenn nichts anderes greift (z. B. Event-Pause ohne Streamer-Einstellung). */
export const DEFAULT_PAUSE_BACKGROUND: PauseBackgroundKey = "dark";
/** „Passend zum Stil“: Das Motiv folgt dem gerade wirksamen Overlay-Design (auch Event-Looks). Standard. */
export const AUTO_PAUSE_BACKGROUND: PauseBackgroundKey = "auto";

/** Motiv je Stil für „Passend zum Stil“. */
const THEME_PAUSE_BACKGROUND: Record<ThemePresetKey, string> = {
  glass: "hexagon", neon: "neonalley", flat: "dark", arena: "esports", retro: "pixel",
  brutal: "dark", glitch: "cyberroom", synthwave: "synthwave",
  leaderboard: "esports", levelup: "lounge", blocks: "pixel", xmas: "cozy", birthday: "lounge", jubilee: "dark", charity: "cozy",
};

export function isPauseBackground(v: unknown): v is PauseBackgroundKey {
  return typeof v === "string" && (v === AUTO_PAUSE_BACKGROUND || PAUSE_BACKGROUNDS.some(b => b.key === v));
}

/** Gespeicherte Wahl → tatsächliches Motiv; „Passend zum Stil“ nimmt das Motiv des Designs. */
export function resolvePauseBackground(key: string | null | undefined, preset: ThemePresetKey | null | undefined): string {
  if (key && key !== AUTO_PAUSE_BACKGROUND) return key;
  return THEME_PAUSE_BACKGROUND[preset ?? "glass"] ?? DEFAULT_PAUSE_BACKGROUND;
}

/** Kleines Vorschaubild für die Auswahl in den Einstellungen — lädt nicht alle Bilder in voller Größe. */
export function pauseThumbnail(bg: PauseBackground): string | null {
  return bg.image ? bg.image.replace("/overlay/pause/", "/overlay/pause/thumbs/") : null;
}

export function getPauseBackground(key: string | null | undefined): PauseBackground {
  return PAUSE_BACKGROUNDS.find(b => b.key === key) ?? PAUSE_BACKGROUNDS[0];
}
