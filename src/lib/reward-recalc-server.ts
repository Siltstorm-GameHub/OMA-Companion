// ============================================
// Frühere Rang-Punkte-Neuberechnung (12/2026) — nur noch das Protokoll fürs Profil
// ============================================
// Die einmalige Umstellung auf das feste Belohnungssystem hat je User eine Aufschlüsselung (vorher/nachher
// je Quelle) in BotConfig hinterlegt. Das Werkzeug dafür ist entfernt, die Einträge bleiben im Profil sichtbar.

import { prisma } from "./prisma";
import type { RecalcDetailLine } from "./reward-recalc";

/** Aufschlüsselung je User: eine Zeile in BotConfig je User */
const userDetailKey = (userId: string) => `reward_recalc_detail:${userId}`;

export type UserRecalcRun = { appliedAt: string; before: number; after: number; lines: RecalcDetailLine[] };

/** Aufschlüsselung der Neuberechnungen für einen User (Profil), neueste zuerst. */
export async function getUserRecalcRuns(userId: string): Promise<UserRecalcRun[]> {
  const row = await prisma.botConfig.findUnique({ where: { key: userDetailKey(userId) } }).catch(() => null);
  if (!row) return [];
  try {
    const runs = JSON.parse(row.value);
    return Array.isArray(runs) ? [...runs].reverse() : [];
  } catch { return []; }
}
