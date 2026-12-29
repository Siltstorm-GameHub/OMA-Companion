/**
 * Ablauf eines Reels im Teilen-Dialog: Folien und (bei Reihen) das Platzierungs-Rennen hintereinander,
 * mit Überblendung. Reine Rechenlogik, client-sicher; gezeichnet und aufgenommen wird in
 * components/share/ReelPanel.tsx.
 */

export type ReelPart = "opener" | "slide" | "race";

export const REEL_FADE = 0.5;
const SECONDS: Record<Exclude<ReelPart, "race">, number> = { opener: 2.5, slide: 3.5 };

export interface ReelSegment { part: ReelPart; start: number; seconds: number }

export function reelSegments(parts: ReelPart[], raceLength: number): ReelSegment[] {
  let start = 0;
  return parts.map(part => {
    const seconds = part === "race" ? raceLength : SECONDS[part];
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
