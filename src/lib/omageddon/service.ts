// ============================================
// OMAgeddon — Spielstand und Rangliste in der Datenbank
// ============================================
// Je Mitglied gibt es genau eine Zeile (OmageddonPlayer), dazu je weiterem Szenario eine mit den Bestwerten
// (OmageddonScenario). Die Bestwerte aus dem Haus stehen in OmageddonPlayer. Ein Lauf kostet zwei kurze Anfragen: Start und Ende.
// Nach einem Sieg wird sofort gewertet; geht es danach im Endlos-Modus weiter, kommt dafür eine dritte dazu.
// In der Testversion gibt es keine Belohnungen.

import { randomInt, randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { GAME_VERSION, isScenario, type GuestId, type HeroId, type ScenarioId, type WeaponId } from "./data";
import { addRun, isDone, isScenarioOpen, parseProgress, openDanger, unlockedIds, visibleScenarios, UNLOCKS, type Progress } from "./unlocks";
import { isAllowedStart, verifyRun } from "./verify";
import { guestOn, weeklyUnlocked, weeklyRun } from "./weekly";

const USER = { select: { username: true, name: true, image: true } } as const;

export interface StartedRun { runId: string; seed: number; unlocked: string[]; hero: HeroId; weapon: WeaponId; danger: number; scenario: ScenarioId; weekly: boolean; /** Gast des Tages, hängt nur am Startzeitpunkt */ guest: GuestId }
export interface StartRequest { hero: string; weapon: string; danger: number; scenario: ScenarioId; /** Wochenlauf: alles andere gibt der Server vor */ weekly: boolean }
/** Bestwert und Platz im Wochenlauf der laufenden Woche */
export interface WeekStand { best: number; place: number | null }
/** Bestwert und Platz im Endlos-Modus */
export interface EndlessStand { best: number; wave: number; place: number | null }
/** Bestwerte in einem Szenario */
export interface Stand { best: number; place: number | null; endless: EndlessStand }
export interface FinishedRun {
  progress: Progress;
  /** Dafür gelten Bestwert und Platz */
  scenario: ScenarioId;
  best: number;
  newBest: boolean;
  place: number | null;
  /** Kennungen der Freischaltungen aus dieser Wertung */
  fresh: string[];
  /** Durch diesen Sieg freigeschaltete Schwierigkeit */
  newDanger: number | null;
  /** Durch diesen Sieg freigeschaltetes Szenario */
  newScenario: ScenarioId | null;
  /** Nur nach einem Lauf im Endlos-Modus */
  endless: (EndlessStand & { newBest: boolean }) | null;
  /** Nur nach einem Wochenlauf */
  week: (WeekStand & { newBest: boolean }) | null;
}
export interface Failure { error: string; status: number }

const OUTDATED: Failure = { error: "OMAgeddon wurde gerade aktualisiert. Bitte lade die Seite neu.", status: 409 };

/** Spalten mit Bestwerten, in beiden Tabellen gleich */
const RESULT = { bestScore: true, bestAt: true, endlessScore: true, endlessWave: true, endlessAt: true } as const;
interface Result { bestScore: number; bestAt: Date | null; endlessScore: number; endlessWave: number; endlessAt: Date | null }
const NO_RESULT: Result = { bestScore: 0, bestAt: null, endlessScore: 0, endlessWave: 0, endlessAt: null };

/** tester: Admins dürfen auch Szenarien in der Vorschau spielen */
export async function startRun(userId: string, want: StartRequest, version: number, tester = false): Promise<StartedRun | Failure> {
  if (version !== GAME_VERSION) return OUTDATED;
  const row = await prisma.omageddonPlayer.findUnique({ where: { userId }, select: { progressJson: true } });
  const progress = parseProgress(row?.progressJson ?? null);
  const week = want.weekly ? weeklyRun() : null;
  const unlocked = week ? weeklyUnlocked(week.key) : unlockedIds(progress);
  const { hero, weapon, danger, scenario } = week ?? want;
  if (!week && !isScenarioOpen(scenario, progress, tester)) return { error: "Dieses Szenario hast du noch nicht freigeschaltet.", status: 403 };
  if (!week && !(danger >= 1 && danger <= openDanger(progress, scenario))) return { error: "Diese Stufe hast du noch nicht freigeschaltet.", status: 403 };
  if (!week && !isAllowedStart(hero, weapon, unlocked)) return { error: "Diese Figur oder Waffe hast du noch nicht freigeschaltet.", status: 403 };
  const run = { runId: randomUUID(), runSeed: week?.seed ?? randomInt(1, 2 ** 31 - 1), runHero: hero, runWeapon: weapon, runDanger: danger, runScenario: scenario, runWeek: week?.key ?? null, runStartedAt: new Date(), runUnlocked: unlocked, runWon: false };
  await prisma.omageddonPlayer.upsert({ where: { userId }, create: { userId, ...run }, update: run });
  return { runId: run.runId, seed: run.runSeed, unlocked, hero: hero as HeroId, weapon: weapon as WeaponId, danger, scenario, weekly: !!week, guest: guestOn(run.runStartedAt, run.runWeek) };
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
  const scenario = isScenario(row.runScenario) ? row.runScenario : "haus";
  const old = scenario === "haus" ? row : await prisma.omageddonScenario.findUnique({ where: { userId_scenario: { userId, scenario } }, select: RESULT }) ?? NO_RESULT;
  // Schon gewertet, nur die Antwort kam nicht an: aktuellen Stand noch einmal liefern
  const current = async (): Promise<FinishedRun> => ({
    progress: before, scenario, best: old.bestScore, newBest: false, place: await getPlace(scenario, old), fresh: [], newDanger: null, newScenario: null,
    endless: row.runWon && !row.runStartedAt ? { ...await endlessStand(scenario, old), newBest: false } : null,
    week: row.runWeek ? { ...await weekStand(row), newBest: false } : null,
  });
  if (!row.runStartedAt) return current();
  if (version !== GAME_VERSION) return OUTDATED;

  const now = new Date();
  const g = verifyRun({
    seed: row.runSeed!, hero: row.runHero as HeroId, weapon: row.runWeapon as WeaponId, unlocked: row.runUnlocked, danger: row.runDanger, scenario, guest: guestOn(row.runStartedAt, row.runWeek),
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
  const newBest = !row.runWeek && !row.runWon && score > old.bestScore;
  const best = newBest ? { bestScore: score, bestWave: g.win?.wave ?? g.wave, bestHero: g.hero, bestWeapon: g.startWeapon, bestDanger: g.danger, bestAt: now } : {};
  const newEndless = g.endless && g.score > old.endlessScore;
  const endless = newEndless ? { endlessScore: g.score, endlessWave: g.wave, endlessHero: g.hero, endlessDanger: g.danger, endlessAt: now } : {};
  // Nach dem Sieg bleibt der Lauf offen, falls es im Endlos-Modus weitergeht
  const state = g.win && !g.endless && !row.runWeek ? { runWon: true } : { runWon: g.endless, runStartedAt: null };
  // Bedingung auf den offenen Lauf: doppelt abgeschickt zählt trotzdem nur einmal
  const where = { userId, runId, runStartedAt: { not: null }, runWon: row.runWon };
  const data = { progressJson: JSON.stringify(progress), ...state, ...week };
  const { count } = scenario === "haus"
    ? await prisma.omageddonPlayer.updateMany({ where, data: { ...data, ...best, ...endless } })
    : await prisma.$transaction(async (tx) => {
      const r = await tx.omageddonPlayer.updateMany({ where, data });
      const result = { ...best, ...endless };
      if (r.count > 0 && (newBest || newEndless)) await tx.omageddonScenario.upsert({ where: { userId_scenario: { userId, scenario } }, create: { userId, scenario, ...result }, update: result });
      return r;
    });
  if (count === 0) return { error: "Dieser Lauf wurde schon gewertet.", status: 409 };
  return {
    progress, scenario, newBest, best: newBest ? score : old.bestScore,
    place: await getPlace(scenario, { bestScore: newBest ? score : old.bestScore, bestAt: newBest ? now : old.bestAt }),
    fresh: UNLOCKS.filter((u) => isDone(u, progress) && !isDone(u, before)).map((u) => u.id),
    newDanger: openDanger(progress, scenario) > openDanger(before, scenario) ? openDanger(progress, scenario) : null,
    newScenario: visibleScenarios(false).find((id) => isScenarioOpen(id, progress, false) && !isScenarioOpen(id, before, false)) ?? null,
    endless: g.endless ? { ...await endlessStand(scenario, { ...old, ...endless }), newBest: newEndless } : null,
    week: row.runWeek ? { ...await weekStand({ ...row, ...week }), newBest: newWeek } : null,
  };
}

/** Platz in der Rangliste; bei Gleichstand liegt vorn, wer früher dort war */
async function getPlace(scenario: ScenarioId, { bestScore, bestAt }: Pick<Result, "bestScore" | "bestAt">): Promise<number | null> {
  if (bestScore <= 0 || !bestAt) return null;
  const OR = [{ bestScore: { gt: bestScore } }, { bestScore, bestAt: { lt: bestAt } }];
  return 1 + (scenario === "haus" ? await prisma.omageddonPlayer.count({ where: { OR } }) : await prisma.omageddonScenario.count({ where: { scenario, OR } }));
}

async function endlessStand(scenario: ScenarioId, { endlessScore, endlessWave: wave, endlessAt }: Omit<Result, "bestScore" | "bestAt">): Promise<EndlessStand> {
  if (endlessScore <= 0 || !endlessAt) return { best: 0, wave: 0, place: null };
  const OR = [{ endlessScore: { gt: endlessScore } }, { endlessScore, endlessAt: { lt: endlessAt } }];
  const ahead = scenario === "haus" ? await prisma.omageddonPlayer.count({ where: { OR } }) : await prisma.omageddonScenario.count({ where: { scenario, OR } });
  return { best: endlessScore, wave, place: ahead + 1 };
}

async function weekStand(own: { userId: string; weekKey: string | null; weekScore: number; weekAt: Date | null }): Promise<WeekStand> {
  const { weekKey, weekScore: best, weekAt } = own;
  if (weekKey !== weeklyRun().key || best <= 0 || !weekAt) return { best: 0, place: null };
  const ahead = await prisma.omageddonPlayer.count({ where: { weekKey, OR: [{ weekScore: { gt: best } }, { weekScore: best, weekAt: { lt: weekAt } }] } });
  return { best, place: ahead + 1 };
}

/** Fortschritt und Bestwerte in den sichtbaren Szenarien */
export async function getPlayer(userId: string, scenarios: ScenarioId[] = ["haus"]): Promise<{ progress: Progress; stands: Partial<Record<ScenarioId, Stand>>; week: WeekStand }> {
  const others = scenarios.filter((id) => id !== "haus");
  const [row, more] = await Promise.all([
    prisma.omageddonPlayer.findUnique({ where: { userId }, select: { userId: true, weekKey: true, weekScore: true, weekAt: true, progressJson: true, ...RESULT } }),
    others.length ? prisma.omageddonScenario.findMany({ where: { userId, scenario: { in: others } }, select: { scenario: true, ...RESULT } }) : [],
  ]);
  const stand = async (id: ScenarioId): Promise<[ScenarioId, Stand]> => {
    const r = (id === "haus" ? row : more.find((m) => m.scenario === id)) ?? NO_RESULT;
    const [place, endless] = await Promise.all([getPlace(id, r), endlessStand(id, r)]);
    return [id, { best: r.bestScore, place, endless }];
  };
  const [stands, week] = await Promise.all([Promise.all(scenarios.map(stand)), row ? weekStand(row) : { best: 0, place: null }]);
  return { progress: parseProgress(row?.progressJson ?? null), stands: Object.fromEntries(stands), week };
}

const nameOf = (u: { username: string | null; name: string | null }) => u.username ?? u.name ?? "Unbekannt";

export async function getRanking(limit: number, scenario: ScenarioId = "haus") {
  const query = {
    orderBy: [{ bestScore: "desc" as const }, { bestAt: "asc" as const }], take: limit,
    select: { userId: true, bestScore: true, bestWave: true, bestHero: true, bestDanger: true, user: USER },
  };
  const where = { bestScore: { gt: 0 } };
  const rows = scenario === "haus" ? await prisma.omageddonPlayer.findMany({ where, ...query }) : await prisma.omageddonScenario.findMany({ where: { scenario, ...where }, ...query });
  return rows.map((r) => ({
    userId: r.userId, name: nameOf(r.user), image: r.user.image,
    score: r.bestScore, wave: r.bestWave, hero: r.bestHero as HeroId | null, danger: r.bestDanger,
  }));
}

export async function getEndlessRanking(limit: number, scenario: ScenarioId = "haus") {
  const query = {
    orderBy: [{ endlessScore: "desc" as const }, { endlessAt: "asc" as const }], take: limit,
    select: { userId: true, endlessScore: true, endlessWave: true, endlessHero: true, endlessDanger: true, user: USER },
  };
  const where = { endlessScore: { gt: 0 } };
  const rows = scenario === "haus" ? await prisma.omageddonPlayer.findMany({ where, ...query }) : await prisma.omageddonScenario.findMany({ where: { scenario, ...where }, ...query });
  return rows.map((r) => ({
    userId: r.userId, name: nameOf(r.user), image: r.user.image,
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
    userId: r.userId, name: nameOf(r.user), image: r.user.image,
    score: r.weekScore, wave: r.weekWave, hero: hero as HeroId | null, danger,
  }));
}
