import type { EventGenre, WanderpocalHolder as PrismaHolder, WanderpocalStat as PrismaStat } from "@prisma/client";

/**
 * Wanderpokale — seit 2026-12 sieben Pokale nach Spielart (vorher 15 nach Kategorie UND Genre).
 *
 * Regel (Herausforderer-Prinzip): Wer das zuletzt abgeschlossene Event einer Spielart gewinnt, nimmt
 * den Pokal mit. Gewinnt der Halter erneut, hat er ihn verteidigt. Trainings-Events und Events ohne
 * Genre zählen nicht. Berechnung: lib/wanderpokal-replay.ts (rein) + lib/recompute-wanderpocal.ts (DB).
 */

/** scopeType der Zeilen in WanderpocalHolder/WanderpocalStat. Altwerte "category"/"genre" werden ignoriert. */
export const WANDERPOKAL_SCOPE = "trophy";

export interface WanderpokalDef {
  key:    string;
  title:  string;
  icon:   string;
  /** Akzentfarbe des Emblems (Innenfläche). */
  color:  string;
  /** Event-Genres, deren Siege für diesen Pokal zählen. */
  genres: EventGenre[];
}

/** Reihenfolge = Anzeige-Reihenfolge. */
export const WANDERPOKALE: WanderpokalDef[] = [
  { key: "racing",     title: "Rennlegende",     icon: "/icons/genres/racing.png",     color: "#ef4444", genres: ["racing"] },
  { key: "beat_em_up", title: "Prügelprofi",     icon: "/icons/genres/beat-em-up.png", color: "#f97316", genres: ["beat_em_up"] },
  { key: "shooter",    title: "Scharfschütze",   icon: "/icons/genres/shooter.png",    color: "#10b981", genres: ["shooter"] },
  { key: "sport",      title: "Sportass",        icon: "/icons/genres/sport.png",      color: "#06b6d4", genres: ["sport"] },
  { key: "arcade",     title: "Pixelkönig",      icon: "/icons/genres/arcade.png",     color: "#a855f7", genres: ["arcade"] },
  { key: "community",  title: "Communitystar",   icon: "/icons/genres/community.png",  color: "#ec4899", genres: ["community"] },
  { key: "strategy",   title: "Meisterstratege", icon: "/icons/genres/strategy.png",   color: "#3b82f6", genres: ["strategy", "card_game", "board_game"] },
];

const BY_KEY = new Map(WANDERPOKALE.map(w => [w.key, w]));
const BY_GENRE = new Map(WANDERPOKALE.flatMap(w => w.genres.map(g => [g as string, w] as const)));

export function getWanderpokal(key: string): WanderpokalDef | null {
  return BY_KEY.get(key) ?? null;
}

/** Pokal, für den ein Sieg in diesem Genre zählt (null = kein Genre / zählt nicht). */
export function wanderpokalForGenre(genre: string | null | undefined): WanderpokalDef | null {
  return genre ? BY_GENRE.get(genre) ?? null : null;
}

/** Gehört die Zeile zu einem aktuellen Wanderpokal (nicht zu einem Altwert)? */
export function isCurrentScope(row: { scopeType: string; scopeValue: string }): boolean {
  return row.scopeType === WANDERPOKAL_SCOPE && BY_KEY.has(row.scopeValue);
}

export type WanderpocalHolder = PrismaHolder;
export type WanderpocalStat = PrismaStat;

// Key: "userId:scopeType:scopeValue"
export type WanderpocalHoldersMap = Map<string, WanderpocalHolder>;

export function buildHoldersMap(rows: WanderpocalHolder[]): WanderpocalHoldersMap {
  const map = new Map<string, WanderpocalHolder>();
  for (const row of rows) {
    if (!isCurrentScope(row)) continue;
    map.set(`${row.userId}:${row.scopeType}:${row.scopeValue}`, row);
  }
  return map;
}

const ORDER = new Map(WANDERPOKALE.map((w, i) => [w.key, i]));

/** Pokale, die `userId` gerade hält — in Anzeige-Reihenfolge. */
export function getUserTrophies(map: WanderpocalHoldersMap, userId: string): WanderpocalHolder[] {
  return [...map.values()]
    .filter((h) => h.userId === userId)
    .sort((a, b) => (ORDER.get(a.scopeValue) ?? 99) - (ORDER.get(b.scopeValue) ?? 99));
}

/** Anzeigename eines Pokals. scopeType bleibt aus Kompatibilität in der Signatur. */
export function getScopeTitle(_scopeType: string, scopeValue: string): string {
  return BY_KEY.get(scopeValue)?.title ?? scopeValue;
}
