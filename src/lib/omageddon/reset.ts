// ============================================
// OMAgeddon — Neustart: Fortschritt und Bestwerte aller Mitglieder löschen (nur Admins)
// ============================================
// Bleibt erhalten: ausgezahlte Belohnungen und der Vermerk darüber (weekPaid, OmageddonSeason, GameGoalReward), damit es
// nichts doppelt gibt, dazu Community-Ziele samt Beiträgen und die Rückmeldungen.

import { prisma } from "@/lib/prisma";
import { finalizeDueOmageddonSeasons } from "./ranking";

/** Zeitpunkt des letzten Neustarts. Daran erkennt jeder Browser, dass er seinen Teil vergessen muss (fresh-start.ts) */
const RESET_KEY = "omageddon_reset_at";

export async function getResetMark(): Promise<string | null> {
  return (await prisma.botConfig.findUnique({ where: { key: RESET_KEY } }))?.value ?? null;
}

export interface ResetCounts {
  /** Mitglieder mit Fortschritt */
  players: number;
  /** Bestwerte in Kampagnen */
  bests: number;
  /** Einträge in den Endlos-Ranglisten (Monate und All-Time) */
  endless: number;
  /** Angefangene Läufe */
  runs: number;
}

export async function getResetCounts(): Promise<ResetCounts> {
  const [players, house, others, endless, runs] = await Promise.all([
    prisma.omageddonPlayer.count({ where: { progressJson: { not: "{}" } } }),
    prisma.omageddonPlayer.count({ where: { bestScore: { gt: 0 } } }),
    prisma.omageddonScenario.count({ where: { bestScore: { gt: 0 } } }),
    prisma.omageddonBest.count({ where: {} }),
    prisma.omageddonPlayer.count({ where: { runStartedAt: { not: null } } }),
  ]);
  return { players, bests: house + others, endless, runs };
}

export async function resetEverything(now: Date = new Date()): Promise<void> {
  // Ein abgelaufener Monat, den der Cron noch nicht abgeschlossen hat: erst auszahlen, dann löschen
  await finalizeDueOmageddonSeasons(now);
  await prisma.$transaction(async (tx) => {
    await tx.omageddonPlayer.updateMany({
      where: {},
      data: {
        progressJson: "{}", bestScore: 0, bestWave: 0, bestHero: null, bestWeapon: null, bestAt: null, bestDanger: 0,
        // Ohne runId zählt auch ein Lauf nicht mehr, der gerade noch gespielt wird
        runId: null, runSeed: null, runHero: null, runWeapon: null, runStartedAt: null, runUnlocked: [], runWeek: null,
        weekKey: null, weekScore: 0, weekWave: 0, weekAt: null,
        runWon: false, endlessScore: 0, endlessWave: 0, endlessHero: null, endlessAt: null, endlessDanger: 0,
      },
    });
    await tx.omageddonScenario.deleteMany({ where: {} });
    await tx.omageddonBest.deleteMany({ where: {} });
    const value = now.toISOString();
    await tx.botConfig.upsert({ where: { key: RESET_KEY }, create: { key: RESET_KEY, value }, update: { value } });
  });
}
