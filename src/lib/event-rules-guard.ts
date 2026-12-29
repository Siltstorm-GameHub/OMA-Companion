// ============================================
// Feste Event-Regeln beim Anlegen und Bearbeiten (seit 2026-12)
// ============================================
// Ergänzt lib/reward-rules.ts (Auszahlung) um die Seite der Eingabe: was User beim Anlegen/Bearbeiten von
// Events und Reihen überhaupt einstellen dürfen. Reine Funktionen ohne DB — die Routen prüfen Rollen und
// Team-Rechte und reichen das Ergebnis hier hinein.
//
//   - Eventtyp = Kategorie: Turnier (competitive), Spieleabend (fun), Training (training), Special (special).
//     Altwerte casual/community_event → Spieleabend. Interne Team-Events sind immer Training.
//   - Special dürfen nur Mods und Admins anlegen.
//   - Turnier hat immer Sieger (type "tournament"); sonst entscheidet "Gibt es Sieger?".
//   - Zuschauer-Modus nur bei Special.
//   - Umfragen: höchstens 3; Belohnungsbeträge stehen nicht mehr in der Umfrage-Einstellung.
//   - Special-Werte: Umfrage-Belohnungen stellen Mods ein, Podium-Münzen und den Saisonbonus Admins.
//   - Turnier-Reihen: Belohnung für Umfragesieger stellen Mods ein (0 bis zum festen Wert).
//   - Reihentabelle: keine Münzen mehr, keine Übertragung auf die Rangliste; Dominion-Bonus nur bei
//     Turnier/Special, als 3er- oder 5er-Bonus (3 bzw. 5 in Folge → 3 bzw. 5 Eventpunkte).
//   - Community-Ziele: nur Mods (Münzen frei); bei Training auch Captain/Co-Captain des Teams — dort nie Münzen.

import { sanitizeScoreFactors } from "./score-factor";
import { DOMINION_POINTS, DOMINION_STREAK,
  categoryForRewardType, MAX_POLLS_PER_EVENT, normalizePollWinnerReward, normalizeSeasonBonus, normalizeSpecialRewards, POLL_WINNER_COINS, POLL_WINNER_RANK_POINTS, rewardEventTypeOf,
  type Reward, type SeasonBonus, type SpecialRewards,
} from "@/lib/reward-rules";

export type RuleCategory = "competitive" | "fun" | "training" | "special";
export type Role = "user" | "moderator" | "admin";

const isMod = (role: string) => role === "moderator" || role === "admin";
const isAdmin = (role: string) => role === "admin";

/** Kategorie aus der Eingabe — Team-Events immer Training, Unbekanntes/Altwerte → Spieleabend. */
export function ruleCategory(category: unknown, teamBound: boolean): RuleCategory {
  return categoryForRewardType(rewardEventTypeOf({ category: typeof category === "string" ? category : null, teamBound }));
}

/**
 * Eventtyp eines Events: Termine einer Reihe haben immer den Typ der Reihe (der mitgeschickte Wert zählt
 * dann nicht), Einzel-Events den eigenen. Team-Events sind immer Training.
 */
export function eventRuleCategory(opts: { requested: unknown; seriesCategory?: string | null; inSeries: boolean; teamBound: boolean }): RuleCategory {
  return ruleCategory(opts.inSeries ? opts.seriesCategory : opts.requested, opts.teamBound);
}

/** Darf diese Rolle ein Event/eine Reihe dieser Kategorie anlegen? */
export function mayUseCategory(category: RuleCategory, role: string): boolean {
  return category !== "special" || isMod(role);
}

/** "Gibt es Sieger?" als Event.type — Turniere immer mit Sieger. */
export function eventTypeFor(category: RuleCategory, requestedType: unknown): "tournament" | "community" {
  if (category === "competitive") return "tournament";
  return requestedType === "tournament" ? "tournament" : "community";
}

/** Zuschauer-Modus gibt es nur bei Specials. */
export function spectatorModeFor(category: RuleCategory, requested: unknown): boolean {
  return category === "special" && requested === true;
}

/**
 * Umfrage-Einstellungen (pollsConfigJson): höchstens 3 Umfragen. Die Beträge für Abstimmen und Sieger
 * kommen beim Abschluss aus den festen Regeln — hier werden sie auf 0 gesetzt, damit keine veralteten
 * Werte angezeigt werden. Tabellenpunkte (winnerRankPoints = Sieger-Tabellenpunkte, participationSeriesPoints
 * = Abstimm-Tabellenpunkte der Reihe) bleiben einstellbar.
 * Eingabeform (String/Array) bleibt erhalten.
 */
export function sanitizePollsForRules(input: unknown): unknown {
  if (input == null || input === "") return input;
  let arr: unknown = input;
  const asString = typeof input === "string";
  if (asString) { try { arr = JSON.parse(input as string); } catch { return null; } }
  if (!Array.isArray(arr)) return asString ? null : input;
  const out = arr.slice(0, MAX_POLLS_PER_EVENT).map(p => ({
    ...(p as Record<string, unknown>),
    participationCoins: 0,
    winnerCoins: 0,
  }));
  return asString ? JSON.stringify(out) : out;
}

export type SpecialRewardsInput = {
  podiumCoins?: unknown;
  polls?: unknown;
  seasonBonus?: unknown;
  /** Turnier-Reihen: Belohnung je Umfragesieger */
  pollWinner?: unknown;
};

type StoredPlacementJson = { special?: unknown; seasonBonus?: unknown; pollWinner?: unknown };

function parseStored(json: string | null | undefined): StoredPlacementJson {
  if (!json) return {};
  try { return (JSON.parse(json) as StoredPlacementJson) ?? {}; } catch { return {}; }
}

/**
 * placementRewardsJson für Specials: { special: { podiumCoins, polls }, seasonBonus? }; Turnier-Reihen:
 * { seasonBonus?, pollWinner? } (nur wenn eingestellt), Turnier-Termine: { pollWinner? } wie gespeichert. Was die Rolle nicht ändern darf, bleibt beim gespeicherten Wert
 * (bzw. Standard). Sonst: null.
 */
export function buildPlacementRewardsJson(opts: {
  category: RuleCategory;
  role: string;
  input: SpecialRewardsInput | null | undefined;
  currentJson: string | null | undefined;
  isSeries: boolean;
}): string | null {
  const stored = parseStored(opts.currentJson);
  const seasonBonus = () => isAdmin(opts.role) && opts.input?.seasonBonus !== undefined
    ? normalizeSeasonBonus(opts.input.seasonBonus)
    : normalizeSeasonBonus(stored.seasonBonus);
  // Turnier: Saisonbonus (nur Reihe) und Umfragesieger-Belohnung (nur an der Reihe einstellbar, Termine
  // behalten ihren gespeicherten Wert). Standardwerte werden nicht gespeichert.
  if (opts.category === "competitive") {
    const out: { seasonBonus?: SeasonBonus; pollWinner?: Reward } = {};
    if (opts.isSeries) {
      const bonus = seasonBonus();
      if (bonus.some(b => b.coins > 0 || b.rankPoints > 0)) out.seasonBonus = bonus;
    }
    const pollWinner = normalizePollWinnerReward(
      opts.isSeries && isMod(opts.role) && opts.input?.pollWinner !== undefined ? opts.input.pollWinner : stored.pollWinner,
    );
    if (pollWinner.coins !== POLL_WINNER_COINS || pollWinner.rankPoints !== POLL_WINNER_RANK_POINTS) out.pollWinner = pollWinner;
    return Object.keys(out).length > 0 ? JSON.stringify(out) : null;
  }
  if (opts.category !== "special") return null;
  const current = normalizeSpecialRewards(stored.special);
  const requested = normalizeSpecialRewards({ podiumCoins: opts.input?.podiumCoins, polls: opts.input?.polls });
  const special: SpecialRewards = {
    podiumCoins: isAdmin(opts.role) && opts.input?.podiumCoins !== undefined ? requested.podiumCoins : current.podiumCoins,
    polls: isMod(opts.role) && opts.input?.polls !== undefined ? requested.polls : current.polls,
  };
  const out: { special: SpecialRewards; seasonBonus?: SeasonBonus } = { special };
  if (opts.isSeries) out.seasonBonus = seasonBonus();
  return JSON.stringify(out);
}

type DominionCfg = { enabled?: boolean; threshold?: number; coins?: number; seriesPoints?: number; [k: string]: unknown };


/**
 * Reihentabellen-Konfiguration (seriesStatConfig): keine Münzen, keine Übertragung auf die Rangliste.
 * Dominion-Bonus nur bei Turnier/Special, als feste Regel (DOMINION_STREAK in Folge → DOMINION_POINTS) ohne Münzen. Eine laufende Reihe behält ihre
 * bisherige Schwelle, solange sie nicht geändert wird (die Tabelle wird über die ganze Saison neu
 * durchgerechnet — eine neue Schwelle würde frühere Termine verändern).
 * Eingabeform (String/Objekt) bleibt erhalten.
 */
export function sanitizeStatConfigForRules(input: unknown, category: RuleCategory, currentJson?: string | null): unknown {
  if (input == null || input === "") return input;
  let cfg: unknown = input;
  const asString = typeof input === "string";
  if (asString) { try { cfg = JSON.parse(input as string); } catch { return null; } }
  if (!cfg || typeof cfg !== "object" || Array.isArray(cfg)) return asString ? null : input;
  const out: Record<string, unknown> = { ...(cfg as Record<string, unknown>) };
  delete out.participationCoins;
  delete out.spectatorParticipationCoins;
  delete out.eventPlacementCoins;
  if ("scoreFactors" in out) out.scoreFactors = sanitizeScoreFactors(out.scoreFactors);
  if ("transferToGlobalRanking" in out) out.transferToGlobalRanking = false;

  const dom = out.dominionBonus as DominionCfg | undefined;
  if (dom && typeof dom === "object") {
    if (category !== "competitive" && category !== "special") {
      out.dominionBonus = { ...dom, enabled: false, coins: 0 };
    } else {
      let currentThreshold: number | null = null;
      try {
        const cur = currentJson ? (JSON.parse(currentJson) as { dominionBonus?: DominionCfg }) : null;
        if (cur?.dominionBonus?.enabled) currentThreshold = Number(cur.dominionBonus.threshold) || null;
      } catch { /* keine laufende Einstellung */ }
      const unchanged = currentThreshold !== null && Number(dom.threshold) === currentThreshold;
      if (unchanged) {
        out.dominionBonus = { ...dom, coins: 0 };
      } else {
        out.dominionBonus = { ...dom, threshold: DOMINION_STREAK, seriesPoints: DOMINION_POINTS, coins: 0 };
      }
    }
  }
  return asString ? JSON.stringify(out) : out;
}

export type GoalAllowance = "free" | "no_coins" | "none";

/**
 * Wer darf ein Community-Ziel einrichten? Mods immer (bei Training ohne Münzen); bei Training auch
 * Captain/Co-Captain des Teams, an das das Event gebunden ist — ohne Münzen. Sonst niemand.
 */
export function goalAllowance(opts: { role: string; category: RuleCategory; isTeamCaptain: boolean }): GoalAllowance {
  if (isMod(opts.role)) return opts.category === "training" ? "no_coins" : "free";
  if (opts.category === "training" && opts.isTeamCaptain) return "no_coins";
  return "none";
}

/** Ziel an die Erlaubnis anpassen: "none" → kein Ziel, "no_coins" → Münzen (inkl. Serien-Bonus) auf 0. */
export function applyGoalAllowance<G extends { rewardCoins?: number; streakBonus?: { length: number; coins: number } }>(
  goal: G | null, allowance: GoalAllowance,
): G | null {
  if (!goal || allowance === "none") return null;
  if (allowance === "free") return goal;
  return { ...goal, rewardCoins: 0, ...(goal.streakBonus && { streakBonus: { ...goal.streakBonus, coins: 0 } }) };
}
