/**
 * Auslöser ("Trigger") des Dominion Bonus einer Reihe: Wer bei X Terminen in Folge mindestens einen
 * der gewählten Auslöser erreicht, bekommt den Bonus (siehe lib/dominion-bonus.ts).
 *
 * Gespeichert werden die Auslöser als Schlüssel in seriesStatConfig.dominionBonus.triggerStats:
 *  - "Eventsieg"            → Sieger des Termins (eventWinnerIds aus completionData)
 *  - "Teilnahmen"           → als Spieler angemeldet
 *  - "Zuschauer-Teilnahmen" → als Zuschauer anwesend
 *  - Label einer Umfrage    → Umfragesieg
 *  - Name einer Stat        → Stat-Wert > 0 (bei einer Sieger-Stat zählt auch der Eventsieg)
 */

export const DOMINION_EVENT_WIN = "Eventsieg";
export const DOMINION_PARTICIPATION = "Teilnahmen";
export const DOMINION_SPECTATOR = "Zuschauer-Teilnahmen";

export type DominionTriggerOption = { key: string; kind: "event_win" | "participation" | "spectator" | "stat" | "poll" };

/** Auswählbare Auslöser in fester Reihenfolge, ohne Doppelte. */
export function dominionTriggerOptions(opts: {
  statFields: string[];
  pollLabels: string[];
  spectators: boolean;
}): DominionTriggerOption[] {
  const out: DominionTriggerOption[] = [
    { key: DOMINION_EVENT_WIN, kind: "event_win" },
    { key: DOMINION_PARTICIPATION, kind: "participation" },
    ...(opts.spectators ? [{ key: DOMINION_SPECTATOR, kind: "spectator" as const }] : []),
    ...opts.statFields.map(key => ({ key, kind: "stat" as const })),
    ...opts.pollLabels.map(key => ({ key, kind: "poll" as const })),
  ];
  const seen = new Set<string>();
  return out.filter(o => {
    const k = o.key.trim();
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export type DominionEventFacts = {
  /** Als Spieler angemeldete User */
  playerIds: ReadonlySet<string>;
  spectatorAttendedIds: ReadonlySet<string>;
  eventWinnerIds: ReadonlySet<string>;
  /** Summierte Stats je User aus den Matches */
  userStats: Record<string, Record<string, number>>;
  /** Stats, die bei einem Eventsieg +1 bekommen (Sieger-Stats der Reihe) */
  winnerTargetKeys: readonly string[];
  /** Umfragesieger je Umfrage-Label (neue DB-Umfragen und Altdaten) */
  pollWinners: ReadonlyMap<string, readonly string[]>;
};

/** Hat der User bei diesem Termin den Auslöser `trigger` erreicht? */
export function hitsDominionTrigger(trigger: string, userId: string, f: DominionEventFacts): boolean {
  if (trigger === DOMINION_EVENT_WIN) return f.eventWinnerIds.has(userId);
  if (trigger === DOMINION_PARTICIPATION) return f.playerIds.has(userId);
  if (trigger === DOMINION_SPECTATOR) return f.spectatorAttendedIds.has(userId);
  const poll = f.pollWinners.get(trigger);
  if (poll) return poll.includes(userId);
  if ((f.userStats[userId]?.[trigger] ?? 0) > 0) return true;
  return f.winnerTargetKeys.includes(trigger) && f.eventWinnerIds.has(userId);
}
