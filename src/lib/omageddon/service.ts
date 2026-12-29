// ============================================
// OMAgeddon — Läufe starten, prüfen und werten
// ============================================
// Je Mitglied gibt es genau eine Zeile (OmageddonPlayer) mit Fortschritt und offenem Lauf, dazu je weiterem Szenario eine
// mit dem persönlichen Bestwert (OmageddonScenario; der aus dem Haus steht in OmageddonPlayer). Ein Lauf kostet zwei
// kurze Anfragen: Start und Ende. Drei Arten von Läufen:
// - Kampagne: ein Szenario mit festem Ende, schaltet Stufen und Szenarien frei. Keine Rangliste.
// - Wochenlauf: für alle gleich. Wer ihn gewinnt, bekommt einmal je Woche Münzen. Keine Rangliste.
// - Workshop: eine Kampagne aus der Werkstatt (campaign.ts). Zählt nur für ihre eigenen Stufen und den eigenen Bestwert.
// - Endlos: Monats- und All-Time-Rangliste mit Belohnungen zum Monatsende (ranking.ts).

import { randomInt, randomUUID } from "node:crypto";
import { getCommunityUnlocks, goalsAfterRun, recordRun, type GoalProgress } from "@/lib/game-goals/service";
import { payReward } from "@/lib/game-rewards";
import { seasonKey } from "@/lib/month-season";
import { prisma } from "@/lib/prisma";
import { OMAGEDDON_WEEKLY_COINS } from "@/lib/reward-rules";
import { ENDLESS, GAME_VERSION, isScenario, type GuestId, type HeroId, type ScenarioId, type WeaponId } from "./data";
import { compileCampaign, parseRunKey, runKey, storyKey, type Story } from "./campaign";
import { getOpenStory, getStoryVersion } from "./campaigns";
import { allyStage } from "./ally-stage";
import { newInCodex } from "./codex";
import { ALL_TIME, getEndlessStand, recordEndless, type EndlessStand } from "./ranking";
import { addRun, addStoryRun, isDone, isScenarioOpen, modesOpen, openStoryDanger, parseProgress, openDanger, unlockedIds, visibleScenarios, UNLOCKS, type Progress } from "./unlocks";
import { isAllowedStart, verifyRun } from "./verify";
import { guestOn, weeklyUnlocked, weeklyRun } from "./weekly";

export type RunMode = "campaign" | "endless" | "weekly" | "workshop";
/** Steht statt des Szenarios in runScenario */
export const ENDLESS_RUN = "endlos";

export interface StartedRun { runId: string; seed: number; unlocked: string[]; hero: HeroId; weapon: WeaponId; danger: number; scenario: ScenarioId; mode: RunMode; /** Gast des Tages, hängt nur am Startzeitpunkt */ guest: GuestId; /** Nur im Werkstatt-Lauf; `scenario` hat dann keine Bedeutung */ story?: Story }
/** Beim Wochenlauf gibt der Server alles vor, im Endlos-Modus zählen nur Figur und Waffe */
export interface StartRequest { hero: string; weapon: string; danger: number; scenario: ScenarioId; mode: RunMode; /** Kennung der Workshop-Kampagne */ story?: string }
/** Wochenlauf der laufenden Woche: eigener Bestwert und ob er schon gewonnen (und belohnt) ist */
export interface WeekStand { best: number; won: boolean }
/** Eigene Bestwerte im Endlos-Modus */
export interface EndlessStands { month: EndlessStand; all: EndlessStand }
export interface FinishedRun {
  progress: Progress;
  mode: RunMode;
  scenario: ScenarioId;
  /** Kennung der Workshop-Kampagne, sonst null */
  story: string | null;
  /** Eigener Bestwert, passend zur Art des Laufs (Szenario, Woche oder All-Time) */
  best: number;
  newBest: boolean;
  /** Kennungen der Freischaltungen aus dieser Wertung */
  fresh: string[];
  /** Neue Einträge im Kodex (Schlüssel) */
  codex: string[];
  /** Durch diesen Sieg freigeschaltete Schwierigkeit */
  newDanger: number | null;
  /** Durch diesen Sieg freigeschaltetes Szenario */
  newScenario: ScenarioId | null;
  /** Durch diesen Sieg sind Endlos-Modus und Wochenlauf offen */
  newModes: boolean;
  /** Nur nach einem Lauf im Endlos-Modus */
  endless: (EndlessStands & { newMonthBest: boolean }) | null;
  /** Nur nach einem Wochenlauf. coins: gerade gutgeschriebene Belohnung */
  week: (WeekStand & { coins: number }) | null;
  /** Special-Ziele der Community, zu denen der Lauf etwas beigetragen hat */
  goals: GoalProgress[];
}
export interface Failure { error: string; status: number }

const OUTDATED: Failure = { error: "OMAgeddon wurde gerade aktualisiert. Bitte lade die Seite neu.", status: 409 };

/** tester: Admins dürfen auch Szenarien in der Vorschau spielen */
export async function startRun(userId: string, want: StartRequest, version: number, tester = false): Promise<StartedRun | Failure> {
  if (version !== GAME_VERSION) return OUTDATED;
  const { mode } = want;
  const [row, community] = await Promise.all([prisma.omageddonPlayer.findUnique({ where: { userId }, select: { progressJson: true } }), getCommunityUnlocks()]);
  const progress = parseProgress(row?.progressJson ?? null, community);
  const week = mode === "weekly" ? weeklyRun() : null;
  const unlocked = week ? weeklyUnlocked(week.key) : unlockedIds(progress);
  const { hero, weapon, scenario } = week ?? want, danger = mode === "endless" ? ENDLESS.danger : (week ?? want).danger;
  if (mode !== "campaign" && !modesOpen(progress) && !(tester && mode === "workshop")) return { error: "Endlos-Modus, Wochenlauf und Geschichten öffnen sich nach deinem ersten Sieg in der Kampagne.", status: 403 };
  const story = mode === "workshop" ? await getOpenStory(want.story ?? "") : null;
  if (mode === "workshop") {
    if (!story) return { error: "Diese Geschichte gibt es nicht mehr.", status: 404 };
    if (!(danger >= 1 && danger <= openStoryDanger(progress, story.id))) return { error: "Diese Stufe hast du noch nicht freigeschaltet.", status: 403 };
  }
  if (mode === "campaign") {
    if (!isScenarioOpen(scenario, progress, tester)) return { error: "Diese Kampagne hast du noch nicht freigeschaltet.", status: 403 };
    if (!(danger >= 1 && danger <= openDanger(progress, scenario))) return { error: "Diese Stufe hast du noch nicht freigeschaltet.", status: 403 };
  }
  if (!week && !isAllowedStart(hero, weapon, unlocked)) return { error: "Diese Figur oder Waffe hast du noch nicht freigeschaltet.", status: 403 };
  const run = { runId: randomUUID(), runSeed: week?.seed ?? randomInt(1, 2 ** 31 - 1), runHero: hero, runWeapon: weapon, runDanger: danger, runScenario: mode === "endless" ? ENDLESS_RUN : story ? runKey(story.id, story.version) : scenario, runWeek: week?.key ?? null, runStartedAt: new Date(), runUnlocked: unlocked };
  await prisma.omageddonPlayer.upsert({ where: { userId }, create: { userId, ...run }, update: run });
  return { runId: run.runId, seed: run.runSeed, unlocked, hero: hero as HeroId, weapon: weapon as WeaponId, danger, scenario, mode, guest: guestOn(run.runStartedAt, run.runWeek), ...(story && { story }) };
}

/** Wartet der Server noch auf diesen Lauf? (nicht gewertet und nicht durch einen neuen ersetzt) */
export async function isRunOpen(userId: string, runId: string): Promise<boolean> {
  const row = await prisma.omageddonPlayer.findUnique({ where: { userId }, select: { runId: true, runStartedAt: true } });
  return row?.runId === runId && row.runStartedAt !== null;
}

export async function finishRun(userId: string, runId: string, inputs: number[], frames: number, version: number): Promise<FinishedRun | Failure> {
  const row = await prisma.omageddonPlayer.findUnique({ where: { userId } });
  if (row && !row.runId) return { error: "OMAgeddon wurde für alle zurückgesetzt. Dieser Lauf zählt deshalb nicht mehr.", status: 409 };
  if (!row || row.runId !== runId) return { error: "Du hast inzwischen einen anderen Lauf gestartet. Dieser hier zählt deshalb nicht.", status: 409 };
  const before = parseProgress(row.progressJson, await getCommunityUnlocks());
  const made = parseRunKey(row.runScenario);
  const mode: RunMode = made ? "workshop" : row.runWeek ? "weekly" : row.runScenario === ENDLESS_RUN ? "endless" : "campaign";
  const scenario = isScenario(row.runScenario) ? row.runScenario : "haus";
  /** Zeile des Bestwerts; der aus dem Haus steht in OmageddonPlayer */
  const bestIn = made ? storyKey(made.id) : scenario, key = { userId_scenario: { userId, scenario: bestIn } }, own = mode === "campaign" || mode === "workshop";
  const oldBest = !own ? 0 : bestIn === "haus" ? row.bestScore : (await prisma.omageddonScenario.findUnique({ where: key, select: { bestScore: true } }))?.bestScore ?? 0;
  const base = { mode, scenario, story: made?.id ?? null };
  // Schon gewertet, nur die Antwort kam nicht an: aktuellen Stand noch einmal liefern
  if (!row.runStartedAt) {
    const endless = mode === "endless" ? { ...await endlessStands(userId), newMonthBest: false } : null, week = mode === "weekly" ? { ...weekStand(row), coins: 0 } : null;
    return { ...base, progress: before, best: endless?.all.best ?? week?.best ?? oldBest, newBest: false, fresh: [], codex: [], newDanger: null, newScenario: null, newModes: false, endless, week, goals: [] };
  }
  if (version !== GAME_VERSION) return OUTDATED;

  const story = made && (await getStoryVersion(made.id, made.version));
  if (made && !story) return { error: "Diese Geschichte gibt es nicht mehr.", status: 422 };
  const now = new Date();
  const g = verifyRun({
    seed: row.runSeed!, hero: row.runHero as HeroId, weapon: row.runWeapon as WeaponId, unlocked: row.runUnlocked, danger: row.runDanger, scenario, custom: story ? compileCampaign(story.campaign) : undefined, endless: mode === "endless", guest: guestOn(row.runStartedAt, row.runWeek),
    inputs, frames, elapsedMs: now.getTime() - row.runStartedAt.getTime(),
  });
  if (!g) return { error: "Dieser Lauf konnte nicht gewertet werden.", status: 422 };

  const progress = story ? addStoryRun(before, story.id, g) : addRun(before, g), { score, wave } = g;
  const newWeek = mode === "weekly" && (row.weekKey !== row.runWeek || score > row.weekScore);
  const weekData = newWeek ? { weekKey: row.runWeek, weekScore: score, weekWave: wave, weekAt: now } : {};
  // Der erste Sieg je Woche wird belohnt
  const coins = mode === "weekly" && g.win && row.weekPaid !== row.runWeek ? OMAGEDDON_WEEKLY_COINS : 0;
  const newBest = own && score > oldBest;
  const best = newBest ? { bestScore: score, bestWave: wave, bestHero: g.hero, bestWeapon: g.startWeapon, bestDanger: g.danger, bestAt: now } : {};
  const counts = mode !== "workshop" && (mode !== "campaign" || visibleScenarios(false, before).includes(scenario));
  const saved = await prisma.$transaction(async (tx) => {
    // Bedingung auf den offenen Lauf: doppelt abgeschickt zählt trotzdem nur einmal, auch bei der Belohnung
    const { count } = await tx.omageddonPlayer.updateMany({
      where: { userId, runId, runStartedAt: { not: null } },
      data: { progressJson: JSON.stringify({ ...progress, community: undefined }), runStartedAt: null, ...weekData, ...(coins > 0 && { weekPaid: row.runWeek }), ...(bestIn === "haus" && best) },
    });
    if (count === 0) return null;
    if (newBest && bestIn !== "haus") await tx.omageddonScenario.upsert({ where: key, create: { userId, scenario: bestIn, ...best }, update: best });
    if (coins > 0) await payReward(userId, "OMAgeddon: Wochenlauf gewonnen", { coins, rankPoints: 0 }, tx);
    // Probeläufe der Admins in der Vorschau zählen nicht für die Community
    if (counts) await recordRun(tx, userId, g, now);
    return mode === "endless" ? recordEndless(tx, userId, { score, wave, hero: g.hero }, now) : { month: false, all: false };
  });
  if (!saved) return { error: "Dieser Lauf wurde schon gewertet.", status: 409 };
  // Der Lauf ist gewertet; ein Fehler bei der Anzeige der Ziele darf das nicht verdecken
  const goals = counts ? await goalsAfterRun(g, now).catch((err) => { console.error("[omageddon] Community-Ziele", err); return []; }) : [];
  const endless = mode === "endless" ? { ...await endlessStands(userId), newMonthBest: saved.month } : null;
  const week = mode === "weekly" ? { ...weekStand({ ...row, ...weekData, ...(coins > 0 && { weekPaid: row.runWeek }) }), coins } : null;
  const openTo = (p: Progress) => (story ? openStoryDanger(p, story.id) : openDanger(p, scenario));
  return {
    ...base, progress,
    best: endless?.all.best ?? week?.best ?? Math.max(score, oldBest),
    newBest: newBest || newWeek || saved.all,
    fresh: UNLOCKS.filter((u) => isDone(u, progress) && !isDone(u, before)).map((u) => u.id),
    codex: newInCodex(before, progress, allyStage(progress.community)),
    newDanger: mode !== "endless" && openTo(progress) > openTo(before) ? openTo(progress) : null,
    newScenario: visibleScenarios(false, progress).find((id) => isScenarioOpen(id, progress, false) && !isScenarioOpen(id, before, false)) ?? null,
    newModes: modesOpen(progress) && !modesOpen(before),
    endless, week, goals,
  };
}

async function endlessStands(userId: string): Promise<EndlessStands> {
  const [month, all] = await Promise.all([getEndlessStand(userId, seasonKey()), getEndlessStand(userId, ALL_TIME)]);
  return { month, all };
}

function weekStand(own: { weekKey: string | null; weekScore: number; weekPaid: string | null } | null): WeekStand {
  const { key } = weeklyRun();
  return { best: own?.weekKey === key ? own.weekScore : 0, won: own?.weekPaid === key };
}

/** Bestwerte je Szenario, dazu die der Workshop-Kampagnen unter storyKey */
export type Bests = Partial<Record<string, number>>;
/** Fortschritt und eigene Bestwerte */
export async function getPlayer(userId: string): Promise<{ progress: Progress; bests: Bests; week: WeekStand; endless: EndlessStands }> {
  const [row, others, endless, community] = await Promise.all([
    prisma.omageddonPlayer.findUnique({ where: { userId }, select: { progressJson: true, bestScore: true, weekKey: true, weekScore: true, weekPaid: true } }),
    prisma.omageddonScenario.findMany({ where: { userId }, select: { scenario: true, bestScore: true } }),
    endlessStands(userId),
    getCommunityUnlocks(),
  ]);
  return {
    progress: parseProgress(row?.progressJson ?? null, community), week: weekStand(row), endless,
    bests: { haus: row?.bestScore ?? 0, ...Object.fromEntries(others.map((o) => [o.scenario, o.bestScore])) },
  };
}
