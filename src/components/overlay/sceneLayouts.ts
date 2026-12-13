/**
 * Layouts der Vollbild-Szenen des festen Streamer-Links — Pausen-Szene und Clip-Szenen (Intro,
 * Clips, Outro teilen sich ein Layout). Gleiches Format wie die Spiel-Szene (Prozent von
 * 1920×1080, optional Größe und Sichtbarkeits-Zyklus), aber ohne Stapeln: Jeder Baustein steht
 * für sich. Ohne gespeichertes Layout gelten die Standardpositionen unten — sie entsprechen der
 * früher fest verbauten Anordnung.
 */
import type { OverlayLayout } from "./types";
import { DEFAULT_ROTATE_SECONDS } from "./types";

export type PauseElementKey = "title" | "main" | "info" | "match" | "series" | "community" | "live" | "clips" | "footer";
export const PAUSE_ELEMENT_KEYS: PauseElementKey[] = ["title", "main", "info", "match", "series", "community", "live", "clips", "footer"];

export type ClipElementKey = "title" | "player" | "caption" | "live" | "footer";
export const CLIP_ELEMENT_KEYS: ClipElementKey[] = ["title", "player", "caption", "live", "footer"];

/** Bausteine, die erst auf Wunsch im Editor eingeschaltet werden — nicht Teil des Standard-Layouts. */
const OPTIONAL_PAUSE_KEYS: PauseElementKey[] = ["clips"];
const OPTIONAL_CLIP_KEYS: ClipElementKey[] = [];

/** Grundgröße je Baustein (px bei 1920×1080, vor der Skalierung). */
export const PAUSE_ELEMENT_SIZE: Record<PauseElementKey, { width: number; height: number }> = {
  title:     { width: 1500, height: 230 },
  // Dieselben einheitlichen Kachelmaße wie in der Spiel-Szene (siehe TILE_WIDTH/TILE_HEIGHT).
  main:      { width: 460, height: 340 },
  info:      { width: 460, height: 90 },
  match:     { width: 460, height: 90 },
  series:    { width: 460, height: 340 },
  community: { width: 460, height: 200 },
  live:      { width: 460, height: 200 },
  // Clip-Player (16:9) mit Clip-Info darunter
  clips:     { width: 960, height: 610 },
  footer:    { width: 900, height: 30 },
};

export const CLIP_ELEMENT_SIZE: Record<ClipElementKey, { width: number; height: number }> = {
  title:   { width: 1600, height: 120 },
  player:  { width: 1280, height: 720 },
  caption: { width: 1280, height: 64 },
  // Raid-Tipps (nur Outro) — gleiche Kachel wie "Gerade live" der Pause
  live:    { width: 460, height: 200 },
  footer:  { width: 900, height: 30 },
};

type Entry = { x: number; y: number; scale?: number };

// Zwei gleich breite Spalten (je 460 × 1,15 = 529 px, 80 px Abstand), zusammen mittig im Bild:
// links 391–920 px, rechts 1000–1529 px.
export const DEFAULT_PAUSE_POSITIONS: Record<PauseElementKey, Entry> = {
  title:     { x: 10.9, y: 4.4 },
  main:      { x: 20.4, y: 30.6, scale: 1.15 },
  info:      { x: 52.1, y: 30.6, scale: 1.15 },
  match:     { x: 52.1, y: 41.2, scale: 1.15 },
  series:    { x: 52.1, y: 51.9, scale: 1.15 },
  community: { x: 52.1, y: 30.6, scale: 1.15 },
  live:      { x: 52.1, y: 52.8, scale: 1.15 },
  clips:     { x: 25, y: 31 },
  footer:    { x: 26.6, y: 95.4 },
};

export const DEFAULT_CLIP_POSITIONS: Record<ClipElementKey, Entry> = {
  title:   { x: 8.3, y: 3.7 },
  player:  { x: 16.7, y: 16.3 },
  caption: { x: 16.7, y: 84.4 },
  live:    { x: 74.5, y: 0.6, scale: 0.85 }, // oben rechts neben dem Titel, über dem Player
  footer:  { x: 26.6, y: 95.4 },
};

export function defaultPauseLayout(): OverlayLayout<PauseElementKey> {
  return { elements: Object.fromEntries(PAUSE_ELEMENT_KEYS.filter(k => !OPTIONAL_PAUSE_KEYS.includes(k)).map(k => [k, { ...DEFAULT_PAUSE_POSITIONS[k] }])), rotateSeconds: DEFAULT_ROTATE_SECONDS };
}

export function defaultClipLayout(): OverlayLayout<ClipElementKey> {
  return { elements: Object.fromEntries(CLIP_ELEMENT_KEYS.filter(k => !OPTIONAL_CLIP_KEYS.includes(k)).map(k => [k, { ...DEFAULT_CLIP_POSITIONS[k] }])), rotateSeconds: DEFAULT_ROTATE_SECONDS };
}
