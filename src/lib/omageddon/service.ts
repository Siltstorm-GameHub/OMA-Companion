// ============================================
// OMAgeddon — Spielstand und Rangliste in der Datenbank
// ============================================
// Je Mitglied gibt es genau eine Zeile (OmageddonPlayer). Ein Lauf kostet zwei kurze Anfragen: Start und Ende.
// Nach einem Sieg wird sofort gewertet; geht es danach im Endlos-Modus weiter, kommt dafür eine dritte dazu.
// In der Testversion gibt es keine Belohnungen.

import { randomInt, randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { GAME_VERSION, type HeroId, type WeaponId } from "./data";
import { addRun, isDone, parseProgress, unlockedIds, UNLOCKS, type Progress } from "./unlocks";
import { isAllowedStart, verifyRun } from "./verify";

const USER = { select: { username: true, name: true, image: true } } as const;

export interface StartedRun { runId: string; seed: number; unlocked: string[] }
/** Bestwert und Platz im Endlos-Modus */
export interface EndlessStand { best: number; wave: number; place: number | null }
export interface FinishedRun {
  progress: Progress;
  best: number;
  newBest: boolean;
  place: number | null;
  /** Kennungen der Freischaltungen aus dieser Wertung */
  fresh: string[];
  /** Nur nach einem Lauf im Endlos-Modus */
  endless: (EndlessStand & { newBest: boolean }) | null;
}
export interface Failure { error: string; status: number }

const OUTDATED: Failure = { error: "OMAgeddon wurde gerade aktualisiert. Bitte lade die Seite neu.", status: 409 };

export async function startRun(userId: string, hero: string, weapon: string, version: number): Promise<StartedRun | Failure> {
  if (version !== GAME_VERSION) return OUTDATED;
  const row = await prisma.omageddonPlayer.findUnique({ where: { userId }, select: { progressJson: true } });
  const unlocked = unlockedIds(parseProgress(row?.progressJson ?? null));
  if (!isAllowedStart(hero, weapon, unlocked)) return { error: "Diese Figur oder Waffe hast du noch nicht freigeschaltet.", status: 403 };
  const run = { runId: randomUUID(), runSeed: randomInt(1, 2 ** 31 - 1), runHero: hero, runWeapon: weapon, runStartedAt: new Date(), runUnlocked: unlocked, runWon: false };
  await prisma.omageddonPlayer.upsert({ where: { userId }, create: { userId, ...run }, update: run });
  return { runId: run.runId, seed: run.runSeed, unlocked };
}

export async function finishRun(userId: string, runId: string, inputs: number[], frames: number, version: number): Promise<FinishedRun | Failure> {
  const row = await prisma.omageddonPlayer.findUnique({ where: { userId } });
  if (!row || row.runId !== runId) return { error: "Du hast inzwischen einen anderen Lauf gestartet. Dieser hier zählt deshalb nicht.", status: 409 };
  const before = parseProgress(row.progressJson);
  // Schon gewertet, nur die Antwort kam nicht an: aktuellen Stand noch einmal liefern
  const current = async (): Promise<FinishedRun> => ({
    progress: before, best: row.bestScore, newBest: false, place: await getPlace(row), fresh: [],
    endless: row.runWon && !row.runStartedAt ? { ...await endlessStand(row), newBest: false } : null,
  });
  if (!row.runStartedAt) return current();
  if (version !== GAME_VERSION) return OUTDATED;

  const now = new Date();
  const g = verifyRun({
    seed: row.runSeed!, hero: row.runHero as HeroId, weapon: row.runWeapon as WeaponId, unlocked: row.runUnlocked,
    inputs, frames, elapsedMs: now.getTime() - row.runStartedAt.getTime(),
  });
  if (!g) return { error: "Dieser Lauf konnte nicht gewertet werden.", status: 422 };

  // Der Sieg ist schon gewertet und wurde nur noch einmal gesendet
  if (row.runWon && !g.endless) return current();

  const progress = addRun(before, g, row.runWon);
  // In der normalen Rangliste zählt nur der Stand beim Sieg, alles danach steht in der Endlos-Rangliste
  const score = g.win?.score ?? g.score;
  const newBest = !row.runWon && score > row.bestScore;
  const best = newBest ? { bestScore: score, bestWave: g.win?.wave ?? g.wave, bestHero: g.hero, bestWeapon: g.startWeapon, bestAt: now } : {};
  const newEndless = g.endless && g.score > row.endlessScore;
  const endless = newEndless ? { endlessScore: g.score, endlessWave: g.wave, endlessHero: g.hero, endlessAt: now } : {};
  // Nach dem Sieg bleibt der Lauf offen, falls es im Endlos-Modus weitergeht
  const state = g.win && !g.endless ? { runWon: true } : { runWon: g.endless, runStartedAt: null };
  // Bedingung auf den offenen Lauf: doppelt abgeschickt zählt trotzdem nur einmal
  const { count } = await prisma.omageddonPlayer.updateMany({
    where: { userId, runId, runStartedAt: { not: null }, runWon: row.runWon },
    data: { progressJson: JSON.stringify(progress), ...state, ...best, ...endless },
  });
  if (count === 0) return { error: "Dieser Lauf wurde schon gewertet.", status: 409 };
  return {
    progress, newBest, best: newBest ? score : row.bestScore,
    place: await getPlace({ bestScore: newBest ? score : row.bestScore, bestAt: newBest ? now : row.bestAt }),
    fresh: UNLOCKS.filter((u) => isDone(u, progress) && !isDone(u, before)).map((u) => u.id),
    endless: g.endless ? { ...await endlessStand({ ...row, ...endless }), newBest: newEndless } : null,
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

async function endlessStand(own: { endlessScore: number; endlessWave: number; endlessAt: Date | null }): Promise<EndlessStand> {
  const { endlessScore: best, endlessWave: wave, endlessAt } = own;
  if (best <= 0 || !endlessAt) return { best: 0, wave: 0, place: null };
  const ahead = await prisma.omageddonPlayer.count({ where: { OR: [{ endlessScore: { gt: best } }, { endlessScore: best, endlessAt: { lt: endlessAt } }] } });
  return { best, wave, place: ahead + 1 };
}

export async function getPlayer(userId: string): Promise<{ progress: Progress; best: number; place: number | null; endless: EndlessStand }> {
  const row = await prisma.omageddonPlayer.findUnique({
    where: { userId }, select: { progressJson: true, bestScore: true, bestAt: true, endlessScore: true, endlessWave: true, endlessAt: true },
  });
  const [place, endless] = row ? await Promise.all([getPlace(row), endlessStand(row)]) : [null, { best: 0, wave: 0, place: null }];
  return { progress: parseProgress(row?.progressJson ?? null), best: row?.bestScore ?? 0, place, endless };
}

export async function getRanking(limit: number) {
  const rows = await prisma.omageddonPlayer.findMany({
    where: { bestScore: { gt: 0 } },
    orderBy: [{ bestScore: "desc" }, { bestAt: "asc" }],
    take: limit,
    select: { userId: true, bestScore: true, bestWave: true, bestHero: true, user: USER },
  });
  return rows.map((r) => ({
    userId: r.userId, name: r.user.username ?? r.user.name ?? "Unbekannt", image: r.user.image,
    score: r.bestScore, wave: r.bestWave, hero: r.bestHero as HeroId | null,
  }));
}

export async function getEndlessRanking(limit: number) {
  const rows = await prisma.omageddonPlayer.findMany({
    where: { endlessScore: { gt: 0 } },
    orderBy: [{ endlessScore: "desc" }, { endlessAt: "asc" }],
    take: limit,
    select: { userId: true, endlessScore: true, endlessWave: true, endlessHero: true, user: USER },
  });
  return rows.map((r) => ({
    userId: r.userId, name: r.user.username ?? r.user.name ?? "Unbekannt", image: r.user.image,
    score: r.endlessScore, wave: r.endlessWave, hero: r.endlessHero as HeroId | null,
  }));
}
