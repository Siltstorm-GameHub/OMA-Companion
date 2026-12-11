import { resolveEventChannelId } from "@/lib/event-discord-channel";
import { revertEventCompletion } from "@/lib/revert-event-completion";
import { NextRequest, NextResponse, after } from "next/server";
import { requireEventManager, hasMinRole } from "@/lib/roles";
import { capParticipationCoins, capPlacements, capSeriesStatConfig, capValue, TEAM_EVENT_REWARD_LIMITS, withTeamLimits } from "@/lib/captain-reward-limits";
import { getCommunityLimits } from "@/lib/community-event-limits";
import { eventHasPlacement } from "@/lib/event-placement";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { sendPushForType } from "@/lib/push";
import { createNotificationForUsers } from "@/lib/notifications";
import { recomputeWanderpocalHolders } from "@/lib/recompute-wanderpocal";
import { resolveEventPredictions } from "@/lib/predictions";
import { createPollsForEvent, parsePollsConfigJson } from "@/lib/event-polls";
import { recomputeSeriesDominionBonus } from "@/lib/dominion-bonus";
import { announceEventResults } from "@/lib/discord-events";
import { isEventHidden } from "@/lib/event-visibility";
import { dispatchEventNotification } from "@/lib/notify-dispatch";
import { notifyPollResults } from "@/lib/event-poll-notify";
import { DISCORD_COLORS } from "@/lib/discord-colors";
import { isPeriodEvent } from "@/lib/event-period";
import { expandTeamRanking } from "@/lib/teams-shared";
import { updateQuestProgress } from "@/lib/quests";
import { checkCommunityGoal } from "@/lib/community-goal-milestones";
import { applyEventStatOverride, computeTurnierpunkte, hasEventPoints, TURNIERPUNKTE_STAT } from "@/lib/series-event-points";
import { bestAvgIds, computeAvgTotals, parseAvgDirection, resolveAvgDirection } from "@/lib/avg-stats";

type PlacementReward = { place: number; coins: number; rankPoints: number };
type RewardsConfig = { participationCoins: number; participationRankPts?: number; placements: PlacementReward[] };

const DEFAULT_REWARDS: RewardsConfig = {
  participationCoins: 10,
  placements: [
    { place: 1, coins: 500, rankPoints: 3 },
    { place: 2, coins: 250, rankPoints: 2 },
    { place: 3, coins: 100, rankPoints: 1 },
  ],
};

function parseRewards(json: string | null | undefined): RewardsConfig {
  if (!json) return DEFAULT_REWARDS;
  try { return { ...DEFAULT_REWARDS, ...JSON.parse(json) }; } catch { return DEFAULT_REWARDS; }
}

type SeriesStatConfig = {
  participationPoints: number;
  spectatorParticipationPoints?: number;
  participationCoins?: number;
  spectatorParticipationCoins?: number;
  transferToGlobalRanking?: boolean;
  stats: { field: string; pointsPer: number }[];
  mvpStatField?: string;
  defaultWinnerStatField?: string;
  defaultWinnerTargetField?: string;
  aggregatedStatFields?: string[];
  winnerStatKeys?: string[];        // new: array of series stat fields to +1 on event win
  winnerSeriesStatKey?: string;     // old: single field (backward compat)
  matchWinStatKeys?: string[];      // array of series stat fields fed by the per-round "Match Win" flag
  eventPlacementCoins?: { place: number; coins: number }[]; // Bonus-Münzen für Platz 1-3 je Einzel-Event der Reihe
  eventPlacementPoints?: { place: number; points: number }[]; // Tabellenpunkte je Endplatzierung im Einzel-Event
  dominionBonus?: {
    enabled: boolean;
    triggerStats: string[];   // new: array (any match keeps streak)
    triggerStat?: string;     // old: single (backward compat)
    threshold: number;
    coins: number;
    seriesPoints: number;
  };
};

type StandingsRaw = Record<string, Record<string, number>>;
type SeriesStandings = {
  lastUpdated: string;
  processedEventIds: string[];
  raw: StandingsRaw;
};

/**
 * POST /api/admin/events/[id]/complete
 *
 * Schließt ein Event ab:
 * - Setzt status → "umfrage", solange eine Umfrage (EventPoll mit offenem Zeitfenster, oder eine
 *   konfigurierte Legacy-/Multi-Umfrage ohne Sieger) noch offen ist, sonst → "finished"
 * - Speichert completionData am Event
 * - Vergabe von Teilnahme-Münzen (nur beim ersten Abschluss) — bei Events innerhalb einer Reihe
 *   landen die daraus resultierenden Tabellenpunkte sofort in der Reihentabelle, auch wenn
 *   die Umfrage noch läuft. Platzierungs-Münzen/-Rang-Punkte ("Belohnungen (Endplatzierung der
 *   Eventreihe)") werden bei Events innerhalb einer Reihe NICHT hier vergeben, sondern erst bei
 *   Abschluss der gesamten Eventreihe anhand von deren Endplatzierung (siehe
 *   /api/admin/series/[id]/complete) — nur eigenständige Events ohne Reihe erhalten sie direkt hier.
 *   Events innerhalb einer Reihe erhalten hier stattdessen ggf. die seriesweit fix konfigurierten
 *   zusätzlichen Platzierungs-Münzen je Einzel-Event (statCfg.eventPlacementCoins, siehe
 *   "Reihentabellen-Konfiguration" der Reihe) — nur Münzen, keine Rang-Punkte, unabhängig von der
 *   Endplatzierung der gesamten Reihe.
 * - Poll-Gewinner-Belohnung (auch beim Re-Edit, mit Rückbuchung); EventPoll-Umfragen werden erst
 *   ausgewertet, sobald ihr Abstimmungsfenster (endAt) vorbei ist — die zusätzlichen Tabellenpunkte des
 *   Umfrage-Gewinners kommen erst dann (mit Abschluss der Umfrage) in die Reihentabelle
 * - Aktualisiert seriesStandingsJson (falls Event in einer Reihe ist)
 * - Speichert finalRankingJson + finalRankingNote
 */
/**
 * Nach dieser Zeit gilt eine Abschluss-Sperre als verwaist (Prozess abgestürzt, bevor er
 * freigeben konnte) und darf übernommen werden. Großzügig bemessen: der Abschluss selbst
 * dauert Sekunden, ein hängengebliebener Lock blockiert das Event solange komplett.
 */
const COMPLETION_LOCK_TIMEOUT_MS = 5 * 60 * 1000;

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const { id: eventId } = await ctx.params;
  // Systemaufrufe (Cron/Widget mit CRON_SECRET) haben keine Session — sonst würde die Berechtigungs-
  // prüfung sie vorab nach /login umleiten, bevor completeEvent() sie als System erkennt.
  if (!isSystemCall(req)) await requireEventManager(eventId);

  // Abschluss gegen Parallelaufrufe sperren. Ohne das lesen zwei gleichzeitig speichernde
  // Moderatoren beide denselben Ausgangsstand (isReEdit === false) und zahlen beide die
  // vollen Belohnungen aus. Der bedingte updateMany ist die atomare Übernahme: nur genau
  // ein Aufruf bekommt count === 1.
  const staleBefore = new Date(Date.now() - COMPLETION_LOCK_TIMEOUT_MS);
  const claimed = await prisma.event.updateMany({
    where: {
      id: eventId,
      OR: [{ completionLockAt: null }, { completionLockAt: { lt: staleBefore } }],
    },
    data: { completionLockAt: new Date() },
  });

  if (claimed.count === 0) {
    const exists = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true } });
    if (!exists) return NextResponse.json({ error: "Event nicht gefunden" }, { status: 404 });
    return NextResponse.json(
      { error: "Dieses Event wird gerade abgeschlossen. Bitte einen Moment warten und erneut speichern." },
      { status: 409 },
    );
  }

  try {
    return await completeEvent(req, eventId);
  } finally {
    await prisma.event.updateMany({ where: { id: eventId }, data: { completionLockAt: null } });
  }
}

/**
 * DELETE — Abschluss aufheben: alle Belohnungen dieses Abschlusses zurückbuchen (Teilnahme, Platzierung,
 * Zuschauer, Umfragen, Reihentabelle), completionData löschen und das Event wieder auf "läuft" bzw.
 * "Anmeldung offen" setzen. Danach kann es neu abgeschlossen werden. Gleiche Sperre wie der Abschluss.
 */
export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await ctx.params;
  await requireEventManager(eventId);
  const staleBefore = new Date(Date.now() - COMPLETION_LOCK_TIMEOUT_MS);
  const claimed = await prisma.event.updateMany({
    where: { id: eventId, OR: [{ completionLockAt: null }, { completionLockAt: { lt: staleBefore } }] },
    data: { completionLockAt: new Date() },
  });
  if (claimed.count === 0) {
    return NextResponse.json({ error: "Dieses Event wird gerade abgeschlossen. Bitte einen Moment warten." }, { status: 409 });
  }
  try {
    const ev = await prisma.event.findUnique({ where: { id: eventId }, select: { completionData: true, startAt: true } });
    if (!ev) return NextResponse.json({ error: "Event nicht gefunden" }, { status: 404 });
    if (!ev.completionData) return NextResponse.json({ error: "Dieses Event ist nicht abgeschlossen." }, { status: 409 });
    await revertEventCompletion(eventId, { includeBaseRewards: true, reasonLabel: "Abschluss aufgehoben" });
    await prisma.event.update({
      where: { id: eventId },
      data: { status: ev.startAt <= new Date() ? "active" : "open" },
    });
    return NextResponse.json({ ok: true });
  } finally {
    await prisma.event.updateMany({ where: { id: eventId }, data: { completionLockAt: null } });
  }
}

/** Erlaubt dem Cron-Job (/api/cron/close-event-polls), diese Route ohne Admin-Session
 *  aufzurufen, um eine abgelaufene Umfragephase automatisch abzuschließen — sonst identisch
 *  zum normalen Admin-Abschluss (gleiche Sperre, gleiche Auszahlungslogik). */
function isSystemCall(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  return !!secret && req.headers.get("authorization") === `Bearer ${secret}`;
}

async function completeEvent(req: NextRequest, eventId: string) {
  const currentUser = isSystemCall(req)
    ? { role: "admin" as const }
    : await requireEventManager(eventId);

  // Kleine Helfer für die Diff-basierte Vergabe unten: statt Münzen/Rang-Punkte nur einmalig beim
  // ersten Abschluss zu vergeben, wird bei jedem Speichern ein Delta gegen die zuletzt vergebenen
  // Beträge (aus completionData) gebucht — Voraussetzung dafür, einen User nachträglich (auch nach
  // dem ersten Abschluss) auszuschließen (Disqualifikation) und bereits vergebene Beträge dadurch
  // sauber zurückzunehmen.
  // Alle Punkte-Buchungen dieses Abschlusses werden hier gesammelt und erst ganz am Ende
  // gemeinsam mit completionData (dem Ledger, gegen den die Deltas gerechnet werden) in EINER
  // Transaktion geschrieben. Würden sie unterwegs einzeln committet, wären nach einem Abbruch
  // mittendrin Punkte gebucht, die im Ledger fehlen — der nächste Abschluss würde sie erneut
  // auszahlen, weil er sein Delta gegen den alten Ledger-Stand bildet.
  const pointOps: Prisma.PrismaPromise<unknown>[] = [];

  function applyCoinDelta(userId: string, delta: number, reason: string) {
    if (delta === 0) return;
    pointOps.push(
      prisma.user.update({ where: { id: userId }, data: { points: { increment: delta } } }),
      prisma.pointTransaction.create({ data: { userId, amount: delta, reason } }),
    );
  }
  function applyRankDelta(userId: string, delta: number, reason: string) {
    if (delta === 0) return;
    pointOps.push(
      prisma.user.update({ where: { id: userId }, data: { rankPoints: { increment: delta } } }),
      prisma.pointTransaction.create({ data: { userId, amount: delta, reason } }),
    );
  }

  type PollResult = {
    label: string;
    winnerIds: string[];
    coins: number;
    rankPoints: number;
    type: "player" | "spectator";
  };

  const body = await req.json() as {
    mvpUserId?: string;
    winnerStatField?: string;
    /** Nur bei Format "avg_stats": höchster oder niedrigster kombinierter Ø pro Runde gewinnt */
    avgWinnerDirection?: "high" | "low";
    seriesWinnerTargetField?: string;
    // Legacy single-poll fields (kept for backward compat)
    pollWinnerIds?: string[];
    pollLabel?: string;
    pollBonusCoins?: number;
    pollBonusRankPoints?: number;
    pollExcludedUserIds?: string[];
    // Multi-poll results
    pollResults?: PollResult[];
    finalRanking?: string[];
    finalRankingGroups?: string[][];
    /** Ob die Finale Platzierung im Abschluss-Dialog von Hand von der Auto-Sortierung abweicht — nur
     *  gespeichert, damit der Dialog beim erneuten Öffnen weiß, ob er neu auto-sortieren darf. */
    rankingManual?: boolean;
    finalRankingNote?: string;
    participationCoins?: number;
    placements?: PlacementReward[];
    // Spectator rewards
    spectatorAttendedIds?: string[];
    /** Moderator/Admin: noch offene EventPolls sofort schließen (endAt -> jetzt) und mit abschließen */
    closeOpenPolls?: boolean;
    /** Nachträglich/beim Abschluss ausgeschlossene User (z.B. Disqualifikation): bleiben in den Stats
     *  und Tabellen sichtbar, erhalten aber keine Münzen, Tabellenpunkte oder Rang-Punkte aus diesem Event. */
    excludedUserIds?: string[];
    /** Angemeldete Spieler, die nicht da waren: keine Teilnahme-Belohnung, keine Platzierung, keine
     *  Tabellenpunkte — wie die automatisch erkannten No-Shows bei Runden-Formaten. Anders als
     *  excludedUserIds kein "Disqualifiziert" in der Anzeige. */
    absentPlayerIds?: string[];
    /** Erzwingt, dass die Umfragephase nach diesem Speichern (Status "umfrage") aktiv bleibt — auch wenn
     *  alle zugrunde liegenden Umfragen ihr Abstimmungsfenster technisch schon überschritten haben.
     *  Umfragen werden in diesem Durchlauf bewusst NICHT ausgewertet/ausgezahlt, damit sich an ihrem
     *  Zustand nichts ändert; es werden nur Finale Platzierung/Begründung/Ausschluss gespeichert. */
    keepPollOpen?: boolean;
  };

  // Teilnahme- und Platzierungs-Beträge kommen AUSSCHLIESSLICH aus der gespeicherten Konfiguration —
  // nie aus dem Request. Früher schickte die Abschluss-Seite sie mit: ein veralteter Tab zahlte so alte
  // Werte aus, und Mitglieder konnten per API bis zur Obergrenze auszahlen, auch wenn ihr Event weniger
  // vorsah. Für Nicht-Moderatoren (Ersteller, Squad-Captains) wird die gespeicherte Konfiguration auf die
  // Obergrenzen gekappt (falls die Grenzen seit dem Anlegen gesenkt wurden), siehe
  // lib/community-event-limits.ts.
  body.participationCoins = undefined;
  body.placements = undefined;
  // Team-Events (direkt oder über die Reihe an ein Team gebunden) werden für alle — auch Mods — auf die
  // Team-Grenzen gekappt: keine Rang-Punkte, keine Siegerbelohnungen, höchstens 10 Münzen fürs Mitmachen.
  let participationRankPtsCap = (n: number) => n;
  const capEv = await prisma.event.findUnique({
    where: { id: eventId },
    select: { seriesId: true, squadId: true, placementRewardsJson: true, series: { select: { placementRewardsJson: true, squadId: true } } },
  });
  const isTeamEvent = !!(capEv?.squadId ?? capEv?.series?.squadId);
  const isMod = hasMinRole(currentUser.role, "moderator");
  if (!isMod || isTeamEvent) {
    const limits = isMod ? null : await getCommunityLimits();
    const ev = capEv;
    const L = withTeamLimits(limits ? (ev?.seriesId ? limits.seriesEvent : limits.standalone) : null, isTeamEvent)!;
    // Ohne Überschreibung gilt die gespeicherte Konfiguration — auch die wird gekappt (falls die
    // Grenzen seit dem Anlegen gesenkt wurden oder die Reihe mehr für ihre Endwertung vorsieht)
    const stored = parseRewards(ev?.placementRewardsJson ?? ev?.series?.placementRewardsJson);
    body.participationCoins = capParticipationCoins(stored.participationCoins, L);
    body.placements = capPlacements(stored.placements, L);
    participationRankPtsCap = n => capValue(n, L.participationRankPts);
    if (body.pollBonusCoins !== undefined) body.pollBonusCoins = capValue(body.pollBonusCoins, L.pollBonusCoins);
    if (body.pollBonusRankPoints !== undefined) body.pollBonusRankPoints = capValue(body.pollBonusRankPoints, L.pollBonusRankPoints);
    if (Array.isArray(body.pollResults)) {
      body.pollResults = body.pollResults.map(r => ({
        ...r,
        coins: capValue(r.coins, L.pollWinnerCoins),
        rankPoints: capValue(r.rankPoints, L.pollWinnerRankPoints),
      }));
    }
  }

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: {
      registrations: { select: { userId: true, role: true, checkedInAt: true } },
      participants: { select: { userId: true } },
      series: true,
      polls: {
        where: { rewardsPaid: false },
        include: { votes: { select: { voterId: true, targetId: true } } },
      },
      matches: {
        include: {
          entries: { select: { userId: true, statsJson: true } },
        },
      },
    },
  });

  // Parse per-event series config (winnerMode etc.)
  const seriesEventCfg = (() => {
    try {
      return (event as { seriesEventConfigJson?: string | null } | null)?.seriesEventConfigJson
        ? JSON.parse((event as { seriesEventConfigJson: string }).seriesEventConfigJson)
        : null;
    } catch { return null; }
  })() as { winnerMode?: string; winnerStatField?: string } | null;

  if (!event) return NextResponse.json({ error: "Event nicht gefunden" }, { status: 404 });

  // Community-Events haben keine Platzierung (lib/event-placement.ts): Rangliste, Sieger und
  // Platzierungs-Belohnungen aus dem Request werden verworfen — es gibt nur Teilnahme-Belohnungen.
  // Leere Liste statt undefined, damit eine früher gespeicherte Rangliste beim Re-Edit gelöscht und
  // bereits gebuchte Platzierungs-Belohnungen über den Ledger-Diff zurückgebucht werden.
  const hasPlacement = eventHasPlacement(event);
  if (!hasPlacement) {
    body.finalRanking = [];
    body.finalRankingGroups = [];
    body.placements = [];
    body.winnerStatField = undefined;
    body.avgWinnerDirection = undefined;
    body.rankingManual = undefined;
  }

  // Team-Modus (lib/team-entries.ts): Die Rangliste kommt mit Team-Meldungen. Für Belohnungen und Sieger
  // wird jede Team-Meldung zur Gruppe ihrer Lineup-Spieler (alle teilen sich den Platz). Gespeichert wird
  // die Team-Rangliste, damit Turnierseite und Abschluss-Dialog die Teams zeigen.
  const teamLineups = new Map<string, string[]>();
  let teamRankingStore: { finalRanking?: string[]; finalRankingGroups?: string[][] } | null = null;
  if (event.teamMode) {
    const entries = await prisma.eventTeamEntry.findMany({ where: { eventId }, select: { id: true, registrations: { select: { userId: true } } } });
    for (const e of entries) teamLineups.set(e.id, e.registrations.map(r => r.userId));
    teamRankingStore = { finalRanking: body.finalRanking, finalRankingGroups: body.finalRankingGroups };
    const expanded = expandTeamRanking(body.finalRanking, body.finalRankingGroups, teamLineups);
    if (expanded) { body.finalRankingGroups = expanded; body.finalRanking = undefined; }
    // Ausschluss / "nicht da" für ein Team gilt für sein ganzes Lineup
    const expandIds = (ids?: string[]) => ids?.flatMap(id => teamLineups.get(id) ?? [id]);
    body.excludedUserIds = expandIds(body.excludedUserIds);
    body.absentPlayerIds = expandIds(body.absentPlayerIds);
  }

  // Reihentabellen-Konfiguration der Reihe (Tabellenpunkte + Teilnahme-Münzen, seriesweit fix) — die
  // Event-eigene statConfigJson (Reiter "Turnier" bei coop_stats) fließt hier BEWUSST NICHT ein: sie
  // bestimmt nur die Eventpunkte (Sieger-Ermittlung dieses Events), nicht die echten Tabellenpunkte der
  // Reihe. Sonst würden rotierende Spiele mit ihren eigenen Punktewerten die seriesweite Reihentabelle
  // verzerren, siehe computeTurnierpunkte.
  const statCfg: SeriesStatConfig = (() => {
    try {
      const cfg = event.series?.seriesStatConfig ? JSON.parse(event.series.seriesStatConfig) : {};
      // Team-Reihe: Münz-Anteile auf die Team-Grenzen, nichts in die globale Rangliste übertragen
      return isTeamEvent ? { ...(capSeriesStatConfig(cfg, TEAM_EVENT_REWARD_LIMITS) as SeriesStatConfig), transferToGlobalRanking: false } : cfg;
    }
    catch { return {} as SeriesStatConfig; }
  })();

  const isReEdit = !!event.completionData;
  const oldCompletion: Record<string, unknown> = isReEdit
    ? (() => { try { return JSON.parse(event.completionData as string); } catch { return {}; } })()
    : {};

  // Ob überhaupt eine Legacy-Einzel-Umfrage konfiguriert ist. Nötig, um zu wissen, ob ein fehlender
  // Poll-Sieger "noch offen" oder schlicht "nicht vorhanden" bedeutet.
  const legacyPollConfigured = (() => {
    // Gibt es eine normale Umfrage-Einstellung (z.B. nach dem Umwandeln), zählt die alte Einzel-Umfrage nicht mehr
    if (parsePollsConfigJson(event.pollsConfigJson).length > 0 || parsePollsConfigJson(event.series?.pollsConfigJson).length > 0) return false;
    const raw = event.pollConfigJson ?? event.series?.pollConfigJson;
    if (!raw) return false;
    try { return !!(JSON.parse(raw) as { enabled?: boolean } | null)?.enabled; } catch { return false; }
  })();

  // Falls für dieses Event noch nie eine (nutzbare) Umfrage angelegt wurde, beim ersten Abschluss der
  // Spielphase jetzt aus der (Event- oder Reihen-)Konfiguration anlegen. Startzeitpunkt ist bewusst
  // "jetzt" (Abschluss der Spielphase) statt des ursprünglichen Event-Starts, damit die konfigurierte
  // Umfragedauer ab dem tatsächlichen Start der Umfragephase läuft.
  //
  // Zwei Fälle, in denen das nötig ist:
  // 1) Es existiert noch gar keine EventPoll (z.B. weil die Multi-Umfragen erst nachträglich in den
  //    Reihen-Einstellungen konfiguriert wurden, nachdem dieses Event schon existierte —
  //    createPollsForEvent läuft normalerweise nur bei Event-Erstellung).
  // 2) Es existieren bereits verwaiste, nie genutzte EventPolls (0 Stimmen) deren Abstimmungsfenster
  //    schon vorbei ist — das passiert, wenn beim Speichern der Reihen-Umfragen "auf alle kommenden
  //    Events übertragen" aktiv war: dort werden EventPolls sofort relativ zum *ursprünglich geplanten*
  //    Event-Start angelegt (siehe event-series/route.ts). Läuft die Spielphase länger als geplant, ist
  //    dieses Fenster beim tatsächlichen Abschluss schon abgelaufen, ohne dass je jemand abstimmen
  //    konnte. Diese toten Umfragen werden verworfen und mit korrektem Zeitfenster neu angelegt.
  if (!isReEdit) {
    const now0 = new Date();
    const existingPolls = event.polls;
    // Noch niemand hat abgestimmt (z.B. früher vorab angelegte Umfragen): nach der aktuellen
    // Einstellung neu anlegen — Dauer ab jetzt, geänderte Fragen/Belohnungen gelten
    const staleUnusedPolls = existingPolls.length > 0 && existingPolls.every(p => p.votes.length === 0);

    if (existingPolls.length === 0 || staleUnusedPolls) {
      // Bewusst nicht nur `??` (das greift nicht, falls event.pollsConfigJson ein leeres "[]" statt
      // null ist): Event-eigene Konfiguration hat Vorrang, aber sobald sie leer ist, zählt die der Reihe.
      let pollsCfg = parsePollsConfigJson(event.pollsConfigJson);
      if (pollsCfg.length === 0) pollsCfg = parsePollsConfigJson(event.series?.pollsConfigJson);
      if (pollsCfg.length > 0) {
        if (staleUnusedPolls) {
          await prisma.eventPoll.deleteMany({ where: { id: { in: existingPolls.map(p => p.id) } } });
        }
        await createPollsForEvent(eventId, now0, pollsCfg);
        event.polls = await prisma.eventPoll.findMany({
          where: { eventId, rewardsPaid: false },
          include: { votes: { select: { voterId: true, targetId: true } } },
        });
      }
    }
  }

  // Hat dieses Event überhaupt eine Umfrage (Legacy-Einzel- oder DB-Umfrage)? Falls ja, UND falls
  // dies der erste Abschluss der Spielphase aus "aktiv" heraus ist (auch nach manuellem Zurücksetzen
  // eines beendeten Events auf "aktiv"), soll das Event nie in einem Schritt direkt "finished" werden
  // — selbst wenn zufällig schon Umfrage-Ergebnisse in derselben Anfrage mitgeschickt wurden. Die
  // Umfragephase muss immer eigenständig bestätigt (oder angepasst) werden, siehe Nutzer-Vorgabe.
  const eventHasAnyPollConfigured = legacyPollConfigured || event.polls.length > 0;
  const forcePollPhase = event.status === "active" && eventHasAnyPollConfigured;

  // Per-User-Stats aus Match-Einträgen
  const userStats: Record<string, Record<string, number>> = {};
  for (const match of event.matches) {
    for (const entry of match.entries) {
      if (!entry.userId || !entry.statsJson) continue;
      let parsed: Record<string, number> = {};
      try { parsed = JSON.parse(entry.statsJson); } catch { continue; }
      if (!userStats[entry.userId]) userStats[entry.userId] = {};
      for (const [field, val] of Object.entries(parsed)) {
        // Nur Zahlen — interne Marker wie "_team" ("A"/"B") würden sonst als NaN landen
        const n = Number(val);
        if (Number.isFinite(n)) userStats[entry.userId][field] = (userStats[entry.userId][field] ?? 0) + n;
      }
    }
  }

  // Event-Gewinner — determined by seriesEventCfg.winnerMode, or fallback to body fields
  let eventWinnerId: string | undefined;       // compat: erster Gewinner
  let eventWinnerIds: string[] = [];

  const effectiveWinnerMode = seriesEventCfg?.winnerMode ?? ((body.winnerStatField || body.avgWinnerDirection) ? "stat" : "manual");

  if (effectiveWinnerMode === "bracket") {
    // winner = first entry of finalRankingJson
    const finalRanking: string[] = (() => {
      try { return (event as { finalRankingJson?: string | null } | null)?.finalRankingJson ? JSON.parse((event as { finalRankingJson: string }).finalRankingJson) : []; }
      catch { return []; }
    })();
    if (finalRanking.length > 0) {
      // Team-Modus: Sieger sind alle Spieler im Lineup des Sieger-Teams
      eventWinnerIds = teamLineups.get(finalRanking[0]) ?? [finalRanking[0]];
      eventWinnerId = eventWinnerIds[0];
    }
  } else if (effectiveWinnerMode === "stat" && event.format === "avg_stats") {
    // Durchschnittswerte: kombinierter Ø pro Runde über alle Stat-Felder entscheidet (nicht die Summe)
    // — gleiche Regeln wie Turnierseite/Vorschau, siehe avg-stats.ts
    const fields: string[] = event.statFields ? JSON.parse(event.statFields) : [];
    const direction = parseAvgDirection(body.avgWinnerDirection) ?? resolveAvgDirection(null, event.statConfigJson);
    eventWinnerIds = bestAvgIds(
      [...computeAvgTotals(event.matches, fields)].map(([uid, t]) => [uid, t.combined] as [string, number | null]),
      direction,
    );
    eventWinnerId = eventWinnerIds[0];
  } else if (effectiveWinnerMode === "stat") {
    // "Eventpunkte" als Sieger-Stat, obwohl alle Stats 0 Punkte geben (alle wären gleichauf) → der
    // beim Abschluss gewählte echte Stat entscheidet (siehe complete/page.tsx, hasEventPoints)
    const configured = seriesEventCfg?.winnerStatField;
    const statField = configured === TURNIERPUNKTE_STAT
      && !hasEventPoints(applyEventStatOverride(statCfg, event.statConfigJson))
      && body.winnerStatField
      ? body.winnerStatField
      : (configured ?? body.winnerStatField);
    if (statField) {
      // "Eventpunkte" ist als Gewinner-Stat wählbar (siehe complete/page.tsx) und steht nicht in den
      // Rohwerten — hier genauso berechnen, sonst hätten alle 0 und ohne mitgeschickte Rangliste wären
      // alle Teilnehmer "Sieger".
      const turnierpunkte = statField === TURNIERPUNKTE_STAT
        ? (() => {
            const cfg = applyEventStatOverride(statCfg, event.statConfigJson);
            return computeTurnierpunkte(event.matches, { ...cfg, stats: cfg.stats ?? [] }, event.format ?? undefined);
          })()
        : null;
      let maxVal = -Infinity;
      for (const [uid, stats] of Object.entries(userStats)) {
        const val = turnierpunkte ? (turnierpunkte[uid] ?? 0) : (stats[statField] ?? 0);
        if (val > maxVal) { maxVal = val; eventWinnerId = uid; eventWinnerIds = [uid]; }
        else if (val === maxVal && maxVal > -Infinity) { eventWinnerIds.push(uid); }
      }
    }
  } else {
    // manual: use body.finalRanking[0] or body.mvpUserId as winner
    // Nur angemeldete Spieler — sonst ließe sich per API jemand Nicht-Angemeldetes als Sieger eintragen
    const isPlayer = (id: string | undefined) => !!id && event.registrations.some(r => r.userId === id && r.role !== "spectator");
    const manualWinner = [body.finalRanking?.[0], body.mvpUserId].find(isPlayer);
    if (manualWinner) {
      eventWinnerId = manualWinner;
      eventWinnerIds = [manualWinner];
    }
  }

  const registeredSet = new Set(event.registrations.map(r => r.userId));
  const playerIds = event.registrations.filter(r => r.role === "player").map(r => r.userId);
  const spectatorIds = event.registrations.filter(r => r.role === "spectator").map(r => r.userId);

  // Ausgeschlossene User (z.B. Disqualifikation): bleiben in Stats/Tabellen sichtbar, erhalten aber
  // keinerlei Münzen/Tabellenpunkte/Rang-Punkte aus diesem Event und können nicht Event-Gewinner sein.
  // Die Begründung dafür trägt der Admin im bereits vorhandenen Feld "Finale-Platzierung-Notiz" ein.
  const excludedSet = new Set((body.excludedUserIds ?? []).filter(id => registeredSet.has(id)));

  // Punktewertung/Skill-Index (coop_stats) und Durchschnittswerte (avg_stats): Wer angemeldet war, aber
  // bei keiner Runde mitgespielt hat, bekommt weder Teilnahme-Münzen noch Teilnahme-Tabellenpunkte
  // (inkl. Übertrag auf die Rangliste). Bleibt in der Tabelle sichtbar.
  // "Mitgespielt" heißt: in einer Runde eingetragen. Nur bei Zeitraum-Events (> 24 h) zählt ein leerer
  // Rundeneintrag NICHT — dort werden alle Angemeldeten automatisch in die Runden übernommen
  // (period-rounds.ts / late-join.ts), es braucht also mindestens einen eingetragenen Wert.
  // Sicherung: Gibt es noch gar keinen Mitspieler in Runden (z.B. Ergebnis ohne Runden eingetragen),
  // gilt die Regel nicht — sonst ginge jede Teilnahme leer aus.
  const needsValue = isPeriodEvent(event);
  const playedSet = new Set<string>();
  for (const match of event.matches) {
    for (const entry of match.entries) {
      if (!entry.userId) continue;
      if (!needsValue) { playedSet.add(entry.userId); continue; }
      if (!entry.statsJson) continue;
      let parsed: Record<string, unknown> = {};
      try { parsed = JSON.parse(entry.statsJson) ?? {}; } catch { continue; }
      const hasValue = Object.entries(parsed).some(([k, v]) =>
        !k.startsWith("_") && v !== null && v !== "" && Number.isFinite(Number(v)));
      if (hasValue) playedSet.add(entry.userId);
    }
  }
  const roundBasedFormat = event.format === "coop_stats" || event.format === "avg_stats";
  // Von Hand als "nicht da" markierte Spieler (Abschluss-Seite) zählen genauso als No-Show
  const absentSet = new Set((body.absentPlayerIds ?? []).filter(id => playerIds.includes(id)));
  // Check-in: Wer bei aktivem Check-in nicht eingecheckt war und deshalb nicht ausgelost wurde (nicht im
  // Turnier), war nicht da — keine Teilnahme-Belohnung, keine Tabellenpunkte. Früher erkannte der Abschluss
  // Nicht-Erschienene nur bei Runden-Formaten, bei K.O./Liga gab es für sie trotzdem Münzen.
  const inTournament = new Set(event.participants.map(p => p.userId));
  const notCheckedIn = event.checkInEnabled && event.matches.length > 0
    ? event.registrations.filter(r => r.role !== "spectator" && !r.checkedInAt && !inTournament.has(r.userId)).map(r => r.userId)
    : [];
  const noShowSet = new Set([
    ...(roundBasedFormat && playedSet.size > 0 ? playerIds.filter(id => !playedSet.has(id)) : []),
    ...absentSet,
    ...notCheckedIn,
  ]);

  // Die Finale Platzierung ist im Normalfall stat-auto-sortiert (siehe Client-autoSort), kann aber vom
  // Admin manuell überschrieben werden (z.B. nachträgliche Disqualifikation eines Spielers, der laut
  // reiner Stat-Auswertung gewonnen hätte). In den Stat-Modi ("stat"/"avg_stats") überschreibt eine
  // übermittelte Rangliste daher den rein stat-basierten Gewinner — Platz 1 (bzw. bei Gleichstand alle
  // Platz-1-Spieler) gilt als tatsächlicher Event-Gewinner für Serien-Punkte, Vorhersagen und Discord-Post.
  if (effectiveWinnerMode === "stat") {
    if (body.finalRankingGroups?.length) {
      const topGroup = body.finalRankingGroups[0].filter(id => registeredSet.has(id));
      if (topGroup.length > 0) { eventWinnerIds = topGroup; eventWinnerId = topGroup[0]; }
    } else if (body.finalRanking?.length) {
      const top = body.finalRanking.filter(id => registeredSet.has(id))[0];
      if (top) { eventWinnerId = top; eventWinnerIds = [top]; }
    }
  }

  // Ausgeschlossene User können nie Event-Gewinner sein (unabhängig vom Winner-Modus) — keine
  // automatische Beförderung des nächsten Platzes, der Admin kann die Platzierung bei Bedarf zusätzlich
  // manuell anpassen.
  eventWinnerIds = hasPlacement ? eventWinnerIds.filter(id => !excludedSet.has(id)) : [];
  eventWinnerId = eventWinnerIds[0];

  // ── Coin/RankPoint-Vergabe ───────────────────────────────────────────────────
  // Läuft bei jedem Speichern (nicht mehr nur beim ersten Abschluss): über einen Diff gegen die beim
  // letzten Speichern vergebenen Beträge (completionData.rewardLedger) werden Änderungen sauber
  // nachgebucht bzw. zurückgebucht — u.a. Voraussetzung dafür, einen User nachträglich auszuschließen
  // (Disqualifikation) und bereits vergebene Belohnungen dadurch zurückzunehmen.
  const oldRewardLedger = (oldCompletion.rewardLedger ?? {}) as {
    participationCoins?: Record<string, number>;
    participationRankPoints?: Record<string, number>;
    spectatorRewards?: Record<string, { coins: number; rankPoints: number }>;
    placementRewards?: Record<string, { coins: number; rankPoints: number }>;
  };

  const rewards: RewardsConfig = {
    participationCoins: body.participationCoins ?? parseRewards(event.placementRewardsJson ?? event.series?.placementRewardsJson).participationCoins,
    participationRankPts: participationRankPtsCap(parseRewards(event.placementRewardsJson ?? event.series?.placementRewardsJson).participationRankPts ?? 0),
    placements: body.placements ?? parseRewards(event.placementRewardsJson ?? event.series?.placementRewardsJson).placements,
  };

  // Teilnahme-Münzen für alle (nicht ausgeschlossenen) Spieler — bei Events innerhalb einer Reihe kommt
  // der Betrag seriesweit fix aus der Reihentabellen-Konfiguration, sonst aus den Event-Belohnungen
  const effectiveParticipationCoins = event.seriesId ? (statCfg.participationCoins ?? 0) : rewards.participationCoins;
  const newParticipationCoins: Record<string, number> = {};
  if (effectiveParticipationCoins > 0) {
    for (const userId of playerIds) {
      if (excludedSet.has(userId) || noShowSet.has(userId)) continue;
      newParticipationCoins[userId] = effectiveParticipationCoins;
    }
  }
  {
    const oldMap = oldRewardLedger.participationCoins ?? {};
    for (const userId of new Set([...Object.keys(oldMap), ...Object.keys(newParticipationCoins)])) {
      await applyCoinDelta(userId, (newParticipationCoins[userId] ?? 0) - (oldMap[userId] ?? 0), `[Münzen] Teilnahme: ${event.title}`);
    }
  }

  // Teilnahme-Rang-Punkte (Event-Belohnung "Rang-Punkte → Rangliste") — nur eigenständige Events;
  // in einer Eventreihe laufen Teilnahme-Punkte über die Reihentabelle (statCfg.participationPoints).
  // Gleiche Regeln wie die Teilnahme-Münzen (keine Ausgeschlossenen, keine No-Shows).
  const newParticipationRankPoints: Record<string, number> = {};
  const participationRankPts = event.seriesId ? 0 : Math.max(0, Number(rewards.participationRankPts) || 0);
  if (participationRankPts > 0) {
    for (const userId of playerIds) {
      if (excludedSet.has(userId) || noShowSet.has(userId)) continue;
      newParticipationRankPoints[userId] = participationRankPts;
    }
  }
  {
    const oldMap = oldRewardLedger.participationRankPoints ?? {};
    for (const userId of new Set([...Object.keys(oldMap), ...Object.keys(newParticipationRankPoints)])) {
      await applyRankDelta(userId, (newParticipationRankPoints[userId] ?? 0) - (oldMap[userId] ?? 0), `[Rang-Punkte] Teilnahme: ${event.title}`);
    }
  }

  // Zuschauer-Basis-Belohnung für anwesende (nicht ausgeschlossene) Zuschauer
  const newSpectatorRewards: Record<string, { coins: number; rankPoints: number }> = {};
  if (event.spectatorMode) {
    const spectatorRankPoints = (() => {
      if (!event.spectatorRewardJson) return 0;
      try { return (JSON.parse(event.spectatorRewardJson) as { rankPoints: number }).rankPoints ?? 0; }
      catch { return 0; }
    })();
    // Zuschauer-Münzen: bei Events innerhalb einer Reihe seriesweit fix aus der
    // Reihentabellen-Konfiguration, sonst aus der Event-eigenen Zuschauer-Belohnung
    const spectatorCoins = event.seriesId
      ? (statCfg.spectatorParticipationCoins ?? 0)
      : (() => {
          if (!event.spectatorRewardJson) return 0;
          try { return (JSON.parse(event.spectatorRewardJson) as { coins: number }).coins ?? 0; }
          catch { return 0; }
        })();
    const attendedSpectators = (body.spectatorAttendedIds ?? []).filter(id => spectatorIds.includes(id) && !excludedSet.has(id));
    // Team-Event: Zuschauer wie Spieler höchstens Teilnahme-Münzen, keine Rang-Punkte
    const spectatorReward = isTeamEvent
      ? { coins: capValue(spectatorCoins, TEAM_EVENT_REWARD_LIMITS.spectatorCoins), rankPoints: 0 }
      : { coins: spectatorCoins, rankPoints: spectatorRankPoints };
    for (const userId of attendedSpectators) {
      newSpectatorRewards[userId] = { ...spectatorReward };
    }
  }
  {
    const oldMap = oldRewardLedger.spectatorRewards ?? {};
    for (const userId of new Set([...Object.keys(oldMap), ...Object.keys(newSpectatorRewards)])) {
      const o = oldMap[userId] ?? { coins: 0, rankPoints: 0 };
      const n = newSpectatorRewards[userId] ?? { coins: 0, rankPoints: 0 };
      await applyCoinDelta(userId, n.coins - o.coins, `[Münzen] Zuschauer: ${event.title}`);
      await applyRankDelta(userId, n.rankPoints - o.rankPoints, `[Rang-Punkte] Zuschauer: ${event.title}`);
    }
  }

  // Platzierungs-Münzen + Rang-Punkte (unterstützt Gleichstand via finalRankingGroups) — nur für
  // eigenständige Events ohne Reihe die volle Belohnung. Events innerhalb einer Eventreihe erhalten ihre
  // Platzierungs-Belohnung erst bei Abschluss der gesamten Reihe (Endplatzierung); direkt hier gibt es
  // für sie höchstens die seriesweit konfigurierten zusätzlichen Platzierungs-Münzen
  // (statCfg.eventPlacementCoins) für die Platzierung innerhalb dieses einzelnen Events. Ausgeschlossene
  // User erhalten unabhängig von ihrer (weiterhin angezeigten) Platzierung keine Belohnung.
  const newPlacementRewards: Record<string, { coins: number; rankPoints: number }> = {};
  if (!event.seriesId) {
    if (body.finalRankingGroups?.length) {
      // Groups format: [[uid1, uid2], [uid3], ...] where all in same group share placement
      let place = 1;
      for (const group of body.finalRankingGroups) {
        const reward = rewards.placements.find(p => p.place === place);
        if (reward) {
          for (const userId of group.filter(id => registeredSet.has(id) && !excludedSet.has(id) && !absentSet.has(id))) {
            newPlacementRewards[userId] = { coins: reward.coins, rankPoints: reward.rankPoints };
          }
        }
        place += group.length; // standard competition ranking: skip positions for the size of this group
      }
    } else {
      // Legacy flat format
      const ranking = (body.finalRanking ?? []).filter(id => registeredSet.has(id));
      for (let i = 0; i < ranking.length; i++) {
        const place = i + 1;
        const reward = rewards.placements.find(p => p.place === place);
        if (!reward) continue;
        const userId = ranking[i];
        if (excludedSet.has(userId) || absentSet.has(userId)) continue;
        newPlacementRewards[userId] = { coins: reward.coins, rankPoints: reward.rankPoints };
      }
    }
  } else {
    const eventPlacementCoins = statCfg.eventPlacementCoins ?? [];
    if (eventPlacementCoins.some(p => p.coins > 0)) {
      if (body.finalRankingGroups?.length) {
        let place = 1;
        for (const group of body.finalRankingGroups) {
          const reward = eventPlacementCoins.find(p => p.place === place);
          if (reward && reward.coins > 0) {
            for (const userId of group.filter(id => registeredSet.has(id) && !excludedSet.has(id) && !absentSet.has(id))) {
              newPlacementRewards[userId] = { coins: reward.coins, rankPoints: 0 };
            }
          }
          place += group.length;
        }
      } else {
        const ranking = (body.finalRanking ?? []).filter(id => registeredSet.has(id));
        for (let i = 0; i < ranking.length; i++) {
          const place = i + 1;
          const reward = eventPlacementCoins.find(p => p.place === place);
          if (!reward || reward.coins <= 0) continue;
          const userId = ranking[i];
          if (excludedSet.has(userId) || absentSet.has(userId)) continue;
          newPlacementRewards[userId] = { coins: reward.coins, rankPoints: 0 };
        }
      }
    }
  }
  {
    const oldMap = oldRewardLedger.placementRewards ?? {};
    for (const userId of new Set([...Object.keys(oldMap), ...Object.keys(newPlacementRewards)])) {
      const o = oldMap[userId] ?? { coins: 0, rankPoints: 0 };
      const n = newPlacementRewards[userId] ?? { coins: 0, rankPoints: 0 };
      await applyCoinDelta(userId, n.coins - o.coins, `[Münzen] Platzierung: ${event.title}`);
      await applyRankDelta(userId, n.rankPoints - o.rankPoints, `[Rang-Punkte] Platzierung: ${event.title}`);
    }
  }

  // Tabellenpunkte je Endplatzierung im Einzel-Event (nur Events einer Reihe, Reihen-Einstellung
  // eventPlacementPoints). Grundlage ist dieselbe Finale Platzierung wie bei den Platzierungs-Münzen
  // (inkl. Gleichstand: gleicher Platz → gleiche Punkte, danach wird übersprungen). Ausgeschlossene
  // bekommen nichts. Landet in completionData.eventPlacementPoints und wird von computeEventPoints
  // (series-event-points.ts) als Spalte "Platzierungspunkte" in die Reihentabelle gerechnet.
  const newEventPlacementPoints: Record<string, number> = {};
  if (event.seriesId && (statCfg.eventPlacementPoints ?? []).some(p => p.points > 0)) {
    const table = statCfg.eventPlacementPoints ?? [];
    const placed: { userId: string; place: number }[] = [];
    if (body.finalRankingGroups?.length) {
      let place = 1;
      for (const group of body.finalRankingGroups) {
        for (const userId of group.filter(id => registeredSet.has(id))) placed.push({ userId, place });
        place += group.length;
      }
    } else {
      (body.finalRanking ?? []).filter(id => registeredSet.has(id)).forEach((userId, i) => placed.push({ userId, place: i + 1 }));
    }
    for (const { userId, place } of placed) {
      if (excludedSet.has(userId)) continue;
      const pts = table.find(p => p.place === place)?.points ?? 0;
      if (pts > 0) newEventPlacementPoints[userId] = pts;
    }
  }

  // ── Poll-Belohnungen (auch beim Re-Edit, mit Rückbuchung) ───────────────────
  // Alte Poll-Gewinner rückbuchen
  if (isReEdit) {
    const oldWinners: string[] = (oldCompletion.pollWinnerIds as string[] | undefined) ??
      (oldCompletion.pollWinnerId ? [oldCompletion.pollWinnerId as string] : []);
    const oldCoins = (oldCompletion.pollBonusCoins as number | undefined) ?? 0;
    const oldRankPts = (oldCompletion.pollBonusRankPoints as number | undefined) ?? 0;

    for (const userId of oldWinners) {
      const txns: Prisma.PrismaPromise<unknown>[] = [];
      if (oldCoins > 0) {
        txns.push(
          prisma.user.update({ where: { id: userId }, data: { points: { increment: -oldCoins } } }),
          prisma.pointTransaction.create({ data: { userId, amount: -oldCoins, reason: `[Korrektur] Poll-Gewinner: ${event.title}` } })
        );
      }
      if (oldRankPts > 0) {
        txns.push(
          prisma.user.update({ where: { id: userId }, data: { rankPoints: { increment: -oldRankPts } } }),
          prisma.pointTransaction.create({ data: { userId, amount: -oldRankPts, reason: `[Korrektur] Poll-Rang-Punkte: ${event.title}` } })
        );
      }
      pointOps.push(...txns);
    }
  }

  // Neue Poll-Gewinner vergeben (legacy single poll) — bei forcePollPhase noch nicht auswerten, auch
  // wenn im selben Request schon Stimmen mitgeschickt wurden (siehe forcePollPhase oben).
  const newPollWinners = forcePollPhase ? [] : (body.pollWinnerIds ?? []).filter(id => registeredSet.has(id) && !excludedSet.has(id) && !absentSet.has(id));
  const pollCoins = body.pollBonusCoins ?? 0;
  const pollRankPts = body.pollBonusRankPoints ?? 0;

  for (const userId of newPollWinners) {
    const txns: Prisma.PrismaPromise<unknown>[] = [];
    if (pollCoins > 0) {
      txns.push(
        prisma.user.update({ where: { id: userId }, data: { points: { increment: pollCoins } } }),
        prisma.pointTransaction.create({ data: { userId, amount: pollCoins, reason: `[Münzen] Poll-Sieger: ${event.title}` } })
      );
    }
    if (pollRankPts > 0) {
      txns.push(
        prisma.user.update({ where: { id: userId }, data: { rankPoints: { increment: pollRankPts } } }),
        prisma.pointTransaction.create({ data: { userId, amount: pollRankPts, reason: `[Rang-Punkte] Poll-Sieger: ${event.title}` } })
      );
    }
    pointOps.push(...txns);
  }

  // Multi-Poll-Belohnungen (pollResults array) — bei forcePollPhase noch nicht auswerten (siehe oben)
  if (!forcePollPhase && body.pollResults?.length) {
    for (const poll of body.pollResults) {
      const eligibleIds = poll.type === "spectator" ? spectatorIds : playerIds;
      const winners = (poll.winnerIds ?? []).filter(id => eligibleIds.includes(id) && !excludedSet.has(id));
      for (const userId of winners) {
        const txns: Prisma.PrismaPromise<unknown>[] = [];
        if (poll.coins > 0) {
          txns.push(
            prisma.user.update({ where: { id: userId }, data: { points: { increment: poll.coins } } }),
            prisma.pointTransaction.create({ data: { userId, amount: poll.coins, reason: `[Münzen] ${poll.label}: ${event.title}` } })
          );
        }
        if (poll.rankPoints > 0) {
          txns.push(
            prisma.user.update({ where: { id: userId }, data: { rankPoints: { increment: poll.rankPoints } } }),
            prisma.pointTransaction.create({ data: { userId, amount: poll.rankPoints, reason: `[Rang-Punkte] ${poll.label}: ${event.title}` } })
          );
        }
        pointOps.push(...txns);
      }
    }
  }

  // ── EventPoll-Belohnungen (DB-basiert, automatisch beim Abschluss) ───────────
  // Re-Edit: Rückbuchung bereits bezahlter Poll-Belohnungen
  // Poll-IDs, deren rewardsPaid-Flag unten zurückgesetzt wird — event.polls wurde WEITER OBEN (vor
  // dieser Rückbuchung) einmalig mit `where: { rewardsPaid: false }` geladen und enthält sie deshalb
  // trotz des Resets noch NICHT (die Query lief bereits, bevor die Reset-Transaktion committet wird).
  // Ohne Nachladen (siehe unten) blieben ihre Umfrage-Punkte in diesem Durchlauf ersatzlos verschwunden
  // — zurückgebucht, aber nicht neu ausgezahlt — und kämen erst beim nächsten Speichern zurück.
  const reopenedPollIds: string[] = [];
  if (isReEdit) {
    const oldPollRewards = (oldCompletion.eventPollRewards as Array<{
      pollId: string; winnerIds: string[]; voterIds: string[];
      participationCoins: number; participationSeriesPoints: number;
      winnerCoins: number; winnerRankPoints: number; label: string;
    }> | undefined) ?? [];

    for (const old of oldPollRewards) {
      const txns: Prisma.PrismaPromise<unknown>[] = [];
      // Reverse winner coins (Tabellenpunkte-Rollback läuft über series standings)
      if (old.winnerCoins > 0) {
        for (const uid of old.winnerIds) {
          txns.push(
            prisma.user.update({ where: { id: uid }, data: { points: { increment: -old.winnerCoins } } }),
            prisma.pointTransaction.create({ data: { userId: uid, amount: -old.winnerCoins, reason: `[Korrektur] Poll Gewinner: ${old.label}` } })
          );
        }
      }
      pointOps.push(...txns);
      // Reset rewardsPaid on old polls so they get re-processed. Geht gemeinsam mit der
      // Rückbuchung raus: sonst könnte das Flag zurückgesetzt sein, ohne dass die alte
      // Auszahlung storniert wurde — die Umfrage würde dann ein zweites Mal auszahlen.
      pointOps.push(prisma.eventPoll.update({ where: { id: old.pollId }, data: { rewardsPaid: false } }));
      if (old.pollId) reopenedPollIds.push(old.pollId);
    }

    // Reverse the one-time, event-wide Umfrage-Teilnahme-Belohnung (nicht pro Poll)
    const oldParticipationReward = (oldCompletion.pollParticipationReward as Array<{ userId: string; coins: number }> | undefined) ?? [];
    if (oldParticipationReward.length > 0) {
      const txns: Prisma.PrismaPromise<unknown>[] = [];
      for (const { userId: uid, coins } of oldParticipationReward) {
        txns.push(
          prisma.user.update({ where: { id: uid }, data: { points: { increment: -coins } } }),
          prisma.pointTransaction.create({ data: { userId: uid, amount: -coins, reason: `[Korrektur] Umfrage Teilnahme: ${event.title}` } })
        );
      }
      pointOps.push(...txns);
    }
  }

  // Fetch polls with rewardsPaid=false (includes re-opened ones from re-edit).
  // Nur Umfragen, deren Abstimmungsfenster (endAt) bereits vorbei ist, werden jetzt final ausgewertet —
  // noch laufende Umfragen bleiben unbezahlt, bis das Event erneut abgeschlossen wird (Tabellenpunkte des
  // Umfrage-Gewinners kommen dann erst mit Abschluss der Umfrage dazu, nicht vorher).
  const now = new Date();
  let allUnpaidPolls = event.polls ?? [];
  // Gerade oben zurückgebuchte Umfragen (reopenedPollIds) fehlen in der Prisma-Query von weiter oben
  // (die lief vor dem Reset), müssen aber JETZT neu ausgewertet werden — sonst würde ihre Auszahlung
  // erst beim nächsten Abschluss nachgeholt, siehe Kommentarblock oben.
  const missingReopenedIds = reopenedPollIds.filter(id => !allUnpaidPolls.some(p => p.id === id));
  if (missingReopenedIds.length > 0) {
    const reopenedPolls = await prisma.eventPoll.findMany({
      where: { id: { in: missingReopenedIds } },
      include: { votes: { select: { voterId: true, targetId: true } } },
    });
    allUnpaidPolls = [...allUnpaidPolls, ...reopenedPolls];
  }

  // Alle Verwalter (auch Squad-Captains und Ersteller): noch offene Umfragen sofort schließen
  // (Umfragephase manuell beenden, statt auf das natürliche Ablaufen von endAt zu warten).
  if (body.closeOpenPolls) {
    const stillOpenIds = allUnpaidPolls.filter(p => new Date(p.endAt) > now).map(p => p.id);
    if (stillOpenIds.length > 0) {
      pointOps.push(prisma.eventPoll.updateMany({ where: { id: { in: stillOpenIds } }, data: { endAt: now } }));
      for (const p of allUnpaidPolls) {
        if (stillOpenIds.includes(p.id)) p.endAt = now;
      }
    }
  }

  // keepPollOpen: Umfragen in diesem Durchlauf bewusst nicht auswerten (auch nicht bereits technisch
  // abgelaufene) und die Umfragephase so behandeln, als wäre noch etwas offen — nur so bleibt der
  // Event-Status trotz "Nur Änderungen speichern"-Button zuverlässig auf "umfrage".
  const unpaidPolls = (body.keepPollOpen || forcePollPhase) ? [] : allUnpaidPolls.filter(p => new Date(p.endAt) <= now);
  const hasOpenEventPoll = (body.keepPollOpen || forcePollPhase) ? true : allUnpaidPolls.some(p => new Date(p.endAt) > now);
  const eventPollRewards: Array<{
    pollId: string; winnerIds: string[]; voterIds: string[];
    participationCoins: number; participationSeriesPoints: number;
    winnerCoins: number; winnerRankPoints: number; label: string;
  }> = [];

  // Teilnahme-Münzen werden einmalig pro Event vergeben, nicht je Umfrage: über alle in diesem
  // Lauf verarbeiteten Umfragen hinweg bekommt jeder Voter die Belohnung nur einmal, in Höhe des
  // höchsten konfigurierten Betrags unter den Umfragen, an denen er teilgenommen hat.
  const participationCoinsByVoter: Record<string, number> = {};

  for (const poll of unpaidPolls) {
    // Determine winner(s): targetId with most votes; ties = all with max
    const voteCounts: Record<string, number> = {};
    const voterIds: string[] = [];
    for (const vote of poll.votes) {
      voterIds.push(vote.voterId);
      // Stimmen für "nicht da" markierte oder ausgeschlossene Spieler zählen nicht als Kandidat
      if (poll.answerType !== "custom" && (absentSet.has(vote.targetId) || excludedSet.has(vote.targetId))) continue;
      voteCounts[vote.targetId] = (voteCounts[vote.targetId] ?? 0) + 1;
    }

    let maxVotes = 0;
    for (const c of Object.values(voteCounts)) {
      if (c > maxVotes) maxVotes = c;
    }
    const winnerIds = maxVotes > 0
      ? Object.entries(voteCounts).filter(([, c]) => c === maxVotes).map(([id]) => id)
      : [];

    const txns: Prisma.PrismaPromise<unknown>[] = [];

    // Teilnahme (einmal pro Voter über alle Umfragen des Events hinweg, siehe unten)
    const uniqueVoterIds = [...new Set(voterIds)];
    for (const uid of uniqueVoterIds) {
      if (excludedSet.has(uid)) continue;
      if (poll.participationCoins > (participationCoinsByVoter[uid] ?? 0))
        participationCoinsByVoter[uid] = poll.participationCoins;
    }
    // Winner rewards
    if (poll.winnerCoins > 0) {
      for (const uid of winnerIds) {
        if (excludedSet.has(uid)) continue;
        txns.push(
          prisma.user.update({ where: { id: uid }, data: { points: { increment: poll.winnerCoins } } }),
          prisma.pointTransaction.create({ data: { userId: uid, amount: poll.winnerCoins, reason: `[Münzen] Poll Gewinner: ${poll.label}` } })
        );
      }
    }

    pointOps.push(...txns);

    // Mark poll as paid and store winnerIds — zusammen mit den Auszahlungen oben, damit
    // "bezahlt" und die tatsächliche Buchung nicht auseinanderlaufen können.
    pointOps.push(prisma.eventPoll.update({
      where: { id: poll.id },
      data: { rewardsPaid: true, winnerIds: winnerIds.length > 0 ? JSON.stringify(winnerIds) : null },
    }));

    eventPollRewards.push({
      pollId: poll.id, winnerIds, voterIds: uniqueVoterIds,
      participationCoins: poll.participationCoins,
      participationSeriesPoints: poll.participationSeriesPoints,
      winnerCoins: poll.winnerCoins,
      winnerRankPoints: poll.winnerRankPoints,
      label: poll.label,
    });
  }

  // Einmalige Teilnahme-Belohnung pro Event auszahlen (Betrag = höchster konfigurierter Wert
  // unter den Umfragen, an denen der jeweilige User teilgenommen hat)
  const pollParticipationReward: { userId: string; coins: number }[] = [];
  const participationTxns: Prisma.PrismaPromise<unknown>[] = [];
  for (const [uid, coins] of Object.entries(participationCoinsByVoter)) {
    if (coins <= 0) continue;
    pollParticipationReward.push({ userId: uid, coins });
    participationTxns.push(
      prisma.user.update({ where: { id: uid }, data: { points: { increment: coins } } }),
      prisma.pointTransaction.create({ data: { userId: uid, amount: coins, reason: `[Münzen] Umfrage Teilnahme: ${event.title}` } })
    );
  }
  pointOps.push(...participationTxns);

  // ── Series-Standings (optional, nur wenn Event in einer Reihe ist) ──────────
  let updatedStandings: SeriesStandings | null = null;
  let appliedAggregatedStats: Record<string, Record<string, number>> = {};
  let pollParticipationSeriesReward: { userId: string; points: number }[] = [];
  let seriesContrib: {
    participations: string[];
    statFieldsByUser: Record<string, Record<string, number>>;
    transferredParticipationPoints: Record<string, number>;
    transferredStatPoints: Record<string, number>;
    transferredSpectatorPoints: Record<string, number>;
    transferredPlacementPoints: Record<string, number>;
  } | null = null;

  if (event.series) {
    const existingJson: SeriesStandings = (() => {
      try {
        return event.series!.seriesStandingsJson
          ? JSON.parse(event.series!.seriesStandingsJson)
          : { lastUpdated: "", processedEventIds: [], raw: {} };
      } catch { return { lastUpdated: "", processedEventIds: [], raw: {} }; }
    })();

    const raw = existingJson.raw as StandingsRaw;

    function addToUser(userId: string, field: string, value: number) {
      if (!raw[userId]) raw[userId] = {};
      raw[userId][field] = (raw[userId][field] ?? 0) + value;
    }

    // Determine which series stat fields get +1 for event winners (hoisted for use in dominion check)
    const winnerTargetKeys: string[] = statCfg.winnerStatKeys
      ?? (statCfg.winnerSeriesStatKey
        ? [statCfg.winnerSeriesStatKey]
        : (body.seriesWinnerTargetField ? [body.seriesWinnerTargetField] : []));

    // Mitspieler-Teilnahmen (participations) + reguläre Stat-Felder → Serien-Rohtabelle. Läuft bei
    // jedem Speichern (Diff gegen completionData.seriesContrib), damit z.B. ein nachträglicher
    // Ausschluss (Disqualifikation) bereits gutgeschriebene Tabellenpunkte/Rang-Punkte sauber zurückbucht.
    const oldSeriesContrib = (oldCompletion.seriesContrib ?? {}) as {
      participations?: string[];
      statFieldsByUser?: Record<string, Record<string, number>>;
      transferredParticipationPoints?: Record<string, number>;
      transferredStatPoints?: Record<string, number>;
      transferredSpectatorPoints?: Record<string, number>;
    };

    // Alte Beiträge zurückbuchen
    for (const userId of (oldSeriesContrib.participations ?? [])) {
      addToUser(userId, "participations", -1);
    }
    for (const [userId, fields] of Object.entries(oldSeriesContrib.statFieldsByUser ?? {})) {
      for (const [field, val] of Object.entries(fields)) {
        if (val) addToUser(userId, field, -val);
      }
    }

    // Neue Beiträge (ohne ausgeschlossene User)
    const newParticipations: string[] = [];
    const newStatFieldsByUser: Record<string, Record<string, number>> = {};
    for (const { userId, role } of event.registrations) {
      if (role !== "player" || excludedSet.has(userId) || noShowSet.has(userId)) continue;
      addToUser(userId, "participations", 1);
      newParticipations.push(userId);
      const eStats = userStats[userId] ?? {};
      for (const { field } of (statCfg.stats ?? [])) {
        const val = statCfg.matchWinStatKeys?.includes(field) ? (eStats["Match Win"] ?? 0) : (eStats[field] ?? 0);
        if (val > 0) {
          addToUser(userId, field, val);
          if (!newStatFieldsByUser[userId]) newStatFieldsByUser[userId] = {};
          newStatFieldsByUser[userId][field] = (newStatFieldsByUser[userId][field] ?? 0) + val;
        }
      }
    }
    // Ausgeschlossene (und sonst punktelose) registrierte Spieler trotzdem als Zeile in der
    // Serien-Rohtabelle anlegen, damit sie dort weiterhin sichtbar bleiben.
    for (const { userId, role } of event.registrations) {
      if (role === "player" && !raw[userId]) raw[userId] = {};
    }

    // Zuschauer-Teilnahmen (raw counter, nur bestätigte + nicht ausgeschlossene Zuschauer) — rückbuchen
    // + neu setzen läuft bei jedem Speichern, damit auch ein nachträglicher Ausschluss greift.
    if (isReEdit) {
      const oldSpectators = (oldCompletion.spectatorAttendedIds as string[] | undefined) ?? [];
      for (const userId of oldSpectators) addToUser(userId, "Zuschauer-Teilnahmen", -1);
    }
    const attendedForRaw = (body.spectatorAttendedIds ?? []).filter(id => !excludedSet.has(id));
    for (const userId of attendedForRaw) addToUser(userId, "Zuschauer-Teilnahmen", 1);

    // Zuschauer-Teilnahmepunkte auf globale Rangliste übertragen (wenn aktiviert)
    const spectatorPts = statCfg.spectatorParticipationPoints ?? 0;
    const newTransferredSpectatorPoints: Record<string, number> = {};
    if (statCfg.transferToGlobalRanking && spectatorPts > 0) {
      for (const userId of attendedForRaw) newTransferredSpectatorPoints[userId] = spectatorPts;
    }
    {
      const oldMap = oldSeriesContrib.transferredSpectatorPoints ?? {};
      for (const userId of new Set([...Object.keys(oldMap), ...Object.keys(newTransferredSpectatorPoints)])) {
        await applyRankDelta(userId, (newTransferredSpectatorPoints[userId] ?? 0) - (oldMap[userId] ?? 0), `[Rang-Punkte] Reihentabelle Zuschauer: ${event.title}`);
      }
    }

    // Teilnahme-Tabellenpunkte → globale Rangliste
    const newTransferredParticipationPoints: Record<string, number> = {};
    if (statCfg.transferToGlobalRanking && statCfg.participationPoints > 0) {
      for (const userId of newParticipations) newTransferredParticipationPoints[userId] = statCfg.participationPoints;
    }
    {
      const oldMap = oldSeriesContrib.transferredParticipationPoints ?? {};
      for (const userId of new Set([...Object.keys(oldMap), ...Object.keys(newTransferredParticipationPoints)])) {
        await applyRankDelta(userId, (newTransferredParticipationPoints[userId] ?? 0) - (oldMap[userId] ?? 0), `[Rang-Punkte] Reihentabelle Teilnahme: ${event.title}`);
      }
    }

    // Tabellenpunkte je Endplatzierung → globale Rangliste (wenn aktiviert), Diff gegen letzten Stand
    const newTransferredPlacementPoints: Record<string, number> = statCfg.transferToGlobalRanking ? { ...newEventPlacementPoints } : {};
    {
      const oldMap = (oldSeriesContrib as { transferredPlacementPoints?: Record<string, number> }).transferredPlacementPoints ?? {};
      for (const userId of new Set([...Object.keys(oldMap), ...Object.keys(newTransferredPlacementPoints)])) {
        await applyRankDelta(userId, (newTransferredPlacementPoints[userId] ?? 0) - (oldMap[userId] ?? 0), `[Rang-Punkte] Reihentabelle Platzierung: ${event.title}`);
      }
    }

    // Stat-Tabellen-Punkte (pointsPer) + Platzierungspunkte → globale Rangliste
    const newTransferredStatPoints: Record<string, number> = {};
    if (statCfg.transferToGlobalRanking && (statCfg.stats ?? []).length > 0) {
      for (const userId of newParticipations) {
        const eStats = userStats[userId] ?? {};
        let total = 0;
        for (const { field, pointsPer } of statCfg.stats) {
          const val = statCfg.matchWinStatKeys?.includes(field) ? (eStats["Match Win"] ?? 0) : (eStats[field] ?? 0);
          total += val * pointsPer;
        }
        if (total > 0) newTransferredStatPoints[userId] = total;
      }
    }
    {
      const oldMap = oldSeriesContrib.transferredStatPoints ?? {};
      for (const userId of new Set([...Object.keys(oldMap), ...Object.keys(newTransferredStatPoints)])) {
        await applyRankDelta(userId, (newTransferredStatPoints[userId] ?? 0) - (oldMap[userId] ?? 0), `[Rang-Punkte] Reihentabelle Stats: ${event.title}`);
      }
    }

    // MVP: alten Eintrag rückgängig, neuen setzen (ausgeschlossene User können nicht MVP werden)
    if (isReEdit && oldCompletion.mvpUserId && statCfg.mvpStatField) {
      addToUser(oldCompletion.mvpUserId as string, statCfg.mvpStatField, -1);
    }
    if (body.mvpUserId && statCfg.mvpStatField && !excludedSet.has(body.mvpUserId)) {
      addToUser(body.mvpUserId, statCfg.mvpStatField, 1);
    }

    // Re-Edit: aggregierte Stats rückbuchen und neu berechnen (läuft immer — auf erste Vergabe hat das
    // Rückbuchen keinen Effekt, da oldApplied dann leer ist)
    if (statCfg.aggregatedStatFields?.length) {
      const oldApplied = (oldCompletion.appliedAggregatedStats ?? {}) as Record<string, Record<string, number>>;
      // Alte Werte abziehen
      for (const [userId, fields] of Object.entries(oldApplied)) {
        for (const [field, val] of Object.entries(fields)) {
          if (val > 0) addToUser(userId, field, -val);
        }
      }
      // Neue Werte addieren (ohne ausgeschlossene User)
      for (const { userId } of event.registrations) {
        if (excludedSet.has(userId) || absentSet.has(userId)) continue;
        const eStats = userStats[userId] ?? {};
        for (const field of statCfg.aggregatedStatFields) {
          const val = eStats[field] ?? 0;
          if (val > 0) {
            addToUser(userId, field, val);
            if (!appliedAggregatedStats[userId]) appliedAggregatedStats[userId] = {};
            appliedAggregatedStats[userId][field] = (appliedAggregatedStats[userId][field] ?? 0) + val;
          }
        }
      }
    }

    // Event-Gewinner (winnerStatKeys): alten Eintrag rückgängig, neuen setzen (läuft immer — auf erste
    // Vergabe hat das Rückbuchen keinen Effekt, da oldWinnerIds dann leer ist; eventWinnerIds enthält
    // bereits keine ausgeschlossenen User, siehe oben)
    // Also handle legacy completionData that stored a single seriesWinnerTargetField
    const oldWinnerTargetField = (oldCompletion.seriesWinnerTargetField as string | undefined);
    {
      const oldWinnerIds: string[] = (oldCompletion.eventWinnerIds as string[] | undefined) ??
        (oldCompletion.eventWinnerId ? [oldCompletion.eventWinnerId as string] : []);
      const keysToRollback = winnerTargetKeys.length > 0
        ? winnerTargetKeys
        : (oldWinnerTargetField ? [oldWinnerTargetField] : []);
      for (const uid of oldWinnerIds) {
        for (const key of keysToRollback) addToUser(uid, key, -1);
      }
    }
    if (eventWinnerIds.length > 0 && winnerTargetKeys.length > 0) {
      for (const uid of eventWinnerIds) {
        for (const key of winnerTargetKeys) addToUser(uid, key, 1);
      }
    }


    // Poll-Siege in Reihen-Tabelle: Label → +1 pro Gewinner
    // Re-Edit: alte Poll-Siege (body.pollResults) rückbuchen
    if (isReEdit) {
      const oldPolls = (oldCompletion.pollResults as typeof body.pollResults | undefined) ?? [];
      for (const poll of (oldPolls ?? [])) {
        if (!poll.label) continue;
        for (const uid of (poll.winnerIds ?? [])) addToUser(uid, poll.label, -1);
      }
      // Legacy single poll
      const oldLabel = oldCompletion.pollLabel as string | undefined;
      const oldPollWinners = (oldCompletion.pollWinnerIds as string[] | undefined) ?? [];
      if (oldLabel) {
        for (const uid of oldPollWinners) addToUser(uid, oldLabel, -1);
      }

      // Re-Edit: DB-basierte EventPoll-Standings rückbuchen (Serien-Rohtabelle + tatsächlich auf die
      // globale Rangliste übertragene Sieger-Rang-Punkte, siehe statCfg.transferToGlobalRanking)
      const oldEpRewards = (oldCompletion.eventPollRewards as Array<{
        label: string; winnerIds: string[]; voterIds: string[];
        participationSeriesPoints: number; winnerRankPoints: number;
      }> | undefined) ?? [];
      const oldEventVoterSet = new Set<string>();
      for (const old of oldEpRewards) {
        for (const uid of old.voterIds) {
          addToUser(uid, `${old.label}_Abstimmungen`, -1);
          oldEventVoterSet.add(uid);
        }
        for (const uid of old.winnerIds) {
          addToUser(uid, old.label, -1);
          if (old.winnerRankPoints > 0) {
            addToUser(uid, `${old.label}_Siegerpunkte`, -old.winnerRankPoints);
            if (statCfg.transferToGlobalRanking) {
              applyRankDelta(uid, -old.winnerRankPoints, `[Korrektur] Umfrage Sieger (${old.label}): ${event.title}`);
            }
          }
        }
      }
      for (const uid of oldEventVoterSet) {
        addToUser(uid, "Umfrage-Teilnahmen", -1);
      }
      // Alte, einmalige Teilnahme-Tabellenpunkte-Belohnung zurückbuchen (Betrag = höchster konfigurierter
      // Wert unter den Umfragen, an denen teilgenommen wurde — nicht je Umfrage, siehe unten).
      // Fallback für Alt-Daten (vor diesem Dedup-Fix gespeichert, ohne pollParticipationSeriesReward):
      // dort wurden die Punkte noch je Umfrage einzeln vergeben.
      const oldPollParticipationSeriesReward = oldCompletion.pollParticipationSeriesReward as
        Array<{ userId: string; points: number }> | undefined;
      if (oldPollParticipationSeriesReward) {
        for (const { userId: uid, points } of oldPollParticipationSeriesReward) {
          addToUser(uid, "Umfrage-Teilnahmepunkte", -points);
          if (statCfg.transferToGlobalRanking) {
            applyRankDelta(uid, -points, `[Korrektur] Umfrage Teilnahme: ${event.title}`);
          }
        }
      } else {
        for (const old of oldEpRewards) {
          for (const uid of old.voterIds) {
            if (old.participationSeriesPoints > 0) {
              addToUser(uid, `${old.label}_Teilnahmepunkte`, -old.participationSeriesPoints);
              if (statCfg.transferToGlobalRanking) {
                applyRankDelta(uid, -old.participationSeriesPoints, `[Korrektur] Umfrage Teilnahme (${old.label}): ${event.title}`);
              }
            }
          }
        }
      }
    }
    // Neue Poll-Siege eintragen (multi-poll) — ausgeschlossene User erhalten keine Tabellenpunkte;
    // bei forcePollPhase noch nicht eintragen (siehe forcePollPhase oben)
    if (!forcePollPhase) {
      for (const poll of (body.pollResults ?? [])) {
        if (!poll.label || !poll.winnerIds?.length) continue;
        for (const uid of poll.winnerIds) { if (!excludedSet.has(uid)) addToUser(uid, poll.label, 1); }
      }
    }
    // Legacy single poll (newPollWinners schließt ausgeschlossene User bereits aus)
    if (body.pollLabel && newPollWinners.length > 0) {
      for (const uid of newPollWinners) addToUser(uid, body.pollLabel, 1);
    }

    // EventPoll series points: Abstimmungs-Tracking + Punkte pro Voter/Sieger (ausgeschlossene User
    // erhalten keine Tabellenpunkte/Rang-Punkte, bleiben aber als Abstimmende unangetastet)
    const eventVoterSet = new Set<string>(); // einmal pro Event für Umfrage-Teilnahmen
    // Umfrage-Teilnahme-Tabellenpunkte werden — wie die Teilnahme-Münzen weiter oben — einmalig pro Event
    // vergeben, nicht je Umfrage: über alle Umfragen dieses Events hinweg bekommt jeder Voter die
    // Punkte nur einmal, in Höhe des höchsten konfigurierten Betrags unter den Umfragen, an denen er
    // teilgenommen hat. Sieger-Rang-Punkte dagegen gibt es je Umfragesieg (mehrere Siege in
    // verschiedenen Umfragen desselben Events zählen jeweils).
    const participationSeriesPointsByVoter: Record<string, number> = {};
    for (const ep of eventPollRewards) {
      for (const uid of ep.voterIds) {
        if (excludedSet.has(uid)) continue;
        // Abstimmungs-Zähler pro Umfrage
        addToUser(uid, `${ep.label}_Abstimmungen`, 1);
        eventVoterSet.add(uid);
        if (ep.participationSeriesPoints > (participationSeriesPointsByVoter[uid] ?? 0)) {
          participationSeriesPointsByVoter[uid] = ep.participationSeriesPoints;
        }
      }
      for (const uid of ep.winnerIds) {
        if (excludedSet.has(uid)) continue;
        addToUser(uid, ep.label, 1);
        if (ep.winnerRankPoints > 0) {
          addToUser(uid, `${ep.label}_Siegerpunkte`, ep.winnerRankPoints);
          if (statCfg.transferToGlobalRanking) {
            applyRankDelta(uid, ep.winnerRankPoints, `[Rang-Punkte] Umfrage Sieger (${ep.label}): ${event.title}`);
          }
        }
      }
    }
    // +1 Umfrage-Teilnahmen pro Event (nicht pro Poll)
    for (const uid of eventVoterSet) {
      addToUser(uid, "Umfrage-Teilnahmen", 1);
    }
    // Einmalige Teilnahme-Tabellenpunkte pro Event auszahlen (Betrag = höchster konfigurierter Wert
    // unter den Umfragen, an denen der jeweilige User teilgenommen hat)
    for (const [uid, pts] of Object.entries(participationSeriesPointsByVoter)) {
      if (pts <= 0) continue;
      pollParticipationSeriesReward.push({ userId: uid, points: pts });
      addToUser(uid, "Umfrage-Teilnahmepunkte", pts);
      if (statCfg.transferToGlobalRanking) {
        applyRankDelta(uid, pts, `[Rang-Punkte] Umfrage Teilnahme: ${event.title}`);
      }
    }

    // ── Dominion Bonus ───────────────────────────────────────────────────────────
    // Wird NICHT mehr hier pro-Event inkrementell berechnet (das führte bei nachträglich
    // korrigierten früheren Events zu falscher zeitlicher Reihenfolge) — stattdessen läuft nach dem
    // Abschluss-Transaktion unten recomputeSeriesDominionBonus(), das die komplette Event-Historie
    // der Reihe chronologisch nach event.startAt neu durchrechnet, siehe dominion-bonus.ts.

    seriesContrib = {
      participations: newParticipations,
      statFieldsByUser: newStatFieldsByUser,
      transferredParticipationPoints: newTransferredParticipationPoints,
      transferredStatPoints: newTransferredStatPoints,
      transferredSpectatorPoints: newTransferredSpectatorPoints,
      transferredPlacementPoints: newTransferredPlacementPoints,
    };

    updatedStandings = {
      lastUpdated: new Date().toISOString(),
      processedEventIds: existingJson.processedEventIds.includes(eventId)
        ? existingJson.processedEventIds
        : [...existingJson.processedEventIds, eventId],
      raw,
    };
  }

  // ── Completion-Daten speichern ───────────────────────────────────────────────
  // Solange eine Umfrage noch läuft (EventPoll mit offenem Abstimmungsfenster, oder die konfigurierte
  // Legacy-Einzel-Umfrage noch keinen Sieger hat) bleibt das Event in der Umfragephase — auch wenn die
  // Spielergebnisse (und damit die Tabellenpunkte daraus) bereits final sind. Erst wenn die Umfrage
  // abgeschlossen ist, wechselt der Status auf "finished" (zusammen mit den Umfrage-Tabellenpunkten).
  // Echte DB-Umfragen (EventPoll) werden ausschließlich über hasOpenEventPoll erkannt.
  const legacyPollResolved = !legacyPollConfigured || newPollWinners.length > 0;
  const hasPendingPollPhase = hasOpenEventPoll || !legacyPollResolved;
  // Wird im Client gespeichert/gelesen, um zwischen "nur noch Umfrage ausstehend" (isPollOnly) und
  // "alles abgeschlossen" zu unterscheiden — muss daher exakt hasPendingPollPhase widerspiegeln.
  const pollPhaseComplete = !hasPendingPollPhase;

  // Quest "Events besuchen" (EVENT_ATTEND): zählt erst beim Abschluss, für alle, die wirklich dabei waren
  // (Spieler ohne Disqualifikation/No-Show, anwesende Zuschauer) — und je Event nur einmal. Früher zählte
  // schon die Anmeldung, und An-/Abmelden ließ sich beliebig wiederholen.
  const questCredited = new Set<string>([
    ...playerIds.filter(id => !excludedSet.has(id) && !noShowSet.has(id)),
    ...(body.spectatorAttendedIds ?? []).filter(id => spectatorIds.includes(id) && !excludedSet.has(id)),
  ]);
  // Ältere Abschlüsse ohne diese Liste: Quest wurde damals bei der Anmeldung gezählt → nichts nachholen
  const questAlready = new Set<string>(
    Array.isArray(oldCompletion.questCreditedIds) ? oldCompletion.questCreditedIds as string[]
      : isReEdit ? [...questCredited] : [],
  );
  const questNew = [...questCredited].filter(id => !questAlready.has(id));
  // Wer einmal gezählt wurde, bleibt in der Liste (die Quest wird nie zurückgenommen)
  for (const id of questAlready) questCredited.add(id);

  const completionData = {
    mvpUserId:               body.mvpUserId ?? null,
    winnerStatField:         body.winnerStatField ?? null,
    rankingManual:           typeof body.rankingManual === "boolean" ? body.rankingManual : null,
    avgWinnerDirection:      body.avgWinnerDirection ?? null,
    seriesWinnerTargetField: body.seriesWinnerTargetField ?? null,
    eventWinnerId:           eventWinnerId ?? null,
    eventWinnerIds:          eventWinnerIds.length > 0 ? eventWinnerIds : null,
    // Legacy single poll
    pollWinnerIds:           newPollWinners.length > 0 ? newPollWinners : null,
    pollLabel:               body.pollLabel ?? null,
    pollBonusCoins:          pollCoins > 0 ? pollCoins : null,
    pollBonusRankPoints:     pollRankPts > 0 ? pollRankPts : null,
    pollExcludedUserIds:     body.pollExcludedUserIds && body.pollExcludedUserIds.length > 0 ? body.pollExcludedUserIds : null,
    // Multi-poll results
    // forcePollPhase: noch nicht ausgewertet (siehe oben) — null lassen, sonst würde ein späteres
    // Re-Edit fälschlich Belohnungen zurückbuchen, die hier nie tatsächlich vergeben wurden.
    pollResults:             !forcePollPhase && body.pollResults?.length ? body.pollResults : null,
    // Spectator
    spectatorAttendedIds:    body.spectatorAttendedIds?.length ? body.spectatorAttendedIds : null,
    finalRanking:            (teamRankingStore ? teamRankingStore.finalRanking : body.finalRanking) ?? null,
    finalRankingGroups:      (teamRankingStore ? teamRankingStore.finalRankingGroups : body.finalRankingGroups) ?? null,
    // Ausgeschlossene User (Disqualifikation) — Begründung steht in finalRankingNote
    excludedUserIds:         excludedSet.size > 0 ? [...excludedSet] : null,
    absentPlayerIds:         absentSet.size > 0 ? [...absentSet] : null,
    questCreditedIds:        [...questCredited],
    // Ledger der zuletzt vergebenen Beträge, für Diff-basiertes Nachbuchen/Rückbuchen bei jedem Speichern
    rewardLedger: {
      participationCoins: newParticipationCoins,
      participationRankPoints: newParticipationRankPoints,
      spectatorRewards:   newSpectatorRewards,
      placementRewards:   newPlacementRewards,
    },
    seriesContrib:           seriesContrib,
    // Tabellenpunkte je Endplatzierung im Einzel-Event (siehe newEventPlacementPoints)
    eventPlacementPoints:    Object.keys(newEventPlacementPoints).length > 0 ? newEventPlacementPoints : null,
    appliedAggregatedStats:  Object.keys(appliedAggregatedStats).length > 0 ? appliedAggregatedStats : null,
    gamePhaseComplete:       true,
    // Freeze: friert die gerade für die Punkte-Vergabe oben verwendete Reihen-Konfiguration ein,
    // damit spätere Änderungen an EventSeries.seriesStatConfig nicht rückwirkend die Tabellenpunkte/
    // Standings dieses Events verändern (siehe computeEventPoints in series-event-points.ts).
    frozenStatConfig:        statCfg,
    pollPhaseComplete,
    eventPollRewards:        eventPollRewards.length > 0 ? eventPollRewards : null,
    pollParticipationReward: pollParticipationReward.length > 0 ? pollParticipationReward : null,
    pollParticipationSeriesReward: pollParticipationSeriesReward.length > 0 ? pollParticipationSeriesReward : null,
    // dominionChanges wird NICHT hier gesetzt — recomputeSeriesDominionBonus() unten schreibt es
    // (chronologisch über die ganze Reihe neu berechnet) direkt in die DB, siehe dominion-bonus.ts.
    lockedAt:                new Date().toISOString(),
  };

  // Punkte-Buchungen und Ledger gehen gemeinsam raus — entweder beides oder nichts.
  await prisma.$transaction([
    ...pointOps,
    prisma.event.update({
      where: { id: eventId },
      data: {
        status: hasPendingPollPhase ? "umfrage" : "finished",
        // Nur beim ersten Abschluss — ein Re-Edit soll die Siegerehrung im Overlay nicht erneut auslösen.
        ...(!event.completedAt && { completedAt: new Date() }),
        ...(teamRankingStore && (teamRankingStore.finalRankingGroups || teamRankingStore.finalRanking) && (() => {
          const ids = teamRankingStore.finalRankingGroups?.flat() ?? teamRankingStore.finalRanking ?? [];
          return { finalRankingJson: ids.length > 0 ? JSON.stringify(ids) : null };
        })()),
        ...(!teamRankingStore && body.finalRankingGroups !== undefined && {
          finalRankingJson: body.finalRankingGroups.length > 0 ? JSON.stringify(body.finalRankingGroups.flat()) : null,
        }),
        ...(!teamRankingStore && body.finalRankingGroups === undefined && body.finalRanking !== undefined && {
          finalRankingJson: body.finalRanking.length > 0 ? JSON.stringify(body.finalRanking) : null,
        }),
        ...(body.finalRankingNote !== undefined && { finalRankingNote: body.finalRankingNote?.trim() || null }),
        completionData: JSON.stringify(completionData),
      },
    }),
    ...(event.series && updatedStandings
      ? [prisma.eventSeries.update({
          where: { id: event.seriesId! },
          data: { seriesStandingsJson: JSON.stringify(updatedStandings) },
        })]
      : []),
  ]);

  for (const userId of questNew) {
    await updateQuestProgress(userId, "EVENT_ATTEND", 1).catch(err => console.error("[complete] Quest-Fortschritt", userId, err));
  }

  // Community-Ziel: Abrechnung zum Abschluss der Spielphase (Ø-Ziele, Endstand-Meldung; no-op ohne Ziel, wirft nie)
  await checkCommunityGoal(eventId);

  // Dominion Bonus: komplette Event-Historie der Reihe chronologisch (event.startAt) neu berechnen —
  // muss NACH der obigen Transaktion laufen, da hier alle Events der Reihe frisch aus der DB gelesen
  // werden (inkl. der gerade eben gespeicherten completionData dieses Events). Siehe dominion-bonus.ts.
  if (event.seriesId) {
    try {
      await recomputeSeriesDominionBonus(event.seriesId);
    } catch (err) {
      console.error("[Dominion Bonus] Neuberechnung fehlgeschlagen:", err);
    }
  }

  // Event-Gesamtsieger-Vorhersagen auswerten — beim ersten Abschluss, oder erneut beim Re-Edit,
  // falls sich der Sieger nachträglich geändert hat (Pott wird dann automatisch zurückgebucht
  // und mit dem neuen Sieger neu verteilt, siehe resolveEventPredictions()).
  // Bei Gleichstand auf Platz 1 zählen ALLE Erstplatzierten als Sieger — jeder Tipp auf einen von
  // ihnen ist richtig. Ältere Abschlüsse kennen nur eventWinnerId.
  const winnerKey = (ids: string[]) => [...new Set(ids)].sort().join(",");
  const oldWinnerIds = Array.isArray(oldCompletion.eventWinnerIds)
    ? (oldCompletion.eventWinnerIds as string[])
    : oldCompletion.eventWinnerId ? [oldCompletion.eventWinnerId as string] : [];
  const newWinnerIds = eventWinnerIds.length > 0 ? eventWinnerIds : eventWinnerId ? [eventWinnerId] : [];
  if (!isReEdit || winnerKey(oldWinnerIds) !== winnerKey(newWinnerIds)) {
    try {
      // Wer tatsächlich mitgespielt hat (angemeldete Spieler ohne "nicht da"/Ausschluss, plus Platzierte) —
      // Tipps auf andere sind ungültig, ihr Einsatz kommt zurück (lib/predictions.ts)
      const playedUserIds = new Set([
        ...event.registrations.filter(r => r.role !== "spectator" && !absentSet.has(r.userId) && !excludedSet.has(r.userId)).map(r => r.userId),
        ...newWinnerIds,
      ]);
      await resolveEventPredictions(eventId, newWinnerIds, { playedUserIds });
    } catch (err) {
      console.error("[Predictions] Auswertung fehlgeschlagen:", err);
    }
  }

  // Umfrage-Ergebnis: Sieger ("Du bist MVP!") und alle, die abgestimmt haben, bekommen eine Meldung —
  // nur bei der ersten Auswertung einer Umfrage, nicht bei Korrekturen (reopenedPollIds).
  if (eventPollRewards.length > 0 && !isEventHidden(event)) {
    const fresh = eventPollRewards.filter(r => !reopenedPollIds.includes(r.pollId));
    const run = () => notifyPollResults(eventId, event.title, fresh, excludedSet).catch(err => console.error("[polls] Ergebnis-Meldung", err));
    try { after(run); } catch { void run(); }
  }

  // Push + In-App Notification an alle Teilnehmer — Deep-Link direkt zu den Ergebnissen
  // (Eventreihen-Events zeigen auf die Reihen-Standings, sonst auf die Event-Detailseite).
  const resultUrl = event.seriesId ? `/events/series/${event.seriesId}` : `/tournament/${eventId}`;
  const participantIds = event.registrations.map(r => r.userId);
  // Community-Events haben kein Ergebnis/keine Platzierung — dort nur Dank + Belohnungshinweis
  const eventNotifTitle = hasPlacement ? `✅ Event abgeschlossen: ${event.title}` : `🤝 Danke fürs Mitmachen: ${event.title}`;
  const eventNotifBody  = hasPlacement
    ? "Schau dir deine Punkte und das Ergebnis an!"
    : "Deine Teilnahme-Belohnung ist gutgeschrieben.";
  // Erster Übergang in die Umfrage-/Ergebnisphase: vorher noch nicht abgeschlossen. Früher nur bei
  // Status "active" — volle Events ("closed") oder nie aktivierte ("open") bekamen so keine Meldung.
  const firstCompletion = ["open", "active", "closed"].includes(event.status) || (event.status === "finished" && !isReEdit);
  // Mitglieder-Events ohne Freigabe (wartend/abgelehnt): nichts auf Discord (wie alle Ankündigungen)
  const blockedByApproval = [event.approvalStatus, event.series?.approvalStatus].some(s => s === "pending" || s === "rejected");
  // Nur beim tatsächlichen Übergang von "aktiv" in die Umfrage-/Ergebnisphase benachrichtigen —
  // damit ist die Spielphase abgeschlossen und erste Ergebnisse stehen fest. Bei erneutem
  // Abschließen/Korrigieren eines Events, das schon "umfrage" oder "finished" war, keine erneute Meldung.
  if (firstCompletion && !isEventHidden(event)) {
    // "Meine Events": Push und In-App nur, wenn der Teilnehmer das nicht abgeschaltet hat
    sendPushForType(participantIds, "event_personal", { title: eventNotifTitle, body: eventNotifBody, url: resultUrl }).catch(() => {});
    createNotificationForUsers(participantIds, { type: "event_personal", title: eventNotifTitle, body: eventNotifBody, url: resultUrl }).catch(() => {});
  }

  // Discord-Kanal-Post: nur beim tatsächlichen Übergang "aktiv" → "umfrage" (siehe Bedingung
  // oben) — nicht bei jedem erneuten Speichern während bereits laufender Umfragephase.
  if (firstCompletion && hasPendingPollPhase && !isEventHidden(event) && !blockedByApproval) {
    dispatchEventNotification("event_poll_started", { id: eventId }, {
      discordChannelIdOverride: resolveEventChannelId(event),
      discordColor: DISCORD_COLORS.eventPoll,
    }).catch((err) => console.error("[Discord] Umfrage-Start-Post fehlgeschlagen:", err));
  }

  // Automatischer Discord-Ergebnis-Post — nur beim tatsächlichen (ersten) Übergang in "finished",
  // nicht während der Umfragephase und nicht bei erneutem Abschließen eines bereits fertigen Events
  // (sonst würde der Kanal bei jeder nachträglichen Korrektur erneut zugespammt).
  // Stilles Beenden ohne Teilnehmer: kein Discord-Ergebnis-Post, wenn keine einzige
  // Spieler-Anmeldung existiert (Zuschauer zählen nicht) — es gibt schlicht nichts zu verkünden.
  if (!hasPendingPollPhase && firstCompletion && event.registrations.some(r => r.role === "player")
      && !isEventHidden(event) && !blockedByApproval) {
    (async () => {
      const winners = eventWinnerIds.length > 0
        ? await prisma.user.findMany({
            where:  { id: { in: eventWinnerIds } },
            select: { username: true, name: true },
          })
        : [];
      await announceEventResults({
        eventId:          eventId,
        title:            event.title,
        game:             event.game,
        format:           event.format,
        genre:            event.genre,
        teilnehmer:       event.registrations.filter(r => r.role === "player").length,
        discordChannelId: resolveEventChannelId(event),
        resultsPath:      resultUrl,
        winnerNames:      winners.map(w => w.username ?? w.name ?? "?"),
        note:             body.finalRankingNote?.trim() || null,
      });
    })().catch(err => console.error("[Discord] Ergebnis-Post fehlgeschlagen:", err));
  }

  // Wanderpokal: Halter neu berechnen (nach der Antwort, aber zu Ende geführt). Hat dieses Event einen
  // Pokal den Besitzer wechseln lassen, geht die Übergabe-Meldung raus (nicht bei versteckten/
  // ungeprüften Events; ein erneutes Speichern ohne Wechsel meldet nichts).
  {
    const announce = !hasPendingPollPhase && !isEventHidden(event) && !blockedByApproval;
    const run = () => recomputeWanderpocalHolders({ announceForEventId: announce ? eventId : undefined })
      .catch((err) => console.error("[Wanderpokal] Neuberechnung fehlgeschlagen:", err));
    try { after(run); } catch { void run(); }
  }

  return NextResponse.json({ ok: true, completionData, eventWinnerId });
}
