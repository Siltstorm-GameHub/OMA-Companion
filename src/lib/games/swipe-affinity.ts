/**
 * GameSwipe: persönliche Reihenfolge — rein (kein Prisma), siehe swipe-affinity.test.ts.
 *
 * Aus den Spielen, bei denen jemand "Am Start" ist, entsteht ein Geschmacksprofil (Genres, Spielmodi).
 * Entdecken-Karten, die dazu passen, rücken innerhalb ihrer Quelle nach vorn — gemischt mit der
 * Beliebtheit der Quelle, damit nicht nur Nischentitel oben landen. Passt eine Karte deutlich zu einem
 * bestimmten Spiel, steht auf der Karte "Weil du X am Start hast".
 */

export interface LikedGame { name: string; genres: readonly string[]; modes: readonly string[] }
export interface AffinityFields { genres: readonly string[]; modes: readonly string[] }

export interface TasteProfile {
  genres: Map<string, number>;
  modes: Map<string, number>;
  liked: LikedGame[];
}

/** Anteil der Persönlichkeit an der Reihenfolge (Rest: Beliebtheit/Reihenfolge der Quelle) */
export const AFFINITY_WEIGHT = 0.6;

export function buildTasteProfile(liked: LikedGame[]): TasteProfile {
  const genres = new Map<string, number>();
  const modes = new Map<string, number>();
  for (const g of liked) {
    for (const x of g.genres) genres.set(x, (genres.get(x) ?? 0) + 1);
    // "solo" sagt wenig über Mehrspieler-Geschmack
    for (const m of g.modes) if (m !== "solo") modes.set(m, (modes.get(m) ?? 0) + 1);
  }
  return { genres, modes, liked };
}

/** Wie gut passt ein Spiel zum Profil? 0 = gar nicht (oder leeres Profil). */
export function affinityScore(profile: TasteProfile, f: AffinityFields): number {
  if (profile.liked.length === 0) return 0;
  let s = 0;
  for (const g of f.genres) s += profile.genres.get(g) ?? 0;
  for (const m of f.modes) s += (profile.modes.get(m) ?? 0) * 0.5;
  return s / profile.liked.length;
}

/**
 * Das Spiel, zu dem eine Karte am besten passt — nur bei mindestens zwei gemeinsamen Genres bzw. einem
 * gemeinsamen Genre und gemeinsamem Mehrspieler-Modus. Sonst null (kein "Weil du …").
 */
export function becauseOf(profile: TasteProfile, f: AffinityFields): string | null {
  let best: { name: string; score: number } | null = null;
  for (const g of profile.liked) {
    const genres = f.genres.filter(x => g.genres.includes(x)).length;
    const modes = f.modes.filter(m => m !== "solo" && g.modes.includes(m)).length;
    if (genres < 2 && !(genres >= 1 && modes >= 1)) continue;
    const score = genres * 2 + modes;
    if (!best || score > best.score) best = { name: g.name, score };
  }
  return best?.name ?? null;
}

/**
 * Stabil umsortieren: Mischung aus Passung (normiert auf die beste Karte) und bisheriger Position.
 * Ohne Profil bleibt die Reihenfolge, wie sie ist.
 */
export function personalize<T>(items: T[], profile: TasteProfile, fieldsOf: (t: T) => AffinityFields): T[] {
  if (profile.liked.length === 0 || items.length < 2) return items;
  const scores = items.map(t => affinityScore(profile, fieldsOf(t)));
  const max = Math.max(...scores);
  if (max <= 0) return items;
  const n = items.length;
  return items
    .map((t, i) => ({ t, i, key: AFFINITY_WEIGHT * (scores[i] / max) + (1 - AFFINITY_WEIGHT) * (1 - i / n) }))
    .sort((a, b) => b.key - a.key || a.i - b.i)
    .map(x => x.t);
}
