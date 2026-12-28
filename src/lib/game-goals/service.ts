// ============================================
// Community-Ziele der Spiele — Stand, Beiträge, Freischaltungen, Auszahlung (Regeln in rules.ts)
// ============================================
// OMA Blocks: Der Stand kommt aus den gewerteten Solo-Runden (BlocksRun).
// OMAgeddon speichert keine einzelnen Läufe. Jeder gewertete Lauf zählt deshalb in OmageddonTally hoch, je Mitglied einmal
// für den Monat (scope "YYYY-MM") und für jedes laufende Special-Ziel (scope = Kennung des Ziels).

import type { GameGoal, Prisma } from "@prisma/client";
import { payReward } from "@/lib/game-rewards";
import { cachedInMemory } from "@/lib/memory-cache";
import { monthRange, reachedSteps, shiftMonth } from "@/lib/month-goal";
import { seasonKey, seasonLabel } from "@/lib/month-season";
import { notifyUsers } from "@/lib/notify-dispatch";
import { prisma } from "@/lib/prisma";
import { GAME_GOAL_STEPS } from "@/lib/reward-rules";
import type { OmageddonEngine } from "@/lib/omageddon/engine";
import { getBerlinDateParts } from "@/lib/time";
import { allyStage, veil } from "@/lib/omageddon/ally-stage";
import { checkDraft, GAME_GOALS_START, GOAL_GAMES, goalPercent, goalStatus, MONTH_METRICS, monthMetric, monthTarget, runAmount, SHOW_AFTER_DAYS, specialMetric, UNLOCKABLES, unlockLabel, type GoalDraft, type GoalGame, type GoalMetric, type GoalStatus } from "./rules";

type Db = Prisma.TransactionClient;
const GAME_NAME: Record<GoalGame, string> = { blocks: "OMA Blocks", omageddon: "OMAgeddon" };
const GAME_URL: Record<GoalGame, string> = { blocks: "/games/blocks#community-ziel", omageddon: "/games/omageddon#community-ziel" };
const sum = (by: Map<string, number>) => [...by.values()].reduce((a, b) => a + b, 0);

async function tally(scope: string, metric: string, db: Db = prisma): Promise<Map<string, number>> {
  const rows = await db.omageddonTally.findMany({ where: { scope, metric }, select: { userId: true, amount: true } });
  return new Map(rows.map((r) => [r.userId, r.amount]));
}

// ── Monatsziele ──

async function monthBy(game: GoalGame, metric: string, month: string): Promise<Map<string, number>> {
  if (game === "omageddon") return tally(month, metric);
  const { start, end } = monthRange(month);
  const rows = await prisma.blocksRun.groupBy({ by: ["userId"], where: { finishedAt: { gte: start, lt: end } }, _sum: { lines: true, pieces: true, score: true } });
  return new Map(rows.map((r) => [r.userId, r._sum[metric as "lines" | "pieces" | "score"] ?? 0] as const).filter(([, n]) => n > 0));
}

/** Ziel des Monats; entsteht beim ersten Aufruf und bleibt dann fest. */
async function ensureMonth(game: GoalGame, month: string): Promise<GameGoal | null> {
  if (month < GAME_GOALS_START) return null;
  const id = `${game}-${month}`, found = await prisma.gameGoal.findUnique({ where: { id } });
  if (found) return found;
  const metric = monthMetric(game, month), { start, end } = monthRange(month);
  const past = await Promise.all([1, 2, 3].map(async (n) => sum(await monthBy(game, metric.key, shiftMonth(month, -n)))));
  await prisma.gameGoal.createMany({ data: [{ id, game, kind: "month", metric: metric.key, target: monthTarget(metric, past), title: metric.title, published: true, startAt: start, endAt: end }], skipDuplicates: true });
  return prisma.gameGoal.findUnique({ where: { id } });
}

async function monthStanding(game: GoalGame, month: string) {
  const goal = await ensureMonth(game, month);
  const metric = goal && MONTH_METRICS[game].find((m) => m.key === goal.metric);
  if (!goal || !metric) return null;
  const by = await monthBy(game, goal.metric, month), total = sum(by);
  return { goal, metric, by, total, percent: goalPercent(total, goal.target) };
}

export interface MonthView { month: string; metric: GoalMetric; target: number; total: number; percent: number; contributors: number; mine: number }

/** Stand für die Spielseite, höchstens eine Minute alt */
export async function getMonthView(game: GoalGame, userId: string, now: Date = new Date()): Promise<MonthView | null> {
  const month = seasonKey(now);
  if (month < GAME_GOALS_START) return null;
  const s = await cachedInMemory(`game-goal:${game}:${month}`, 60_000, () => monthStanding(game, month));
  return s && { month, metric: s.metric, target: s.goal.target, total: s.total, percent: s.percent, contributors: s.by.size, mine: s.by.get(userId) ?? 0 };
}

/** Täglich (Cron): zahlt erreichte Stufen aus. Wer erst danach dazukommt, bekommt sie am nächsten Tag. */
export async function settleMonthGoals(now: Date = new Date(), notify: typeof notifyUsers = notifyUsers): Promise<{ id: string; percent: number; paid: number }[]> {
  const month = seasonKey(now), out: { id: string; percent: number; paid: number }[] = [];
  // Runden vom letzten Tag des Monats zählen noch
  const months = getBerlinDateParts(now).day <= 5 ? [shiftMonth(month, -1), month] : [month];
  for (const game of GOAL_GAMES) for (const m of months) {
    const s = await monthStanding(game, m);
    if (!s) continue;
    const { id } = s.goal, steps = reachedSteps(s.percent, GAME_GOAL_STEPS);
    let paid = 0;
    if (steps.length > 0) {
      const [users, done] = await Promise.all([
        prisma.user.findMany({ where: { id: { in: [...s.by.keys()] }, deletedAt: null }, select: { id: true } }),
        prisma.gameGoalReward.findMany({ where: { goalId: id }, select: { userId: true, step: true } }),
      ]);
      const has = new Set(done.map((r) => `${r.userId}:${r.step}`));
      for (const { id: userId } of users) for (const step of steps) {
        if (has.has(`${userId}:${step.pct}`)) continue;
        paid += await prisma.$transaction(async (tx) => {
          const { count } = await tx.gameGoalReward.createMany({ data: [{ goalId: id, userId, step: step.pct }], skipDuplicates: true });
          if (count > 0) await payReward(userId, `${GAME_NAME[game]}: Community-Ziel im ${seasonLabel(m)} zu ${step.pct} % geschafft`, { coins: step.coins, rankPoints: 0 }, tx);
          return count;
        });
      }
      const top = steps.at(-1)!.pct;
      const { count } = await prisma.gameGoal.updateMany({ where: { id, notifiedPct: { lt: top } }, data: { notifiedPct: top } });
      if (count === 1) {
        await notify(users.map((u) => u.id), "quest", {
          title: `${GAME_NAME[game]}: Community-Ziel zu ${top} % geschafft`,
          body: `${s.metric.title}: ${s.total.toLocaleString("de-DE")} von ${s.goal.target.toLocaleString("de-DE")} ${s.metric.unit}. Du hast mitgemacht und bekommst Münzen.`,
          url: GAME_URL[game],
        });
      }
    }
    out.push({ id, percent: s.percent, paid });
  }
  return out;
}

// ── OMAgeddon: Beiträge und Special-Ziele ──

const runningWhere = (now: Date) => ({ kind: "special", published: true, reachedAt: null, startAt: { lte: now }, OR: [{ endAt: null }, { endAt: { gt: now } }] });

/** Verbucht einen gewerteten Lauf. Gehört in dieselbe Transaktion wie das Abschließen des Laufs, damit nichts doppelt zählt. */
export async function recordRun(tx: Db, userId: string, g: OmageddonEngine, now: Date): Promise<void> {
  const goals = await tx.gameGoal.findMany({ where: runningWhere(now), select: { id: true, metric: true } });
  const month = seasonKey(now);
  const entries = [...MONTH_METRICS.omageddon.map((m) => ({ scope: month, metric: m.key })), ...goals.map((x) => ({ scope: x.id, metric: x.metric }))];
  for (const e of entries) {
    const amount = runAmount(e.metric, g);
    if (amount <= 0) continue;
    await tx.omageddonTally.upsert({ where: { scope_metric_userId: { ...e, userId } }, create: { ...e, userId, amount }, update: { amount: { increment: amount } } });
  }
}

export interface GoalProgress { id: string; title: string; unit: string; added: number; total: number; target: number; reached: boolean; unlocks: string[] }

/** Nach dem Verbuchen: Stand der Special-Ziele, zu denen der Lauf etwas beigetragen hat. Schließt geschaffte Ziele ab. */
export async function goalsAfterRun(g: OmageddonEngine, now: Date): Promise<GoalProgress[]> {
  const goals = await prisma.gameGoal.findMany({ where: runningWhere(now), orderBy: [{ startAt: "asc" }] });
  if (goals.length === 0) return [];
  const out: GoalProgress[] = [];
  for (const x of goals) {
    const added = runAmount(x.metric, g);
    if (added <= 0) continue;
    const total = sum(await tally(x.id, x.metric)), reached = await closeIfReached(x, total, now);
    out.push({ id: x.id, title: x.title, unit: specialMetric(x.metric)?.unit ?? "", added, total, target: x.target, reached, unlocks: x.unlocks.map(unlockLabel) });
  }
  // Erst jetzt: Vielleicht hat genau dieser Lauf Kapitel 2 geöffnet
  const hide = await hideAlly();
  return out.map((x) => ({ ...x, title: hide(x.title), unit: hide(x.unit), unlocks: x.unlocks.map(hide) }));
}

/** Verbirgt ALLYs Namen in allem, was Mitglieder lesen, solange Kapitel 2 nicht offen ist */
const hideAlly = async () => { const stage = allyStage(await getCommunityUnlocks()); return (text: string) => veil(text, stage); };

async function closeIfReached(x: GameGoal, total: number, now: Date): Promise<boolean> {
  if (total < x.target) return false;
  await prisma.gameGoal.updateMany({ where: { id: x.id, reachedAt: null }, data: { reachedAt: now } });
  return true;
}

/** Alles, was die Community schon gemeinsam freigeschaltet hat (Kennungen aus UNLOCKABLES) */
export async function getCommunityUnlocks(db: Db = prisma): Promise<string[]> {
  const rows = await db.gameGoal.findMany({ where: { kind: "special", reachedAt: { not: null } }, select: { unlocks: true } });
  return [...new Set(rows.flatMap((r) => r.unlocks))];
}
/** Dasselbe, höchstens eine Minute alt: für viel besuchte Seiten */
export const cachedCommunityUnlocks = (): Promise<string[]> => cachedInMemory("community-unlocks", 60_000, () => getCommunityUnlocks());
/** Für App-Funktionen wie ALLY: Hat die Community sie schon freigespielt? */
export const hasCommunityUnlock = async (key: string): Promise<boolean> => (await cachedCommunityUnlocks()).includes(key);

export interface SpecialView { id: string; title: string; text: string; metric: string; unit: string; status: GoalStatus; startAt: Date; endAt: Date | null; reachedAt: Date | null; target: number; total: number; percent: number; contributors: number; mine: number; unlocks: string[]; /** Freischaltungen in Worten */ labels: string[] }

interface Standing { x: GameGoal; by: Map<string, number> }
const standing = async (x: GameGoal): Promise<Standing> => ({ x, by: await tally(x.id, x.metric) });

function toView({ x, by }: Standing, userId: string | null, now: Date): SpecialView {
  const total = sum(by);
  return {
    id: x.id, title: x.title, text: x.text, metric: x.metric, unit: specialMetric(x.metric)?.unit ?? "", status: goalStatus(x, now), startAt: x.startAt, endAt: x.endAt, reachedAt: x.reachedAt,
    // Nach dem Abschluss bleibt es bei 100 %, auch wenn die Zielhöhe später anders wäre
    target: x.target, total, percent: x.reachedAt ? 100 : goalPercent(total, x.target), contributors: by.size, mine: (userId && by.get(userId)) || 0, unlocks: x.unlocks, labels: x.unlocks.map(unlockLabel),
  };
}

/** Kommende, laufende und frisch beendete Special-Ziele */
export async function loadSpecials(now: Date): Promise<Standing[]> {
  const since = new Date(now.getTime() - SHOW_AFTER_DAYS * 86_400_000);
  const goals = await prisma.gameGoal.findMany({
    where: { kind: "special", published: true, OR: [{ reachedAt: { gte: since } }, { reachedAt: null, endAt: null }, { reachedAt: null, endAt: { gte: since } }] },
    orderBy: [{ startAt: "asc" }],
  });
  return Promise.all(goals.map(standing));
}

/** Für Übersicht, Events und Spielseite, höchstens eine Minute alt */
export async function getSpecialViews(userId: string | null, now: Date = new Date()): Promise<SpecialView[]> {
  const goals = await cachedInMemory("special-goals", 60_000, () => loadSpecials(now));
  if (goals.length === 0) return [];
  return specialViews(goals, userId, now, await cachedInMemory("community-unlocks", 60_000, () => getCommunityUnlocks()));
}
export function specialViews(goals: Standing[], userId: string | null, now: Date, community: string[] = []): SpecialView[] {
  // Ein gerade geschafftes Ziel zählt schon, auch wenn der Zwischenspeicher der Freischaltungen noch älter ist
  const stage = allyStage([...community, ...goals.flatMap(({ x }) => (x.reachedAt ? x.unlocks : []))]), hide = (text: string) => veil(text, stage);
  const views = goals.map((s) => toView(s, userId, now)).map((v) => ({ ...v, title: hide(v.title), text: hide(v.text), unit: hide(v.unit), labels: v.labels.map(hide) }));
  const rank: GoalStatus[] = ["läuft", "geschafft", "bald", "beendet"];
  return views.sort((a, b) => rank.indexOf(a.status) - rank.indexOf(b.status));
}

export async function listSpecialGoals(now: Date = new Date()): Promise<(SpecialView & { published: boolean })[]> {
  const goals = await prisma.gameGoal.findMany({ where: { kind: "special" }, orderBy: [{ createdAt: "desc" }] });
  return Promise.all(goals.map(async (x) => ({ ...toView(await standing(x), null, now), published: x.published })));
}

const MISSING = "Dieses Ziel gibt es nicht mehr.";
const findSpecial = (id: string) => prisma.gameGoal.findFirst({ where: { id, kind: "special" } });

/** Legt ein Special-Ziel an (id = null) oder ändert es. Rückgabe: Fehlertext oder null */
export async function saveSpecialGoal(draft: GoalDraft, published: boolean, id: string | null, now: Date = new Date()): Promise<string | null> {
  const d = { ...draft, title: draft.title.trim(), text: draft.text.trim() }, error = checkDraft(d);
  if (error) return error;
  if (!id) {
    await prisma.gameGoal.create({ data: { ...d, game: "omageddon", kind: "special", published } });
    return null;
  }
  const x = await findSpecial(id);
  if (!x) return MISSING;
  // Geschafft: Was freigeschaltet ist, bleibt. Nur der Text lässt sich noch ändern
  if (x.reachedAt) {
    await prisma.gameGoal.update({ where: { id }, data: { title: d.title, text: d.text } });
    return null;
  }
  const total = sum(await tally(x.id, x.metric));
  if (total > 0 && d.metric !== x.metric) return "Es gibt schon Beiträge. Was gezählt wird, lässt sich deshalb nicht mehr ändern.";
  await prisma.gameGoal.update({ where: { id }, data: { ...d, startAt: total > 0 ? x.startAt : d.startAt, published: published || x.published } });
  // Mit einer kleineren Zielhöhe kann es schon geschafft sein
  const running = await prisma.gameGoal.findFirst({ where: { id, ...runningWhere(now) } });
  if (running) await closeIfReached(running, total, now);
  return null;
}

export async function endSpecialGoal(id: string, now: Date = new Date()): Promise<string | null> {
  const { count } = await prisma.gameGoal.updateMany({ where: { id, ...runningWhere(now) }, data: { endAt: now } });
  return count > 0 ? null : "Dieses Ziel läuft gerade nicht.";
}

/** Geschaffte Ziele bleiben: An ihnen hängt die Freischaltung */
export async function deleteSpecialGoal(id: string): Promise<string | null> {
  const { count } = await prisma.gameGoal.deleteMany({ where: { id, kind: "special", reachedAt: null } });
  if (count === 0) return "Geschaffte Ziele lassen sich nicht löschen, sonst wäre die Freischaltung wieder weg.";
  await prisma.omageddonTally.deleteMany({ where: { scope: id } });
  return null;
}

/** Meldet gestartete und geschaffte Special-Ziele an alle, jedes genau einmal. Läuft nach Änderungen, nach Läufen und täglich im Cron. */
export async function announceSpecialGoals(now: Date = new Date(), notify: typeof notifyUsers = notifyUsers): Promise<number> {
  const [started, reached] = await Promise.all([
    prisma.gameGoal.findMany({ where: { ...runningWhere(now), announcedAt: null } }),
    prisma.gameGoal.findMany({ where: { kind: "special", reachedAt: { not: null }, reachedNotifiedAt: null } }),
  ]);
  if (started.length + reached.length === 0) return 0;
  const users = (await prisma.user.findMany({ where: { deletedAt: null, leftServerAt: null }, select: { id: true } })).map((u) => u.id);
  let sent = 0;
  const hide = await hideAlly();
  for (const x of started) {
    const { count } = await prisma.gameGoal.updateMany({ where: { id: x.id, announcedAt: null }, data: { announcedAt: now } });
    if (count === 0) continue;
    await notify(users, "quest", { title: hide(`Neues Community-Ziel: ${x.title}`), body: hide(`Gemeinsam in OMAgeddon: ${x.target.toLocaleString("de-DE")} ${specialMetric(x.metric)?.unit}. Das schaltet ihr frei: ${x.unlocks.map(unlockLabel).join(", ")}.`), url: GAME_URL.omageddon });
    sent++;
  }
  for (const x of reached) {
    // Schon beim ersten Lauf geschafft: dann entfällt die Startmeldung
    const { count } = await prisma.gameGoal.updateMany({ where: { id: x.id, reachedNotifiedAt: null }, data: { reachedNotifiedAt: now, announcedAt: x.announcedAt ?? now } });
    if (count === 0) continue;
    const later = x.unlocks.some((k) => !UNLOCKABLES.find((u) => u.key === k)?.ready);
    await notify(users, "quest", { title: hide(`Gemeinsam geschafft: ${x.title}`), body: hide(`Freigeschaltet: ${x.unlocks.map(unlockLabel).join(", ")}.${later ? " Was noch nicht in der App ist, bereiten wir jetzt vor." : ""}`), url: GAME_URL.omageddon });
    sent++;
  }
  return sent;
}
