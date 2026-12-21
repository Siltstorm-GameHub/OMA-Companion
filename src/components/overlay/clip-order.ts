import type { OverlayClip } from "./types";

/** Reihenfolge des Community-Clip-Loops — ohne React, damit testbar. */

export function shuffle<T>(items: T[], random = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Ordnet so um, dass möglichst nie zwei Clips desselben Kanals direkt aufeinander folgen. */
export function spreadChannels<T extends Pick<OverlayClip, "channelLogin">>(clips: T[]): T[] {
  const rest = [...clips];
  const out: T[] = [];
  while (rest.length) {
    const last = out[out.length - 1]?.channelLogin;
    const i = rest.findIndex(c => c.channelLogin !== last);
    out.push(...rest.splice(i === -1 ? 0 : i, 1));
  }
  return out;
}

/**
 * Neu geladene Clip-Liste in den laufenden Loop übernehmen, ohne die Reihenfolge umzuwerfen:
 * Bekannte Clips behalten ihren Platz (mit frischen Daten), weggefallene (gesperrt, zu alt) fliegen
 * raus, neue kommen gemischt hinten dran. Erst nach diesem Abgleich wird gemischt — sonst liefe der
 * Loop nach dem ersten Neuladen in der Server-Reihenfolge weiter und spränge mitten im Takt um.
 */
export function mergeClips<T extends Pick<OverlayClip, "id" | "channelLogin">>(prev: T[], next: T[], random = Math.random): T[] {
  if (prev.length === 0) return spreadChannels(shuffle(next, random));
  const fresh = new Map(next.map(c => [c.id, c]));
  const kept = prev.flatMap(c => (fresh.has(c.id) ? [fresh.get(c.id)!] : []));
  const keptIds = new Set(kept.map(c => c.id));
  const added = shuffle(next.filter(c => !keptIds.has(c.id)), random);
  return [...kept, ...spreadChannels(added)];
}

/** Position, an der der Loop nach einem Abgleich weiterläuft: beim gerade laufenden Clip, falls es
 *  ihn noch gibt — sonst an derselben Stelle (dort steht jetzt der nächste). */
export function resumeIndex(clips: { id: string }[], currentId: string | null, fallback: number): number {
  if (clips.length === 0) return 0;
  const i = currentId ? clips.findIndex(c => c.id === currentId) : -1;
  return i >= 0 ? i : fallback % clips.length;
}
