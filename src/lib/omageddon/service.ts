// ============================================
// OMAgeddon — Spielstand und Rangliste in der Datenbank
// ============================================
// Je Mitglied gibt es genau eine Zeile (OmageddonPlayer). Ein Lauf kostet zwei kurze Anfragen: Start und Ende.
// Nach einem Sieg wird sofort gewertet; geht es danach im Endlos-Modus weiter, kommt dafür eine dritte dazu.
// In der Testversion gibt es keine Belohnungen.

import { randomInt, randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { GAME_VERSION, type HeroId, type WeaponId } from "./data";
import { addRun, isDone, parseProgress, openDanger, unlockedIds, UNLOCKS, type Progress } from "./unlocks";
import { isAllowedStart, verifyRun } from "./verify";
import { WEEKLY_UNLOCKED, weeklyRun } from "./weekly";

const USER = { select: { username: true, name: true, image: true } } as const;

export interface StartedRun { runId: string; seed: number; unlocked: string[]; hero: HeroId; weapon: WeaponId; danger: number; weekly: boolean }
export interface StartRequest { hero: string; weapon: string; danger: number; /** Wochenlauf: Figur, Waffe und Stufe gibt der Server vor */ weekly: boolean }
/** Bestwert und Platz im Wochenlauf der laufenden Woche */
export interface WeekStand { best: number; place: number | null }
/** Bestwert und Platz im Endlos-Modus */
export interface EndlessStand { best: number; wave: number; place: number | null }
export interface FinishedRun {
  progress: Progress;
  best: number;
  newBest: boolean;
  place: number | null;
  /** Kennungen der Freischaltungen aus dieser Wertung */
  fresh: string[];
  /** Durch diesen Sieg freigeschaltete Schwierigkeit */
  newDanger: number | null;
  /** Nur nach einem Lauf im Endlos-Modus */
  endless: (EndlessStand & { newBest: boolean }) | null;
  /** Nur nach einem Wochenlauf */
  week: (WeekStand & { newBest: boolean }) | null;
}
export interface Failure { error: string; status: number }

const OUTDATED: Failure = { error: "OMAgeddon wurde gerade aktualisiert. Bitte lade die Seite neu.", status: 409 };

export async function startRun(userId: string, want: StartRequest, version: number): Promise<StartedRun | Failure> {
  if (version !== GAME_VERSION) return OUTDATED;
  const row = await prisma.omageddonPlayer.findUnique({ where: { userId }, select: { progressJson: true } });
  const progress = parseProgress(row?.progressJson ?? null);
  const week = want.weekly ? weeklyRun() : null;
  const unlocked = week ? WEEKLY_UNLOCKED : unlockedIds(progress);
  const { hero, weapon, danger } = week ?? want;
  if (!week && !(danger >= 1 && danger <= openDanger(progress))) return { error: "Diese Stufe hast du noch nicht freigeschaltet.", status: 403 };
  if (!week && !isAllowedStart(hero, weapon, unlocked)) return { error: "Diese Figur oder Waffe hast du noch nicht freigeschaltet.", status: 403 };
  const run = { runId: randomUUID(), runSeed: week?.seed ?? randomInt(1, 2 ** 31 - 1), runHero: hero, runWeapon: weapon, runDanger: danger, runWeek: week?.key ?? null, runStartedAt: new Date(), runUnlocked: unlocked, runWon: false };
  await prisma.omageddonPlayer.upsert({ where: { userId }, create: { userId, ...run }, update: run });
  return { runId: run.runId, seed: run.runSeed, unlocked, hero: hero as HeroId, weapon: weapon as WeaponId, danger, weekly: !!week };
}

/** Wartet der Server noch auf diesen Lauf? (nicht gewertet und nicht durch einen neuen ersetzt) */
export async function isRunOpen(userId: string, runId: string): Promise<boolean> {
  const row = await prisma.omageddonPlayer.findUnique({ where: { userId }, select: { runId: true, runStartedAt: true } });
  return row?.runId === runId && row.runStartedAt !== null;
}

export async function finishRun(userId: string, runId: string, inputs: number[], frames: number, version: number): Promise<FinishedRun | Failure> {
  const row = await prisma.omageddonPlayer.findUnique({ where: { userId } });
  if (!row || row.runId !== runId) return { error: "Du hast inzwischen einen anderen Lauf gestartet. Dieser hier zählt deshalb nicht.", status: 409 };
  const before = parseProgress(row.progressJson);
  // Schon gewertet, nur die Antwort kam nicht an: aktuellen Stand noch einmal liefern
  const current = async (): Promise<FinishedRun> => ({
    progress: before, best: row.bestScore, newBest: false, place: await getPlace(row), fresh: [], newDanger: null,
    endless: row.runWon && !row.runStartedAt ? { ...await endlessStand(row), newBest: false } : null,
    week: row.runWeek ? { ...await weekStand(row), newBest: false } : null,
  });
  if (!row.runStartedAt) return current();
  if (version !== GAME_VERSION) return OUTDATED;

  const now = new Date();
  const g = verifyRun({
    seed: row.runSeed!, hero: row.runHero as HeroId, weapon: row.runWeapon as WeaponId, unlocked: row.runUnlocked, danger: row.runDanger,
    inputs, frames, elapsedMs: now.getTime() - row.runStartedAt.getTime(),
  });
  if (!g || (row.runWeek && g.endless)) return { error: "Dieser Lauf konnte nicht gewertet werden.", status: 422 };

  // Der Sieg ist schon gewertet und wurde nur noch einmal gesendet
  if (row.runWon && !g.endless) return current();

  const progress = addRun(before, g, row.runWon);
  // In der normalen Rangliste zählt nur der Stand beim Sieg, alles danach steht in der Endlos-Rangliste
  const score = g.win?.score ?? g.score;
  // Ein Wochenlauf zählt nur für seine Woche, nicht für die anderen Ranglisten
  const newWeek = !!row.runWeek && (row.weekKey !== row.runWeek || g.score > row.weekScore);
  const week = newWeek ? { weekKey: row.runWeek, weekScore: g.score, weekWave: g.wave, weekAt: now } : {};
  const newBest = !row.runWeek && !row.runWon && score > row.bestScore;
  const best = newBest ? { bestScore: score, bestWave: g.win?.wave ?? g.wave, bestHero: g.hero, bestWeapon: g.startWeapon, bestDanger: g.danger, bestAt: now } : {};
  const newEndless = g.endless && g.score > row.endlessScore;
  const endless = newEndless ? { endlessScore: g.score, endlessWave: g.wave, endlessHero: g.hero, endlessDanger: g.danger, endlessAt: now } : {};
  // Nach dem Sieg bleibt der Lauf offen, falls es im Endlos-Modus weitergeht
  const state = g.win && !g.endless && !row.runWeek ? { runWon: true } : { runWon: g.endless, runStartedAt: null };
  // Bedingung auf den offenen Lauf: doppelt abgeschickt zählt trotzdem nur einmal
  const { count } = await prisma.omageddonPlayer.updateMany({
    where: { userId, runId, runStartedAt: { not: null }, runWon: row.runWon },
    data: { progressJson: JSON.stringify(progress), ...state, ...best, ...endless, ...week },
  });
  if (count === 0) return { error: "Dieser Lauf wurde schon gewertet.", status: 409 };
  return {
    progress, newBest, best: newBest ? score : row.bestScore,
    place: await getPlace({ bestScore: newBest ? score : row.bestScore, bestAt: newBest ? now : row.bestAt }),
    fresh: UNLOCKS.filter((u) => isDone(u, progress) && !isDone(u, before)).map((u) => u.id),
    newDanger: openDanger(progress) > openDanger(before) ? openDanger(progress) : null,
    endless: g.endless ? { ...await endlessStand({ ...row, ...endless }), newBest: newEndless } : null,
    week: row.runWeek ? { ...await weekStand({ ...row, ...week }), newBest: newWeek } : null,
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

async function weekStand(own: { userId: string; weekKey: string | null; weekScore: number; weekAt: Date | null }): Promise<WeekStand> {
  const { weekKey, weekScore: best, weekAt } = own;
  if (weekKey !== weeklyRun().key || best <= 0 || !weekAt) return { best: 0, place: null };
  const ahead = await prisma.omageddonPlayer.count({ where: { weekKey, OR: [{ weekScore: { gt: best } }, { weekScore: best, weekAt: { lt: weekAt } }] } });
  return { best, place: ahead + 1 };
}

export async function getPlayer(userId: string): Promise<{ progress: Progress; best: number; place: number | null; endless: EndlessStand; week: WeekStand }> {
  const row = await prisma.omageddonPlayer.findUnique({
    where: { userId }, select: { userId: true, weekKey: true, weekScore: true, weekAt: true, progressJson: true, bestScore: true, bestAt: true, endlessScore: true, endlessWave: true, endlessAt: true },
  });
  const [place, endless, week] = row ? await Promise.all([getPlace(row), endlessStand(row), weekStand(row)]) : [null, { best: 0, wave: 0, place: null }, { best: 0, place: null }];
  return { progress: parseProgress(row?.progressJson ?? null), best: row?.bestScore ?? 0, place, endless, week };
}

export async function getRanking(limit: number) {
  const rows = await prisma.omageddonPlayer.findMany({
    where: { bestScore: { gt: 0 } },
    orderBy: [{ bestScore: "desc" }, { bestAt: "asc" }],
    take: limit,
    select: { userId: true, bestScore: true, bestWave: true, bestHero: true, bestDanger: true, user: USER },
  });
  return rows.map((r) => ({
    userId: r.userId, name: r.user.username ?? r.user.name ?? "Unbekannt", image: r.user.image,
    score: r.bestScore, wave: r.bestWave, hero: r.bestHero as HeroId | null, danger: r.bestDanger,
  }));
}

export async function getEndlessRanking(limit: number) {
  const rows = await prisma.omageddonPlayer.findMany({
    where: { endlessScore: { gt: 0 } },
    orderBy: [{ endlessScore: "desc" }, { endlessAt: "asc" }],
    take: limit,
    select: { userId: true, endlessScore: true, endlessWave: true, endlessHero: true, endlessDanger: true, user: USER },
  });
  return rows.map((r) => ({
    userId: r.userId, name: r.user.username ?? r.user.name ?? "Unbekannt", image: r.user.image,
    score: r.endlessScore, wave: r.endlessWave, hero: r.endlessHero as HeroId | null, danger: r.endlessDanger,
  }));
}

/** Rangliste des laufenden Wochenlaufs */
export async function getWeekRanking(limit: number) {
  const { key, hero, danger } = weeklyRun();
  const rows = await prisma.omageddonPlayer.findMany({
    where: { weekKey: key, weekScore: { gt: 0 } },
    orderBy: [{ weekScore: "desc" }, { weekAt: "asc" }],
    take: limit,
    select: { userId: true, weekScore: true, weekWave: true, user: USER },
  });
  return rows.map((r) => ({
    userId: r.userId, name: r.user.username ?? r.user.name ?? "Unbekannt", image: r.user.image,
    score: r.weekScore, wave: r.weekWave, hero: hero as HeroId | null, danger,
  }));
}
