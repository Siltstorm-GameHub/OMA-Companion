// Wann ALLY im Stream kommt. Getrennt von den Zeichnungen (allyPoses.ts), die erst bei Bedarf laden.

export type AllyOccasion = "follow" | "sub" | "gift" | "cheer" | "raid" | "start" | "win" | "ceremony";

/** Viele Follower auf einmal: Er kommt beim ersten und macht dann Pause. `last`: sein letzter Auftritt zu einem Follower */
export const ALLY_FOLLOW_PAUSE_MS = 60_000;
export const allyComes = (occasion: AllyOccasion, now: number, last: number | null): boolean =>
  occasion !== "follow" || last == null || now - last >= ALLY_FOLLOW_PAUSE_MS;
