/**
 * Event-Song: das Lied eines Events im Stream (Intro, Pause, Siegerehrung) und als Hörprobe auf der Eventseite.
 * Reihenfolge: Wahl am Event > Wahl an der Reihe > Vorschlag (OMA Blocks, Level-UP-League, sonst die Kategorie).
 */
import { parseLookJson } from "@/components/overlay/eventLook";
import { isBlocksGame } from "@/lib/oma-original";
import { TRACKS } from "./tracks";

export type SongKey = keyof typeof TRACKS;

export const SONGS: { key: SongKey; label: string; hint: string }[] = [
  { key: "epic", label: "Epic Competition", hint: "Baut sich langsam auf, dann episch" },
  { key: "funRock", label: "Energy Fun Rock", hint: "Rock mit guter Laune" },
  { key: "classicRock", label: "Classic Rock", hint: "Klassischer Rock" },
  { key: "extreme", label: "Extreme Sports", hint: "Treibend und sportlich" },
  { key: "punkRock", label: "Punk Rock", hint: "Das Lied der Level-UP-League" },
  { key: "blocks", label: "Liquid", hint: "Drum and Bass aus OMA Blocks" },
  { key: "chill", label: "OMA Chill", hint: "Ruhiger Drum and Bass" },
];

export const songLabel = (key: SongKey): string => SONGS.find(s => s.key === key)?.label ?? key;
export const parseSong = (raw: unknown): SongKey | null => SONGS.find(s => s.key === raw)?.key ?? null;

const BY_CATEGORY: Record<string, SongKey> = { competitive: "epic", fun: "funRock", training: "classicRock", special: "extreme" };

type SeriesSource = { songKey?: string | null; overlayThemeJson?: string | null; fixedGame?: string | null; category?: string | null };
type EventSource = { songKey?: string | null; overlayThemeJson?: string | null; game?: string | null; category?: string | null; series?: SeriesSource | null };

function suggest(game: string | null | undefined, lookJson: string | null | undefined, category: string | null | undefined): SongKey {
  if (isBlocksGame(game)) return "blocks";
  if (parseLookJson(lookJson)?.preset === "levelup") return "punkRock";
  return BY_CATEGORY[category ?? ""] ?? "funRock"; // Altwerte der Kategorie zählen als Fun
}

/** Lied einer Reihe: ihre Wahl, sonst der Vorschlag. */
export const seriesSong = (s: SeriesSource): SongKey => parseSong(s.songKey) ?? suggest(s.fixedGame, s.overlayThemeJson, s.category);

/** Was gilt, wenn am Event selbst nichts gewählt ist. */
export const inheritedSong = (e: EventSource): SongKey =>
  parseSong(e.series?.songKey) ?? suggest(e.game ?? e.series?.fixedGame, e.overlayThemeJson ?? e.series?.overlayThemeJson, e.category);

export const eventSong = (e: EventSource): SongKey => parseSong(e.songKey) ?? inheritedSong(e);
