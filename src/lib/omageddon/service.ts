// ============================================
// OMAgeddon — Spielstand und Rangliste in der Datenbank
// ============================================
// Je Mitglied gibt es genau eine Zeile (OmageddonPlayer). Ein Lauf kostet zwei kurze Anfragen: Start und Ende.
// In der Testversion gibt es keine Belohnungen.

import { randomInt, randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { GAME_VERSION, type HeroId, type WeaponId } from "./data";
import { addRun, isDone, parseProgress, unlockedIds, UNLOCKS, type Progress } from "./unlocks";
import { isAllowedStart, verifyRun } from "./verify";

export interface StartedRun { runId: string; seed: number; unlocked: string[] }
export interface FinishedRun {
  progress: Progress;
  best: number;
  newBest: boolean;
  place: number | null;
  /** Kennungen der Freischaltungen aus diesem Lauf */
  fresh: string[];
}
export interface Failure { error: string; status: number }

const OUTDATED: Failure = { error: "OMAgeddon wurde gerade aktualisiert. Bitte lade die Seite neu.", status: 409 };

export async function startRun(userId: string, hero: string, weapon: string, version: number): Promise<StartedRun | Failure> {
  if (version !== GAME_VERSION) return OUTDATED;
  const row = await prisma.omageddonPlayer.findUnique({ where: { userId }, select: { progressJson: true } });
  const unlocked = unlockedIds(parseProgress(row?.progressJson ?? null));
  if (!isAllowedStart(hero, weapon, unlocked)) return { error: "Diese Figur oder Waffe hast du noch nicht freigeschaltet.", status: 403 };
  const run = { runId: randomUUID(), runSeed: randomInt(1, 2 ** 31 - 1), runHero: hero, runWeapon: weapon, runStartedAt: new Date() };
  await prisma.omageddonPlayer.upsert({ where: { userId }, create: { userId, ...run }, update: run });
  return { runId: run.runId, seed: run.runSeed, unlocked };
}

export async function finishRun(userId: string, runId: string, inputs: number[], frames: number, version: number): Promise<FinishedRun | Failure> {
  const row = await prisma.omageddonPlayer.findUnique({ where: { userId } });
  if (!row || row.runId !== runId) return { error: "Du hast inzwischen einen anderen Lauf gestartet. Dieser hier zählt deshalb nicht.", status: 409 };
  const before = parseProgress(row.progressJson);
  // Schon gewertet, nur die Antwort kam nicht an: aktuellen Stand noch einmal liefern
  if (!row.runStartedAt) return { progress: before, best: row.bestScore, newBest: false, place: await getPlace(row), fresh: [] };
  if (version !== GAME_VERSION) return OUTDATED;

  const now = new Date();
  const g = verifyRun({
    seed: row.runSeed!, hero: row.runHero as HeroId, weapon: row.runWeapon as WeaponId, unlocked: unlockedIds(before),
    inputs, frames, elapsedMs: now.getTime() - row.runStartedAt.getTime(),
  });
  if (!g) return { error: "Dieser Lauf konnte nicht gewertet werden.", status: 422 };

  const progress = addRun(before, g);
  const newBest = g.score > row.bestScore;
  const best = newBest ? { bestScore: g.score, bestWave: g.wave, bestHero: g.hero, bestWeapon: g.startWeapon, bestAt: now } : {};
  // Bedingung auf den offenen Lauf: doppelt abgeschickt zählt trotzdem nur einmal
  const { count } = await prisma.omageddonPlayer.updateMany({
    where: { userId, runId, runStartedAt: { not: null } },
    data: { progressJson: JSON.stringify(progress), runStartedAt: null, ...best },
  });
  if (count === 0) return { error: "Dieser Lauf wurde schon gewertet.", status: 409 };
  return {
    progress, newBest, best: newBest ? g.score : row.bestScore,
    place: await getPlace({ bestScore: newBest ? g.score : row.bestScore, bestAt: newBest ? now : row.bestAt }),
    fresh: UNLOCKS.filter((u) => isDone(u, progress) && !isDone(u, before)).map((u) => u.id),
  };
}

/** Platz in der Rangliste; bei Gleichstand liegt vorn, wer früher dort war */
async function getPlace(own: { bestScore: number; bestAt: Date | null }): Promise<number | null> {
  if (own.bestScore <= 0 || !own.bestAt) return null;
  const ahead = await prisma.omageddonPlayer.count({
    where: { OR: [{ bestScore: { gt: own.bestScore } }, { bestScore: own.bestScore, bestAt: { lt: own.bestAt } }] },
  });
  return ahead + 1;
}

export async function getPlayer(userId: string): Promise<{ progress: Progress; best: number; place: number | null }> {
  const row = await prisma.omageddonPlayer.findUnique({ where: { userId }, select: { progressJson: true, bestScore: true, bestAt: true } });
  return { progress: parseProgress(row?.progressJson ?? null), best: row?.bestScore ?? 0, place: row ? await getPlace(row) : null };
}

export async function getRanking(limit: number) {
  const rows = await prisma.omageddonPlayer.findMany({
    where: { bestScore: { gt: 0 } },
    orderBy: [{ bestScore: "desc" }, { bestAt: "asc" }],
    take: limit,
    select: { userId: true, bestScore: true, bestWave: true, bestHero: true, user: { select: { username: true, name: true, image: true } } },
  });
  return rows.map((r) => ({
    userId: r.userId, name: r.user.username ?? r.user.name ?? "Unbekannt", image: r.user.image,
    score: r.bestScore, wave: r.bestWave, hero: r.bestHero as HeroId | null,
  }));
}
