// ============================================
// Rückwirkende Rang-Punkte-Neuberechnung — Probelauf und Ausführung (nur Admins)
// ============================================
// Rechnet ab dem Reset (BotConfig app_era_start, sonst 13.11.2026) nach den festen Regeln neu:
//   1. Events: Abschluss-Ledger alt gegen neu (lib/reward-recalc.ts)
//   2. Reihen-Abschlüsse: Endplatzierung/Saison-Umfrage (neu nur noch Saisonbonus bei Special-Reihen)
//   3. OMA Blocks: abgeschlossene Monate seit dem Reset — 10…1 Rang-Punkte für Platz 1–10,
//      Teilnahme-Münzen (20) für alle mit gewertetem Spiel werden nachgezahlt
//   4. Übernahme vor dem Reset: Die Termine (und Abschlüsse) der behaltenen Reihen VOR dem Reset werden ebenso
//      neu berechnet; die Summe je User ersetzt die Übernahme-Buchung des Resets (LEGACY_TRANSFER_REASON).
//      Gebucht wird nur der Unterschied (LEGACY_RECALC_REASON) — eine zweite Ausführung bucht nichts doppelt.
// Münzen werden sonst nicht angefasst, Admin-Korrekturen (⚙️) bleiben unberührt.
// Ergebnis: je User eine Korrekturbuchung RECALC_REASON und ein Protokoll (vorher/nachher) in BotConfig.

import { prisma } from "./prisma";
import { getAppEraStart } from "./app-era";
import { eventHasPlacement } from "./event-placement";
import { COIN_PREFIX, RANK_PREFIX } from "./points";
import { seasonLabel } from "./month-season";
import {
  BLOCKS_MONTH_PARTICIPATION_COINS, blocksMonthPlaceReward, parseSeasonBonus, parseSpecialRewards,
  pollWinnerRewardFor, rewardEventTypeOf,
} from "./reward-rules";
import {
  LEGACY_RECALC_REASON, LEGACY_TRANSFER_REASON, RECALC_FALLBACK_START, RECALC_REASON, bookedEventRankPoints, diffMaps,
  recalcEvent, type RecalcCompletion,
} from "./reward-recalc";

const LOG_KEY = "reward_recalc_log";

type NumMap = Record<string, number>;

export type RecalcSourceLine = { kind: "event" | "series" | "blocks" | "legacy"; id: string; title: string; delta: NumMap };

export type RecalcPlan = {
  since: string;
  createdAt: string;
  /** Rang-Punkte-Differenz je User (Summe aller Quellen) */
  totals: NumMap;
  /** Nachzuzahlende Blocks-Teilnahme-Münzen je User */
  blocksCoins: { season: string; userIds: string[] }[];
  sources: RecalcSourceLine[];
  skipped: { id: string; title: string; why: string }[];
  /** Übernahme vor dem Reset: geprüfte Alt-Termine und Summen bisher/neu */
  legacy: { eventCount: number; seriesCount: number; oldTotal: number; newTotal: number };
  users: { id: string; name: string; before: number; after: number; delta: number }[];
  // intern für die Ausführung
  eventLedgers: { id: string; completionData: string }[];
  seriesCompletions: { id: string; seriesCompletionData: string; seriesStatConfig: string | null }[];
};

function addInto(target: NumMap, src: NumMap) {
  for (const [id, v] of Object.entries(src)) target[id] = (target[id] ?? 0) + v;
}

export async function buildRecalcPlan(): Promise<RecalcPlan> {
  const since = (await getAppEraStart()) ?? RECALC_FALLBACK_START;
  const totals: NumMap = {};
  const sources: RecalcSourceLine[] = [];
  const skipped: RecalcPlan["skipped"] = [];
  const eventLedgers: RecalcPlan["eventLedgers"] = [];
  const seriesCompletions: RecalcPlan["seriesCompletions"] = [];
  /** Reihen, deren Tabellenpunkte bisher auf die Rangliste übertragen wurden — wird abgeschaltet */
  const transferSeries = new Map<string, string | null>();

  // ── 1. Events ──
  const events = await prisma.event.findMany({
    where: { completionData: { not: null } },
    orderBy: { startAt: "asc" },
    select: {
      id: true, title: true, startAt: true, type: true, category: true, squadId: true, seriesId: true, teamMode: true,
      checkInEnabled: true, completionData: true, placementRewardsJson: true,
      registrations: { select: { userId: true, role: true, checkedInAt: true } },
      participants: { select: { userId: true } },
      teamEntries: { select: { id: true, registrations: { select: { userId: true } } } },
      _count: { select: { matches: true } },
      series: { select: { id: true, squadId: true, placementRewardsJson: true, seriesStatConfig: true } },
    },
  });
  /** Rang-Punkte nach den festen Regeln aus allem VOR dem Reset (ersetzt die Übernahme) */
  const legacyNew: NumMap = {};
  let legacyEventCount = 0;
  let legacySeriesCount = 0;
  for (const ev of events) {
    const legacy = ev.startAt < since;
    let cd: RecalcCompletion;
    try { cd = JSON.parse(ev.completionData as string); } catch { skipped.push({ id: ev.id, title: ev.title, why: "Abschlussdaten nicht lesbar" }); continue; }
    // Alt-Termine vor dem Reset brauchen kein Ledger: verglichen wird mit der Übernahme-Buchung
    if (!cd.rewardLedger && !legacy) { skipped.push({ id: ev.id, title: ev.title, why: "Kein Belohnungs-Ledger (sehr alter Abschluss)" }); continue; }

    let statCfg: { transferToGlobalRanking?: boolean } = {};
    try { statCfg = ev.series?.seriesStatConfig ? JSON.parse(ev.series.seriesStatConfig) : {}; } catch { /* leer */ }
    const dominionToRanking = !!statCfg.transferToGlobalRanking;
    if (ev.series && dominionToRanking) transferSeries.set(ev.series.id, ev.series.seriesStatConfig);

    const type = rewardEventTypeOf({ category: ev.category, teamBound: !!(ev.squadId ?? ev.series?.squadId) });
    const hasWinner = eventHasPlacement(ev);
    const inTournament = new Set(ev.participants.map(p => p.userId));
    const noShowIds = ev.checkInEnabled && ev._count.matches > 0
      ? ev.registrations.filter(r => r.role !== "spectator" && !r.checkedInAt && !inTournament.has(r.userId)).map(r => r.userId)
      : [];
    const teamLineups = ev.teamMode ? new Map(ev.teamEntries.map(e => [e.id, e.registrations.map(r => r.userId)])) : undefined;

    const oldRp = bookedEventRankPoints(cd, { dominionToRanking });
    const res = recalcEvent(cd, {
      type, hasWinner,
      playerIds: ev.registrations.filter(r => r.role === "player").map(r => r.userId),
      noShowIds, teamLineups,
      special: type === "special" ? parseSpecialRewards(ev.placementRewardsJson ?? ev.series?.placementRewardsJson) : undefined,
    });
    if (legacy) {
      addInto(legacyNew, res.rankPoints);
      legacyEventCount++;
    } else {
      const delta = diffMaps(oldRp, res.rankPoints);
      if (Object.keys(delta).length > 0) {
        sources.push({ kind: "event", id: ev.id, title: ev.title, delta });
        addInto(totals, delta);
      }
    }
    const sc = cd.seriesContrib
      ? { ...cd.seriesContrib, transferredParticipationPoints: {}, transferredStatPoints: {}, transferredSpectatorPoints: {}, transferredPlacementPoints: {} }
      : cd.seriesContrib;
    eventLedgers.push({ id: ev.id, completionData: JSON.stringify({ ...cd, rewardLedger: res.ledger, seriesContrib: sc }) });
  }

  // ── 2. Reihen-Abschlüsse ──
  const seriesList = await prisma.eventSeries.findMany({
    where: { seriesCompletionData: { not: null } },
    select: { id: true, name: true, category: true, squadId: true, placementRewardsJson: true, seriesCompletionData: true, seriesStatConfig: true },
  });
  for (const s of seriesList) {
    let cd: Record<string, unknown>;
    try { cd = JSON.parse(s.seriesCompletionData as string); } catch { continue; }
    const lockedAt = typeof cd.lockedAt === "string" ? new Date(cd.lockedAt) : null;
    // Ohne Datum gilt der Abschluss als vor dem Reset (er ging damals in die Übernahme ein)
    const legacy = !lockedAt || lockedAt < since;
    const type = rewardEventTypeOf({ category: s.category, teamBound: !!s.squadId });
    const special = type === "special" ? parseSpecialRewards(s.placementRewardsJson) : undefined;
    const oldRp: NumMap = {};
    const newRp: NumMap = {};
    const oldPlacements = (cd.placementRewards as { userId: string; place: number; coins: number; rankPoints: number }[] | null) ?? [];
    for (const p of oldPlacements) oldRp[p.userId] = (oldRp[p.userId] ?? 0) + (p.rankPoints ?? 0);
    const bonus = type === "special" ? parseSeasonBonus(s.placementRewardsJson) : [];
    const newPlacements = oldPlacements.map(p => {
      const rp = bonus.find(b => b.place === p.place)?.rankPoints ?? 0;
      newRp[p.userId] = (newRp[p.userId] ?? 0) + rp;
      return { ...p, rankPoints: rp };
    });
    const winners = (cd.pollWinnerIds as string[] | null) ?? [];
    const oldPollRp = (cd.pollBonusRankPoints as number | null) ?? 0;
    const newPollRp = pollWinnerRewardFor(type, true, special).rankPoints;
    for (const id of winners) {
      oldRp[id] = (oldRp[id] ?? 0) + oldPollRp;
      newRp[id] = (newRp[id] ?? 0) + newPollRp;
    }
    if (legacy) {
      addInto(legacyNew, newRp);
      legacySeriesCount++;
    } else {
      const delta = diffMaps(oldRp, newRp);
      if (Object.keys(delta).length > 0) {
        sources.push({ kind: "series", id: s.id, title: `Saisonabschluss ${s.name}`, delta });
        addInto(totals, delta);
      }
    }
    seriesCompletions.push({
      id: s.id,
      seriesCompletionData: JSON.stringify({ ...cd, placementRewards: newPlacements.length ? newPlacements : null, pollBonusRankPoints: newPollRp > 0 ? newPollRp : null }),
      seriesStatConfig: null,
    });
  }
  // Übertragung der Reihentabelle auf die Rangliste abschalten (sonst bucht der Dominion-Bonus weiter Rang-Punkte zurück)
  for (const [id, raw] of transferSeries) {
    let cfg: Record<string, unknown> = {};
    try { cfg = raw ? JSON.parse(raw) : {}; } catch { /* leer */ }
    const json = JSON.stringify({ ...cfg, transferToGlobalRanking: false });
    const existing = seriesCompletions.find(x => x.id === id);
    if (existing) existing.seriesStatConfig = json;
    else seriesCompletions.push({ id, seriesCompletionData: "", seriesStatConfig: json });
  }

  // ── 3. OMA Blocks ──
  const blocksCoins: RecalcPlan["blocksCoins"] = [];
  const seasons = await prisma.blocksSeason.findMany({ where: { finalizedAt: { gte: since } }, orderBy: { season: "asc" } });
  for (const bs of seasons) {
    const label = seasonLabel(bs.season);
    let ranking: { userId: string }[] = [];
    try { ranking = JSON.parse(bs.rankingJson); } catch { /* leer */ }
    const newRp: NumMap = {};
    ranking.slice(0, 10).forEach((r, i) => { newRp[r.userId] = (newRp[r.userId] ?? 0) + blocksMonthPlaceReward(i + 1).rankPoints; });
    // Bisher gebucht: Platz-Rang-Punkte dieses Monats (inkl. einer früheren Neuberechnung)
    const blocksReason = blocksRecalcReason(label);
    const txs = await prisma.pointTransaction.findMany({
      where: {
        OR: [
          { reason: { startsWith: `${RANK_PREFIX} OMA Blocks: Platz ` }, AND: { reason: { endsWith: ` im ${label}` } } },
          { reason: blocksReason },
        ],
      },
      select: { userId: true, amount: true },
    });
    const oldRp: NumMap = {};
    for (const t of txs) oldRp[t.userId] = (oldRp[t.userId] ?? 0) + t.amount;
    const delta = diffMaps(oldRp, newRp);
    if (Object.keys(delta).length > 0) {
      sources.push({ kind: "blocks", id: bs.season, title: `OMA Blocks ${label}`, delta });
      addInto(totals, delta);
    }
    // Teilnahme-Münzen nachzahlen (nur wer sie noch nicht hat)
    const participants = await prisma.blocksBest.findMany({ where: { season: bs.season, score: { gt: 0 } }, select: { userId: true } });
    const paid = new Set((await prisma.pointTransaction.findMany({
      where: { reason: blocksParticipationReason(label) }, select: { userId: true },
    })).map(t => t.userId));
    const missing = participants.map(p => p.userId).filter(id => !paid.has(id));
    if (missing.length > 0) blocksCoins.push({ season: bs.season, userIds: missing });
  }

  // ── 4. Übernahme vor dem Reset: neu berechnete Summe gegen Übernahme + frühere Korrekturen ──
  const legacyTxs = await prisma.pointTransaction.findMany({
    where: { reason: { in: [LEGACY_TRANSFER_REASON, LEGACY_RECALC_REASON] } },
    select: { userId: true, amount: true },
  });
  const legacyOld: NumMap = {};
  for (const t of legacyTxs) legacyOld[t.userId] = (legacyOld[t.userId] ?? 0) + t.amount;
  const legacyDelta = diffMaps(legacyOld, legacyNew);
  if (Object.keys(legacyDelta).length > 0) {
    sources.push({ kind: "legacy", id: "legacy", title: "Übernahme vor Reset 1.0", delta: legacyDelta });
    addInto(totals, legacyDelta);
  }
  const sum = (m: NumMap) => Object.values(m).reduce((a, b) => a + b, 0);

  for (const id of Object.keys(totals)) if (totals[id] === 0) delete totals[id];
  const users = await prisma.user.findMany({
    where: { id: { in: Object.keys(totals) } },
    select: { id: true, username: true, name: true, rankPoints: true },
  });
  return {
    since: since.toISOString(),
    createdAt: new Date().toISOString(),
    totals,
    blocksCoins,
    sources,
    skipped,
    legacy: { eventCount: legacyEventCount, seriesCount: legacySeriesCount, oldTotal: sum(legacyOld), newTotal: sum(legacyNew) },
    users: users
      .map(u => {
        const delta = Math.max(totals[u.id], -u.rankPoints); // nie unter 0
        return { id: u.id, name: u.username ?? u.name ?? "Unbekannt", before: u.rankPoints, after: u.rankPoints + delta, delta };
      })
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)),
    eventLedgers,
    seriesCompletions,
  };
}

export function blocksRecalcReason(label: string): string {
  return `[Korrektur] Neuberechnung neues Belohnungssystem: OMA Blocks ${label} (Rang-Punkte)`;
}
function blocksParticipationReason(label: string): string {
  return `${COIN_PREFIX} OMA Blocks: Teilnahme im ${label}`;
}

/** Führt die Neuberechnung aus (rechnet unmittelbar vorher neu, damit nichts Veraltetes gebucht wird). */
export async function applyRecalcPlan(adminId: string): Promise<RecalcPlan> {
  const plan = await buildRecalcPlan();
  const blocksDeltas = plan.sources.filter(s => s.kind === "blocks");
  const legacyDelta = plan.sources.find(s => s.kind === "legacy")?.delta ?? {};

  await prisma.$transaction(async tx => {
    for (const u of plan.users) {
      if (u.delta === 0) continue;
      // Blocks-Anteil getrennt buchen (eigene Begründung, damit eine zweite Neuberechnung ihn erkennt)
      let blocksPart = 0;
      for (const b of blocksDeltas) {
        const d = b.delta[u.id] ?? 0;
        if (d === 0) continue;
        blocksPart += d;
        await tx.pointTransaction.create({ data: { userId: u.id, amount: d, reason: blocksRecalcReason(seasonLabel(b.id)) } });
      }
      // Übernahme-Anteil getrennt buchen (zählt bei der nächsten Neuberechnung zur Übernahme)
      const legacyPart = legacyDelta[u.id] ?? 0;
      if (legacyPart !== 0) await tx.pointTransaction.create({ data: { userId: u.id, amount: legacyPart, reason: LEGACY_RECALC_REASON } });
      const rest = u.delta - blocksPart - legacyPart;
      if (rest !== 0) await tx.pointTransaction.create({ data: { userId: u.id, amount: rest, reason: RECALC_REASON } });
      await tx.user.update({ where: { id: u.id }, data: { rankPoints: { increment: u.delta } } });
    }
    for (const e of plan.eventLedgers) {
      await tx.event.update({ where: { id: e.id }, data: { completionData: e.completionData } });
    }
    for (const s of plan.seriesCompletions) {
      await tx.eventSeries.update({
        where: { id: s.id },
        data: {
          ...(s.seriesCompletionData && { seriesCompletionData: s.seriesCompletionData }),
          ...(s.seriesStatConfig && { seriesStatConfig: s.seriesStatConfig }),
        },
      });
    }
    for (const b of plan.blocksCoins) {
      const reason = blocksParticipationReason(seasonLabel(b.season));
      for (const userId of b.userIds) {
        await tx.pointTransaction.create({ data: { userId, amount: BLOCKS_MONTH_PARTICIPATION_COINS, reason } });
        await tx.user.update({ where: { id: userId }, data: { points: { increment: BLOCKS_MONTH_PARTICIPATION_COINS } } });
      }
    }
    // Protokoll (vorher/nachher) — ohne die internen Ledger-Kopien
    const log = { appliedAt: new Date().toISOString(), appliedBy: adminId, since: plan.since, users: plan.users, sources: plan.sources, skipped: plan.skipped, blocksCoins: plan.blocksCoins, legacy: plan.legacy };
    const prev = await tx.botConfig.findUnique({ where: { key: LOG_KEY } });
    let runs: unknown[] = [];
    try { runs = prev ? JSON.parse(prev.value) : []; } catch { runs = []; }
    const value = JSON.stringify([...(Array.isArray(runs) ? runs : []), log]);
    await tx.botConfig.upsert({ where: { key: LOG_KEY }, create: { key: LOG_KEY, value }, update: { value } });
  }, { timeout: 120_000, maxWait: 10_000 });

  return plan;
}

/** Bisherige Ausführungen (Protokoll), neueste zuerst. */
export async function getRecalcLog(): Promise<{ appliedAt: string; users: RecalcPlan["users"]; sources: RecalcSourceLine[] }[]> {
  const row = await prisma.botConfig.findUnique({ where: { key: LOG_KEY } });
  if (!row) return [];
  try {
    const runs = JSON.parse(row.value);
    return Array.isArray(runs) ? [...runs].reverse() : [];
  } catch { return []; }
}
