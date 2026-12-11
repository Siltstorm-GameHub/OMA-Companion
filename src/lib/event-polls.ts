import { MAX_POLLS_PER_EVENT } from "@/lib/reward-rules";
import { prisma } from "@/lib/prisma";

export type PollConfig = {
  label: string;
  question: string;
  voterEligibility: "all" | "participants" | "players" | "spectators";
  answerType: "players" | "spectators" | "custom";
  customAnswers: string[];
  startOffsetHours: number;
  endOffsetHours: number;
  participationCoins: number;
  participationSeriesPoints: number;
  winnerCoins: number;
  winnerRankPoints: number;
};

/** Legt die tatsächlich abstimmbaren EventPoll-Datensätze für ein Event an, ausgehend
 * von dessen (geerbter) pollsConfigJson-Konfiguration. Ohne diesen Schritt existiert nur
 * die Konfiguration, aber keine echte Umfrage, auf die User abstimmen könnten. */
export async function createPollsForEvent(
  eventId: string,
  anchor: Date,
  pollsConfigJson: PollConfig[] | null | undefined,
) {
  if (!pollsConfigJson || pollsConfigJson.length === 0) return;
  // Höchstens 3 Umfragen je Event (lib/reward-rules.ts) — auch bei älteren Einstellungen
  pollsConfigJson = pollsConfigJson.slice(0, MAX_POLLS_PER_EVENT);
  // Es gibt keinen DB-Constraint auf (eventId, label) — verschiedene Aufrufer (Event-Erstellung,
  // "Umfragen propagieren", Event-Abschluss-Neubearbeitung) könnten sonst dieselbe Umfrage doppelt
  // anlegen. Daher hier defensiv gegen bereits vorhandene Labels für dieses Event prüfen.
  const existingLabels = new Set(
    (await prisma.eventPoll.findMany({ where: { eventId }, select: { label: true } })).map(p => p.label)
  );
  for (const cfg of pollsConfigJson) {
    if (existingLabels.has(cfg.label)) continue;
    // Umfragen starten immer sofort mit dem Anker (= Abschluss der Spielphase bzw. Widget-Start).
    // Ein Startversatz aus älteren Einstellungen (startOffsetHours > 0, heute nicht mehr einstellbar)
    // würde den Start sonst um Stunden verschieben — er zählt nur noch für die Dauer (end − start).
    // Eine Minute Puffer nach vorn, damit Geräte mit leicht nachgehender Uhr nicht erst einen
    // Countdown zeigen (useNow aktualisiert nur alle 30 s).
    const durationMs = Math.max(1, (cfg.endOffsetHours ?? 0) - (cfg.startOffsetHours ?? 0)) * 3600_000;
    const startAt = new Date(anchor.getTime() - 60_000);
    const endAt   = new Date(anchor.getTime() + durationMs);
    await prisma.eventPoll.create({
      data: {
        eventId,
        label:                    cfg.label,
        question:                 cfg.question,
        voterEligibility:         cfg.voterEligibility,
        answerType:               cfg.answerType,
        customAnswers:            cfg.customAnswers?.length ? JSON.stringify(cfg.customAnswers) : null,
        startAt,
        endAt,
        participationCoins:       cfg.participationCoins,
        participationSeriesPoints: cfg.participationSeriesPoints,
        winnerCoins:              cfg.winnerCoins,
        winnerRankPoints:         cfg.winnerRankPoints,
      },
    });
    existingLabels.add(cfg.label);
  }
}

/** Parst eine pollsConfigJson-Spalte (String) sicher in ein PollConfig[]. */
export function parsePollsConfigJson(json: string | null | undefined): PollConfig[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed as PollConfig[] : [];
  } catch { return []; }
}

/** Liefert die bereits ausgewerteten (rewardsPaid) Umfragen eines Events mit ihrem Label (nicht
 *  der Frage) und den aufgelösten Namen der Gewinner — für den Discord-Ergebnis-Post (Text +
 *  Podium-Bild), die beide dieselbe Auflösung brauchen. Bei answerType "custom" ist der
 *  gespeicherte winnerId bereits der Antworttext selbst, sonst eine User-ID. */
export async function getEventPollWinners(
  eventId: string,
): Promise<{ label: string; names: string[] }[]> {
  const polls = await prisma.eventPoll.findMany({
    where: { eventId, rewardsPaid: true, winnerIds: { not: null } },
    select: { label: true, winnerIds: true, answerType: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });

  const parsedPolls = polls.map((p) => {
    let ids: string[] = [];
    try { ids = p.winnerIds ? JSON.parse(p.winnerIds) : []; } catch { ids = []; }
    return { label: p.label, ids, answerType: p.answerType };
  });

  const userIdsNeeded = new Set<string>();
  for (const p of parsedPolls) {
    if (p.answerType !== "custom") for (const id of p.ids) userIdsNeeded.add(id);
  }
  const users = userIdsNeeded.size > 0
    ? await prisma.user.findMany({
        where: { id: { in: [...userIdsNeeded] } },
        select: { id: true, name: true, username: true },
      })
    : [];
  const nameById = new Map(users.map((u) => [u.id, u.username ?? u.name ?? "?"]));

  return parsedPolls
    .filter((p) => p.ids.length > 0)
    .map((p) => ({
      label: p.label,
      names: p.answerType === "custom" ? p.ids : p.ids.map((id) => nameById.get(id) ?? "?"),
    }));
}

/**
 * Umfragen eines Events (neu) starten — zum Ende der Spielphase bzw. per Widget-Knopf, Anker = jetzt.
 * Noch unbenutzte Umfragen (keine Stimme, nicht ausgewertet) werden vorher verworfen und nach der
 * aktuellen Einstellung neu angelegt: So gelten Änderungen an Frage, Belohnung oder Dauer, die nach dem
 * Anlegen des Events gemacht wurden. Umfragen mit Stimmen bleiben unangetastet.
 */
export async function startPollsForEvent(eventId: string, pollsConfigJson: PollConfig[], anchor = new Date()) {
  await discardUnusedPolls(eventId);
  await createPollsForEvent(eventId, anchor, pollsConfigJson);
}

/** Unbenutzte Umfragen (keine Stimme, nicht ausgewertet) eines Events löschen — sie entstehen neu, wenn die Abstimmung startet. */
export async function discardUnusedPolls(eventId: string): Promise<number> {
  const r = await prisma.eventPoll.deleteMany({ where: { eventId, rewardsPaid: false, votes: { none: {} } } });
  return r.count;
}
