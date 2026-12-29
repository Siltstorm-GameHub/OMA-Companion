/**
 * Ablauf eines Reels im Teilen-Dialog: Folien und Animationen hintereinander, mit Überblendung.
 * Reine Rechenlogik, client-sicher; gezeichnet wird in components/share/ReelPanel.tsx.
 *
 * race = Platzierungs-Rennen aller, journey = eigener Weg ("Mein Reel"). Beide laufen auf denselben Daten.
 */

export type ReelPart = "opener" | "slide" | "race" | "journey";
export type ReelTempo = "kurz" | "normal" | "lang";

export const REEL_FADE = 0.5;
/** Sekunden je Titel- und Folienbild; race dehnt oder staucht die Animation */
export const REEL_TEMPO: Record<ReelTempo, { label: string; opener: number; slide: number; race: number }> = {
  kurz:   { label: "Kurz",   opener: 2,   slide: 2.5, race: 0.7 },
  normal: { label: "Normal", opener: 2.5, slide: 3.5, race: 1 },
  lang:   { label: "Ausführlich", opener: 3.5, slide: 5,   race: 1.4 },
};

export const isAnimated = (part: ReelPart) => part === "race" || part === "journey";

export interface ReelSegment { part: ReelPart; start: number; seconds: number }

export function reelSegments(parts: ReelPart[], raceLength: number, tempo: ReelTempo = "normal"): ReelSegment[] {
  const pace = REEL_TEMPO[tempo];
  let start = 0;
  return parts.map(part => {
    const seconds = part === "race" || part === "journey" ? raceLength * pace.race : pace[part];
    const seg = { part, start, seconds };
    start += seconds;
    return seg;
  });
}

export function reelSeconds(segments: ReelSegment[]): number {
  const last = segments[segments.length - 1];
  return last ? last.start + last.seconds : 0;
}

/** Was zum Zeitpunkt t zu sehen ist. next = blendet gerade ein, mix 0–1 = wie weit. */
export function reelAt(segments: ReelSegment[], t: number): { index: number; local: number; next: number | null; mix: number } {
  let index = segments.findIndex(s => t < s.start + s.seconds);
  if (index < 0) index = segments.length - 1;
  const seg = segments[index];
  const local = Math.min(seg.seconds, Math.max(0, t - seg.start));
  const mix = Math.max(0, (local - (seg.seconds - REEL_FADE)) / REEL_FADE);
  const next = mix > 0 && index + 1 < segments.length ? index + 1 : null;
  return { index, local, next, mix: next === null ? 0 : mix };
}
