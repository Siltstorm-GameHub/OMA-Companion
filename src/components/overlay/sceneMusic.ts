import { TRACKS, type Track } from "@/lib/music/tracks";
import type { OverlayScene, StreamerOverlayPayload } from "./types";

/** Szenen, in denen auf Wunsch Musik läuft: „OMA Chill“, im Turniermodus in Intro und Pause der Event-Song */
export const MUSIC_SCENES: OverlayScene[] = ["pause", "intro", "outro", "rewind"];
/** Lautstärke beim Einschalten */
export const DEFAULT_MUSIC = 50;

/** Gespeicherte Lautstärke 0 bis 100, 0 = aus */
export const musicVolume = (raw: unknown, base = 0): number =>
  typeof raw === "number" && Number.isFinite(raw) ? Math.max(0, Math.min(100, Math.round(raw))) : base;

type MusicPayload = Pick<StreamerOverlayPayload, "clips" | "pauseLayout"> & ({ mode: "profile" } | { mode: "event"; event: { song?: keyof typeof TRACKS } });

/**
 * Was in der gezeigten Szene läuft. Siegerehrung (`ceremony`) in der Spiel-Szene: Event-Song ohne seinen leisen
 * Vorspann (`skipIntro`).
 */
export function sceneMusic(scene: OverlayScene, payload: MusicPayload, ceremony: boolean): { track: Track; volume: number; skipIntro: boolean } {
  const song: Track | undefined = payload.mode === "event" ? TRACKS[payload.event.song ?? "chill"] : undefined;
  if (song && scene === "gameplay") return { track: song, volume: ceremony ? (payload.clips.music ?? 0) / 100 : 0, skipIntro: true };
  return { track: song && (scene === "pause" || scene === "intro") ? song : TRACKS.chill, volume: sceneMusicVolume(scene, payload), skipIntro: false };
}

/** Lautstärke 0..1 für die gezeigte Szene. Laufen Clips mit Ton, schweigt die Musik. */
export function sceneMusicVolume(scene: OverlayScene, { clips, pauseLayout }: Pick<StreamerOverlayPayload, "clips" | "pauseLayout">): number {
  if (!MUSIC_SCENES.includes(scene)) return 0;
  const clipSound = !clips.muted && (scene === "intro" || scene === "outro" || (scene === "pause" && pauseLayout.clips));
  return clipSound ? 0 : (clips.music ?? 0) / 100;
}

/** Szenen, in denen der Musikschalter etwas bewirkt (Einstellungen) */
export const hasMusic = (scene: OverlayScene): boolean => scene === "clips" || MUSIC_SCENES.includes(scene);

/** Lautstärke 0..1 der kurzen Klänge zwischen den Clips: nur mit eingeschalteter Musik und nie über ein laufendes Lied. */
export function cardSoundVolume(scene: OverlayScene, payload: Pick<StreamerOverlayPayload, "clips" | "pauseLayout">): number {
  return hasMusic(scene) && sceneMusicVolume(scene, payload) === 0 ? (payload.clips.music ?? 0) / 100 : 0;
}
