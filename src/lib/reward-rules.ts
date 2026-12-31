// ============================================
// Feste Belohnungsregeln für Events (seit 2026-12)
// ============================================
// Belohnungen werden nicht mehr vom Ersteller eingetragen, sondern beim Abschluss aus festen Regeln
// berechnet. Ziel: Münzen und Rang-Punkte sind über alle Events vergleichbar — egal wer das Event
// angelegt hat (auch Mods). Nur Specials (nur Mods/Admins) haben einstellbare Werte, siehe unten.
//
// Eventtyp (ergibt sich aus der Kategorie, siehe rewardEventTypeOf):
//   Turnier (competitive)    — immer mit Sieger
//   Spieleabend (fun)        — Sieger wählbar
//   Training (training)      — Sieger wählbar; interne Team-Events sind immer Training
//   Special (special)        — Sieger wählbar, nur Mods/Admins
//
// Pro Event:
//   - Rang-Punkte gibt es nur, wenn mindestens 3 Spieler wirklich dabei waren (MIN_PLAYERS_FOR_RANK_POINTS,
//     seit 31.12.2026). Darunter entfallen alle Rang-Punkte des Events (Teilnahme, Platzierung, Zuschauer,
//     Umfragen); Münzen und Tabellenpunkte bleiben. Der Saisonbonus einer Reihe ist davon nicht betroffen.
//   - Teilnahme: 20 Münzen für jeden Spieler (und bei Specials jeden anwesenden Zuschauer).
//   - Ohne Sieger: zusätzlich 1 Rang-Punkt fürs Mitmachen (Spieler, nicht Zuschauer).
//   - Mit Sieger (Turnier, Special): Platz 1–10 = 10…1 Rang-Punkte, ab Platz 11 nichts;
//     Platz 1–3 = 150/100/50 Münzen (Special: Münzen von Admins anpassbar).
//     Geteilte Plätze bekommen alle den Wert des besseren Platzes, die Plätze danach rücken nach
//     (Standard-Wettkampf-Rangfolge: 1, 2, 3, 3, 5 …). Im Team-Modus zählt der Platz des Teams.
//   - Spieleabend und Training mit Sieger: keine Platzierungs-Belohnung, nur 1 Rang-Punkt fürs Mitmachen
//     (der Sieger wird nur angezeigt).
//   - Umfragen: höchstens 3 je Event. Abstimmen: 10 Münzen einmal pro Event (Special: + 0–2 Rang-Punkte).
//     Umfrage-Sieger: Turnier 50 Münzen + 3 Rang-Punkte (bei Turnier-Reihen von Mods bis 0 senkbar, siehe
//     parsePollWinnerReward); Spieleabend, Training und
//     Events ohne Sieger nichts; Special nach Einstellung (0–150 Münzen, 0–5 Rang-Punkte).
//     Jeder Sieger jeder Umfrage bekommt den Betrag, bei Gleichstand alle voll; Umfragen mit freien
//     Antworten haben keinen Gewinner.
//   - Special-Bonus: Bei Specials (Events und Reihen) wird beim Auszahlen ALLES verdoppelt (SPECIAL_BONUS_FACTOR):
//     Teilnahme, Zuschauer, Platzierung (auch die eingestellten Podium-Münzen), Abstimmen, Umfrage-Sieger
//     und Saisonbonus. Die Einstellungen (inkl. SPECIAL_LIMITS) gelten VOR der Verdopplung.
//   - Zuschauer (nur Specials): bekommen immer den Rang-Punkt fürs Mitmachen (mit Bonus 2), auch mit Sieger.
//   - Eventreihen: jeder Termin zählt wie ein Event. Keine Endwertung — außer einem optionalen, von Admins
//     eingestellten Saisonbonus für Platz 1–3 der Endtabelle (Turnier- und Special-Reihen; Special ×2).

/** Eventtyp für die Belohnungsregeln. */
export type RewardEventType = "turnier" | "spieleabend" | "training" | "special";

export const REWARD_EVENT_TYPE_LABEL: Record<RewardEventType, string> = {
  turnier: "Turnier",
  spieleabend: "Spieleabend",
  training: "Training",
  special: "Special",
};

/** So viele Spieler müssen wirklich mitgemacht haben (Personen, auch im Team-Modus; Zuschauer zählen nicht),
 *  damit ein Event Rang-Punkte bringt. Gilt nicht für Münzen und Tabellenpunkte. */
export const MIN_PLAYERS_FOR_RANK_POINTS = 3;
export const RANK_POINTS_MIN_HINT = `Rang-Punkte gibt es ab ${MIN_PLAYERS_FOR_RANK_POINTS} Teilnehmenden. Münzen und Tabellenpunkte gibt es immer.`;

export function rankPointsAllowed(playersTookPart: number): boolean {
  return playersTookPart >= MIN_PLAYERS_FOR_RANK_POINTS;
}

/** Belohnung ohne ihre Rang-Punkte, wenn zu wenige dabei waren */
export function capRankPoints<T extends { rankPoints: number }>(r: T, allowed: boolean): T {
  return allowed ? r : { ...r, rankPoints: 0 };
}

export const PARTICIPATION_COINS = 20;
export const SPECTATOR_COINS = 20;
/** Rang-Punkte fürs Mitmachen bei Events ohne Sieger (und Training mit Sieger) */
export const NO_WINNER_PARTICIPATION_RANK_POINTS = 1;
/** Münzen für Platz 1–3 (Index 0 = Platz 1) */
export const PODIUM_COINS = [150, 100, 50] as const;
/** Rang-Punkte gibt es für Platz 1 bis PLACEMENT_RANK_PLACES (10 … 1) */
export const PLACEMENT_RANK_PLACES = 10;
/** Münzen fürs Abstimmen — bei jeder Art Abstimmung, einmal pro Event/Contest/Tag/Umfrage */
export const VOTE_COINS = 10;
export const POLL_WINNER_COINS = 50;
export const POLL_WINNER_RANK_POINTS = 3;
export const MAX_POLLS_PER_EVENT = 3;

/** Special-Bonus: alles wird beim Auszahlen mit diesem Faktor multipliziert */
export const SPECIAL_BONUS_FACTOR = 2;

/** Dominion-Bonus (Reihentabelle): feste Regel — wer einen Auslöser so oft in Folge erreicht, bekommt so
 *  viele Tabellenpunkte. Einstellbar sind nur an/aus und die Auslöser. Laufende Reihen mit einer älteren
 *  Schwelle behalten sie, bis sie geändert wird (lib/event-rules-guard.ts). */
export const DOMINION_STREAK = 3;
export const DOMINION_POINTS = 3;

/** Bonus-Faktor eines Eventtyps (Special ×2, sonst ×1). */
export function rewardFactor(type: RewardEventType): number {
  return type === "special" ? SPECIAL_BONUS_FACTOR : 1;
}

/** Grenzen der einstellbaren Special-Werte (vor dem Special-Bonus) */
export const SPECIAL_LIMITS = {
  placementCoins: 1000,
  pollWinnerCoins: 150,
  pollWinnerRankPoints: 5,
  voteRankPoints: 2,
  seasonBonusCoins: 1000,
  seasonBonusRankPoints: 10,
} as const;

/**
 * Eventtyp eines Events/einer Reihe. Interne Team-Events (auf ein Team beschränkt) sind immer Training.
 * Altwerte casual/community_event gelten als Spieleabend.
 */
/** Eventtyp eines Events für die Belohnungen: Termine einer Reihe haben immer den Eventtyp der Reihe
 *  (event.category kann bei älteren Terminen noch abweichen); an ein Team gebunden → Training. */
export function rewardEventTypeOfEvent(ev: {
  category?: string | null; squadId?: string | null;
  series?: { category?: string | null; squadId?: string | null } | null;
}): RewardEventType {
  return rewardEventTypeOf({
    category: ev.series ? (ev.series.category ?? ev.category) : ev.category,
    teamBound: !!(ev.squadId ?? ev.series?.squadId),
  });
}

export function rewardEventTypeOf(ev: { category?: string | null; teamBound?: boolean }): RewardEventType {
  if (ev.teamBound) return "training";
  switch (ev.category) {
    case "competitive": return "turnier";
    case "training": return "training";
    case "special": return "special";
    default: return "spieleabend";
  }
}

/** Kategorie, die zu einem Eventtyp gehört (wird beim Anlegen/Bearbeiten automatisch gesetzt). */
export function categoryForRewardType(type: RewardEventType): "competitive" | "fun" | "training" | "special" {
  return type === "turnier" ? "competitive" : type === "spieleabend" ? "fun" : type;
}

/**
 * Bringt die Platzierung (und ein Umfrage-Sieg) bei diesem Eventtyp eine Belohnung? Nur Turnier und Special —
 * Spieleabend und Training zahlen auch mit Sieger nur die Teilnahme (+ 1 Rang-Punkt fürs Mitmachen).
 */
export function rewardsPlacement(type: RewardEventType): boolean {
  return type === "turnier" || type === "special";
}

/** Rang-Punkt fürs Mitmachen: ohne Sieger immer, mit Sieger nur, wenn die Platzierung nichts bringt (Special ×2). */
export function participationRankPointsFor(type: RewardEventType, hasWinner: boolean): number {
  return !hasWinnerFor(type, hasWinner) || !rewardsPlacement(type) ? NO_WINNER_PARTICIPATION_RANK_POINTS * rewardFactor(type) : 0;
}

/** Münzen fürs Mitspielen (Special ×2). */
export function participationCoinsFor(type: RewardEventType): number {
  return PARTICIPATION_COINS * rewardFactor(type);
}

/** Belohnung je anwesendem Zuschauer — nur Specials: Münzen + immer der Rang-Punkt fürs Mitmachen (×2). */
export function spectatorRewardFor(type: RewardEventType): Reward {
  if (type !== "special") return { coins: 0, rankPoints: 0 };
  const f = rewardFactor(type);
  return { coins: SPECTATOR_COINS * f, rankPoints: NO_WINNER_PARTICIPATION_RANK_POINTS * f };
}

/** Optionaler Saisonbonus (Platz 1–3 der Endtabelle): nur Turnier- und Special-Reihen. */
export function seasonBonusAllowed(type: RewardEventType): boolean {
  return type === "turnier" || type === "special";
}

/** Saisonbonus so, wie er ausgezahlt wird (eingestellte Werte × Bonus-Faktor; andere Reihentypen: 0). */
export function seasonBonusPayout(bonus: SeasonBonus, type: RewardEventType): SeasonBonus {
  const f = seasonBonusAllowed(type) ? rewardFactor(type) : 0;
  return bonus.map(b => ({ ...b, coins: b.coins * f, rankPoints: b.rankPoints * f }));
}

/** Turniere haben immer einen Sieger; sonst entscheidet die Einstellung "Gibt es Sieger?". */
export function hasWinnerFor(type: RewardEventType, configuredHasWinner: boolean): boolean {
  return type === "turnier" ? true : configuredHasWinner;
}

/** Rang-Punkte für einen Platz (10 … 1, ab Platz 11 nichts). */
export function placementRankPoints(place: number): number {
  return place >= 1 && place <= PLACEMENT_RANK_PLACES ? PLACEMENT_RANK_PLACES + 1 - place : 0;
}

// ── Special-Einstellungen ────────────────────────────────────────────────────

export type SpecialPollRewards = {
  /** Gibt es bei den Umfragen Belohnungen für Sieger (und ggf. Rang-Punkte fürs Abstimmen)? */
  enabled: boolean;
  winnerCoins: number;
  winnerRankPoints: number;
  /** Rang-Punkte fürs Abstimmen zusätzlich zu den Münzen (0, 1 oder 2) */
  voteRankPoints: number;
};

export type SpecialRewards = {
  /** Münzen für Platz 1–3 (Rang-Punkte sind fest) */
  podiumCoins: [number, number, number];
  polls: SpecialPollRewards;
};

export const DEFAULT_SPECIAL_POLL_REWARDS: SpecialPollRewards = {
  enabled: false, winnerCoins: POLL_WINNER_COINS, winnerRankPoints: POLL_WINNER_RANK_POINTS, voteRankPoints: 0,
};

export const DEFAULT_SPECIAL_REWARDS: SpecialRewards = {
  podiumCoins: [...PODIUM_COINS] as [number, number, number],
  polls: DEFAULT_SPECIAL_POLL_REWARDS,
};

function clampInt(v: unknown, max: number, fallback: number): number {
  const n = Number(v);
  if (v === undefined || v === null || v === "" || !Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(0, Math.round(n)));
}

/** Macht aus beliebigem Input gültige Special-Einstellungen (Grenzen siehe SPECIAL_LIMITS). */
export function normalizeSpecialRewards(input: unknown): SpecialRewards {
  const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const coins = Array.isArray(o.podiumCoins) ? o.podiumCoins : [];
  const p = (o.polls && typeof o.polls === "object" ? o.polls : {}) as Record<string, unknown>;
  const d = DEFAULT_SPECIAL_REWARDS;
  return {
    podiumCoins: [0, 1, 2].map(i => clampInt(coins[i], SPECIAL_LIMITS.placementCoins, d.podiumCoins[i])) as [number, number, number],
    polls: {
      enabled: p.enabled === true,
      winnerCoins: clampInt(p.winnerCoins, SPECIAL_LIMITS.pollWinnerCoins, d.polls.winnerCoins),
      winnerRankPoints: clampInt(p.winnerRankPoints, SPECIAL_LIMITS.pollWinnerRankPoints, d.polls.winnerRankPoints),
      voteRankPoints: clampInt(p.voteRankPoints, SPECIAL_LIMITS.voteRankPoints, d.polls.voteRankPoints),
    },
  };
}

/** Special-Einstellungen aus Event.placementRewardsJson ({ special: … }); fehlt → Standardwerte. */
export function parseSpecialRewards(placementRewardsJson: string | null | undefined): SpecialRewards {
  if (!placementRewardsJson) return normalizeSpecialRewards(null);
  try {
    return normalizeSpecialRewards((JSON.parse(placementRewardsJson) as { special?: unknown })?.special);
  } catch {
    return normalizeSpecialRewards(null);
  }
}

// ── Saisonbonus (Turnier- und Special-Reihen) ─────────────────────────────────────────

export type SeasonBonus = { place: 1 | 2 | 3; coins: number; rankPoints: number }[];

export function normalizeSeasonBonus(input: unknown): SeasonBonus {
  const arr = Array.isArray(input) ? input : [];
  return ([1, 2, 3] as const).map((place, i) => {
    const r = (arr[i] && typeof arr[i] === "object" ? arr[i] : {}) as Record<string, unknown>;
    return {
      place,
      coins: clampInt(r.coins, SPECIAL_LIMITS.seasonBonusCoins, 0),
      rankPoints: clampInt(r.rankPoints, SPECIAL_LIMITS.seasonBonusRankPoints, 0),
    };
  });
}

/** Saisonbonus aus EventSeries.placementRewardsJson ({ seasonBonus: […] }). */
export function parseSeasonBonus(placementRewardsJson: string | null | undefined): SeasonBonus {
  if (!placementRewardsJson) return normalizeSeasonBonus(null);
  try {
    return normalizeSeasonBonus((JSON.parse(placementRewardsJson) as { seasonBonus?: unknown })?.seasonBonus);
  } catch {
    return normalizeSeasonBonus(null);
  }
}

// ── Umfragesieger bei Turnier-Reihen ─────────────────────────────────────────

/** Gültiger Wert für Umfragesieger: 0 bis zum festen Turnier-Wert (senken ja, erhöhen nein — Events bleiben vergleichbar). */
export function normalizePollWinnerReward(input: unknown): Reward {
  const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  return {
    coins: clampInt(o.coins, POLL_WINNER_COINS, POLL_WINNER_COINS),
    rankPoints: clampInt(o.rankPoints, POLL_WINNER_RANK_POINTS, POLL_WINNER_RANK_POINTS),
  };
}

/**
 * Umfragesieger-Belohnung aus placementRewardsJson ({ pollWinner: … }); fehlt → fester Turnier-Wert.
 * Bei Terminen immer den Wert DES TERMINS lesen, nie auf die Reihe zurückfallen: Änderungen an der Reihe
 * landen nur auf offenen Terminen, abgeschlossene behalten so ihren damaligen Wert — auch beim Nachrechnen.
 */
export function parsePollWinnerReward(placementRewardsJson: string | null | undefined): Reward {
  if (!placementRewardsJson) return normalizePollWinnerReward(null);
  try {
    return normalizePollWinnerReward((JSON.parse(placementRewardsJson) as { pollWinner?: unknown })?.pollWinner);
  } catch {
    return normalizePollWinnerReward(null);
  }
}

/** Was der Saisonabschluss auszahlt — gemeinsame Quelle für Abschluss-Route und Übersicht im Assistenten. */
export function seriesCompletionRewards(series: { category?: string | null; squadId?: string | null; placementRewardsJson?: string | null }): {
  placements: SeasonBonus; pollWinner: Reward;
} {
  const type = rewardEventTypeOf({ category: series.category, teamBound: !!series.squadId });
  const json = series.placementRewardsJson;
  return {
    placements: seasonBonusPayout(parseSeasonBonus(json), type).filter(p => p.coins > 0 || p.rankPoints > 0),
    pollWinner: pollWinnerRewardFor(type, true, type === "special" ? parseSpecialRewards(json) : undefined, parsePollWinnerReward(json)),
  };
}

// ── Berechnung ───────────────────────────────────────────────────────────────

export type Reward = { coins: number; rankPoints: number };

export type RankedGroup = {
  /** Wer sich diesen Platz teilt (im Team-Modus: alle Lineup-Spieler der gleichplatzierten Teams) */
  userIds: string[];
  /** Wie viele Teilnehmer (Spieler bzw. Teams) sich den Platz teilen — für das Nachrücken */
  units: number;
};

/** Plätze aus einer Rangliste mit Gleichstand: [[a],[b,c],[d]] → a=1, b=2, c=2, d=4. */
export function placesFromGroups(groups: RankedGroup[]): Map<string, number> {
  const places = new Map<string, number>();
  let place = 1;
  for (const g of groups) {
    for (const id of g.userIds) if (!places.has(id)) places.set(id, place);
    place += Math.max(1, g.units);
  }
  return places;
}

/** Platzierungs-Belohnung für einen Platz nach Eventtyp (ohne Sieger → nichts). */
export function placementRewardFor(type: RewardEventType, place: number, special?: SpecialRewards): Reward {
  if (!rewardsPlacement(type)) return { coins: 0, rankPoints: 0 };
  const podium = type === "special" ? (special ?? DEFAULT_SPECIAL_REWARDS).podiumCoins : PODIUM_COINS;
  const f = rewardFactor(type);
  return { coins: (place >= 1 && place <= 3 ? podium[place - 1] : 0) * f, rankPoints: placementRankPoints(place) * f };
}

/** Belohnung je Umfrage-Sieger nach Eventtyp. pollWinner: eingestellter Wert bei Turnieren (parsePollWinnerReward). */
export function pollWinnerRewardFor(type: RewardEventType, hasWinner: boolean, special?: SpecialRewards, pollWinner?: Reward): Reward {
  if (type === "special") {
    const p = (special ?? DEFAULT_SPECIAL_REWARDS).polls;
    const f = rewardFactor(type);
    return p.enabled ? { coins: p.winnerCoins * f, rankPoints: p.winnerRankPoints * f } : { coins: 0, rankPoints: 0 };
  }
  if (!rewardsPlacement(type) || !hasWinner) return { coins: 0, rankPoints: 0 };
  return pollWinner ? { ...pollWinner } : { coins: POLL_WINNER_COINS, rankPoints: POLL_WINNER_RANK_POINTS };
}

/** Belohnung fürs Abstimmen (einmal pro Event). */
export function voteRewardFor(type: RewardEventType, special?: SpecialRewards): Reward {
  const p = (special ?? DEFAULT_SPECIAL_REWARDS).polls;
  const f = rewardFactor(type);
  return { coins: VOTE_COINS * f, rankPoints: type === "special" && p.enabled ? p.voteRankPoints * f : 0 };
}

export type EventRewardInput = {
  type: RewardEventType;
  /** Gibt es Sieger/Platzierung? (Turnier immer) */
  hasWinner: boolean;
  /** Spieler, die eine Teilnahme-Belohnung bekommen (ohne Ausgeschlossene und No-Shows) */
  players: string[];
  /** Anwesende Zuschauer (nur Specials bekommen etwas) */
  spectators: string[];
  /** Rangliste (nur mit Sieger); Ausgeschlossene/Abwesende sind bereits entfernt oder werden über `ineligible` gefiltert */
  ranking: RankedGroup[];
  /** Bekommen keine Platzierungs-Belohnung (bleiben aber im Ranking und verschieben die Plätze nicht) */
  ineligible?: Set<string>;
  special?: SpecialRewards;
  /** false = zu wenige Teilnehmende (rankPointsAllowed): nur Münzen, keine Rang-Punkte */
  rankPoints?: boolean;
};

export type EventRewardResult = {
  participationCoins: Record<string, number>;
  participationRankPoints: Record<string, number>;
  spectatorRewards: Record<string, Reward>;
  placementRewards: Record<string, Reward>;
  /** Platz je User (nur mit Sieger), für Anzeige/Protokoll */
  places: Record<string, number>;
};

/** Teilnahme-, Zuschauer- und Platzierungs-Belohnungen eines Events nach den festen Regeln. */
export function computeEventRewards(input: EventRewardInput): EventRewardResult {
  const hasWinner = hasWinnerFor(input.type, input.hasWinner);
  const out: EventRewardResult = {
    participationCoins: {}, participationRankPoints: {}, spectatorRewards: {}, placementRewards: {}, places: {},
  };
  const withRp = input.rankPoints !== false;
  const players = [...new Set(input.players)];
  for (const id of players) out.participationCoins[id] = participationCoinsFor(input.type);
  // 1 Rang-Punkt fürs Mitmachen: ohne Sieger, und bei Spieleabend/Training auch mit Sieger
  const participationRp = participationRankPointsFor(input.type, hasWinner);
  if (withRp && participationRp > 0) {
    for (const id of players) out.participationRankPoints[id] = participationRp;
  }
  if (input.type === "special") {
    for (const id of new Set(input.spectators)) {
      if (players.includes(id)) continue;
      out.spectatorRewards[id] = capRankPoints(spectatorRewardFor(input.type), withRp);
    }
  }
  if (hasWinner) {
    const places = placesFromGroups(input.ranking);
    for (const [id, place] of places) {
      out.places[id] = place;
      if (input.ineligible?.has(id)) continue;
      const r = capRankPoints(placementRewardFor(input.type, place, input.special), withRp);
      if (r.coins > 0 || r.rankPoints > 0) out.placementRewards[id] = r;
    }
  }
  return out;
}

// ── Abstimmen außerhalb von Events ──────────────────────────────────────────

/** Ab hier gelten die festen Abstimm-Münzen (Tagesumfrage, Clip-Contests, Spielwahl, Beitrags-Umfragen).
 *  Stimmen davor wurden noch mit dem alten, je Umfrage eingestellten Betrag bezahlt (ohne Buchungszeile). */
export const FIXED_VOTE_COINS_SINCE = new Date("2026-12-11T00:00:00+01:00");

/** Buchungstext für die Tagesumfrage: einmal pro Berliner Tag, mit Umfrage-ID zum Zurückbuchen. */
export function dailyPollVoteReason(dayKey: string, pollId: string): string {
  return `[Münzen] Tagesumfrage abgestimmt (${dayKey}) · ${pollId}`;
}
export function dailyPollVoteDayPrefix(dayKey: string): string {
  return `[Münzen] Tagesumfrage abgestimmt (${dayKey})`;
}

// ── Kurzbeschreibung (Zusammenfassungen, Hinweise) ──────────────────────────

const rewardText = (coins: number, rankPoints: number) =>
  [coins > 0 ? `${coins} Münzen` : null, rankPoints > 0 ? `${rankPoints} RP` : null].filter(Boolean).join(" + ") || "nichts";

/** Die festen Belohnungen eines Events als kurze Zeilen. */
export function describeEventRewards(opts: {
  category: string | null | undefined;
  teamBound?: boolean;
  hasWinner: boolean;
  spectatorMode?: boolean;
  special?: SpecialRewards;
  pollWinner?: Reward;
}): string[] {
  const type = rewardEventTypeOf({ category: opts.category, teamBound: opts.teamBound });
  const hasWinner = hasWinnerFor(type, opts.hasWinner);
  const special = type === "special" ? opts.special ?? DEFAULT_SPECIAL_REWARDS : undefined;
  const lines: string[] = [];
  const participationRp = participationRankPointsFor(type, hasWinner);
  const f = rewardFactor(type);
  if (f > 1) lines.push(`Special-Bonus: alles ×${f}`);
  lines.push(`Teilnahme: ${rewardText(participationCoinsFor(type), participationRp)}`);
  if (type === "special" && opts.spectatorMode) {
    const sp = spectatorRewardFor(type);
    lines.push(`Zuschauer: ${rewardText(sp.coins, sp.rankPoints)}`);
  }
  if (hasWinner && rewardsPlacement(type)) {
    const coins = [1, 2, 3].map(pl => placementRewardFor(type, pl, special).coins);
    lines.push(`Platz 1–3: ${coins.join(" / ")} Münzen · Rang-Punkte Platz 1–${PLACEMENT_RANK_PLACES}: ${placementRewardFor(type, 1, special).rankPoints}…${placementRewardFor(type, PLACEMENT_RANK_PLACES, special).rankPoints}`);
  } else if (hasWinner) {
    lines.push(`Platzierung ohne Belohnung (${REWARD_EVENT_TYPE_LABEL[type]})`);
  }
  const vote = voteRewardFor(type, special);
  const win = pollWinnerRewardFor(type, hasWinner, special, opts.pollWinner);
  lines.push(`Umfragen: Abstimmen ${rewardText(vote.coins, vote.rankPoints)} · Sieger ${rewardText(win.coins, win.rankPoints)}`);
  lines.push(`Rang-Punkte nur ab ${MIN_PLAYERS_FOR_RANK_POINTS} Teilnehmenden`);
  return lines;
}

// ── OMA Blocks: Monatsabschluss (seit 2026-12 fest, nicht mehr im Adminbereich einstellbar) ──
// Platz 1–10 der Solo-Monatswertung: 10…1 Rang-Punkte, Platz 1–3 zusätzlich 150/100/50 Münzen.
// Alle mit mindestens einem gewerteten Spiel im Monat bekommen 20 Münzen für die Teilnahme.

export const BLOCKS_MONTH_PLACES = PLACEMENT_RANK_PLACES;

/** Platzierungs-Belohnung im Blocks-Monatsabschluss (ohne die Teilnahme-Münzen). */
export function blocksMonthPlaceReward(place: number): Reward {
  return { coins: PODIUM_COINS[place - 1] ?? 0, rankPoints: placementRankPoints(place) };
}

export const BLOCKS_MONTH_PARTICIPATION_COINS = PARTICIPATION_COINS;

// ── OMAgeddon (seit 2026-12) ──
// Monatswertung im Endlos-Modus: dieselben Belohnungen wie OMA Blocks. Dazu fürs Gewinnen des Wochenlaufs einmal
// je Woche feste Münzen, ohne Rangliste.
export const OMAGEDDON_WEEKLY_COINS = 100;

// ── Community-Ziele der Spiele (OMA Blocks, OMAgeddon) ──
// Jeden Monat je Spiel ein gemeinsames Ziel; bei jeder Stufe Münzen für alle, die mitgemacht haben. Umsetzung: lib/game-goals.
export const GAME_GOAL_STEPS = [{ pct: 50, coins: 25 }, { pct: 75, coins: 25 }, { pct: 100, coins: 50 }] as const;

// ── Discord-Aktivität (seit 2026-12) ──
// Nur noch volle Stunden im Sprachkanal geben Münzen, höchstens 2 Stunden am Tag. Keine Tages-Boni,
// keine Münzen für Nachrichten oder Reaktionen, keine Rang-Punkte. Umsetzung: lib/points.ts + bot/activity.ts.
export const DISCORD_VOICE_HOUR_COINS = 10;
export const DISCORD_VOICE_MAX_HOURS = 2;
