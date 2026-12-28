// ============================================
// OMAgeddon — Ranglisten des Endlos-Modus (Monat und All-Time) und Monatsabschluss
// ============================================
// Aufbau wie OMA Blocks (lib/blocks/scores.ts): OmageddonBest hat je Mitglied eine Zeile für den Monat ("YYYY-MM") und
// eine für "all". Ab dem Monatsersten zählt einfach die neue Zeile. Der Cron (cron/blocks-season) friert den Endstand in
// OmageddonSeason ein und zahlt die festen Belohnungen aus (lib/reward-rules.ts).

import type { Prisma } from "@prisma/client";
import { payReward } from "@/lib/game-rewards";
import { seasonKey, seasonLabel } from "@/lib/month-season";
import { notifyUsers } from "@/lib/notify-dispatch";
import { prisma } from "@/lib/prisma";
import { BLOCKS_MONTH_PARTICIPATION_COINS, BLOCKS_MONTH_PLACES, blocksMonthPlaceReward } from "@/lib/reward-rules";
import type { HeroId } from "./data";

export const ALL_TIME = "all";
/** Erster Monat mit Belohnungen. Davor läuft die Wertung nur mit: Für ein paar Tage Dezember gäbe es sonst volle Preise. */
export const FIRST_PAID_SEASON = "2027-01";

export interface RankingRow { userId: string; name: string; image: string | null; score: number; wave: number; hero: HeroId }
/** Bestwert und Platz in einer Wertung */
export interface EndlessStand { best: number; wave: number; place: number | null }

/** Höchste Punktzahl zuerst, bei Gleichstand liegt vorn, wer früher dort war */
export async function getEndlessRanking(season: string, limit: number): Promise<RankingRow[]> {
  const rows = await prisma.omageddonBest.findMany({
    where: { season }, orderBy: [{ score: "desc" }, { reachedAt: "asc" }], take: limit,
    select: { userId: true, score: true, wave: true, hero: true, user: { select: { username: true, name: true, image: true } } },
  });
  return rows.map((r) => ({ userId: r.userId, name: r.user.username ?? r.user.name ?? "Unbekannt", image: r.user.image, score: r.score, wave: r.wave, hero: r.hero as HeroId }));
}

export async function getEndlessStand(userId: string, season: string): Promise<EndlessStand> {
  const own = await prisma.omageddonBest.findUnique({ where: { userId_season: { userId, season } } });
  if (!own) return { best: 0, wave: 0, place: null };
  const ahead = await prisma.omageddonBest.count({ where: { season, OR: [{ score: { gt: own.score } }, { score: own.score, reachedAt: { lt: own.reachedAt } }] } });
  return { best: own.score, wave: own.wave, place: ahead + 1 };
}

/** Trägt einen geprüften Endlos-Lauf für den laufenden Monat und All-Time ein, wo er besser ist */
export async function recordEndless(tx: Prisma.TransactionClient, userId: string, run: { score: number; wave: number; hero: HeroId }, now: Date): Promise<{ month: boolean; all: boolean }> {
  const better = async (season: string): Promise<boolean> => {
    const key = { userId_season: { userId, season } };
    const old = await tx.omageddonBest.findUnique({ where: key, select: { score: true } });
    if (run.score <= (old?.score ?? 0)) return false;
    const data = { score: run.score, wave: run.wave, hero: run.hero, reachedAt: now };
    await tx.omageddonBest.upsert({ where: key, create: { userId, season, ...data }, update: data });
    return true;
  };
  return { month: await better(seasonKey(now)), all: await better(ALL_TIME) };
}

/** Schließt abgelaufene Monate ab und zahlt aus. Ein Monat wird über OmageddonSeason genau einmal abgeschlossen. */
export async function finalizeDueOmageddonSeasons(now: Date = new Date(), notify: typeof notifyUsers = notifyUsers): Promise<string[]> {
  const rows = await prisma.omageddonBest.findMany({ where: { season: { gte: FIRST_PAID_SEASON, lt: seasonKey(now) } }, distinct: ["season"], select: { season: true } });
  if (rows.length === 0) return [];
  const done = new Set((await prisma.omageddonSeason.findMany({ select: { season: true } })).map((s) => s.season));
  const finalized: string[] = [];
  for (const { season } of rows) {
    if (done.has(season)) continue;
    const ranking = await getEndlessRanking(season, 50);
    const claimed = await prisma.omageddonSeason.create({ data: { season, rankingJson: JSON.stringify(ranking) } }).then(() => true).catch(() => false);
    if (!claimed) continue;
    finalized.push(season);
    const label = seasonLabel(season);
    for (const [i, row] of ranking.slice(0, BLOCKS_MONTH_PLACES).entries()) {
      const title = `OMAgeddon: Platz ${i + 1} im ${label}`, reward = blocksMonthPlaceReward(i + 1);
      await payReward(row.userId, title, reward);
      const parts = [reward.coins > 0 && `${reward.coins} Münzen`, `${reward.rankPoints} Rang-Punkte`].filter(Boolean).join(" und ");
      await notify([row.userId], "points", { title, body: `Mit ${row.score.toLocaleString("de-DE")} Punkten bist du im Endlos-Modus auf Platz ${i + 1} gelandet. Deine Belohnung: ${parts}.`, url: "/games/omageddon#omageddon-ranking" });
    }
    // Teilnahme: alle mit mindestens einem gewerteten Endlos-Lauf im Monat
    for (const { userId } of await prisma.omageddonBest.findMany({ where: { season }, select: { userId: true } })) {
      await payReward(userId, `OMAgeddon: Teilnahme im ${label}`, { coins: BLOCKS_MONTH_PARTICIPATION_COINS, rankPoints: 0 });
    }
  }
  return finalized;
}
