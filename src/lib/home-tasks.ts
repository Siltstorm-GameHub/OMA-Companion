// Aufgaben-Karte der Startseite ("Heute für dich"): welche offenen Dinge als Kachel auftauchen,
// jeweils mit Unterzeile (was es bringt oder bis wann). Reine Funktion — getestet in
// home-tasks.test.ts. Die Tagesumfrage ist keine Kachel, sie steht immer direkt aufgeklappt auf
// der Startseite (HomeTaskBar → DailyPollBanner).

import { boardNewsTask, type BoardNews } from "./board-news";

export type HomeTaskTone = "amber" | "violet" | "orange" | "teal" | "twitch";

export type HomeTask = {
  key: "spin" | "vote" | "clip" | "clip-year" | "swipe" | "results" | "thanks" | "quest" | "idea" | "proposal" | "board" | "roadmap" | "wanderpokal" | "year_review";
  /** Kurzer Titel der Kachel */
  label: string;
  /** Zweite Zeile: Nutzen oder Frist */
  sub: string;
  href: string;
  tone: HomeTaskTone;
  /** Höchstens zu holende Münzen (für "bis zu … Münzen" im Kopf) */
  coins?: number;
  /** Fortschritt 0–1 (Quest) */
  progress?: number;
  /** Wegklickbar: diese Event-IDs werden beim ✕ ausgeblendet (Cookie RESULTS_HIDE_COOKIE) */
  dismissIds?: string[];
};

/** Cookie mit den Event-IDs, deren "Ergebnisse sind da"-Erinnerung weggeklickt wurde (kommagetrennt) */
export const RESULTS_HIDE_COOKIE = "home_results_hidden";
/** Höchstens so viele IDs merken — ältere Events fallen ohnehin aus "kürzlich beendet" raus */
export const RESULTS_HIDE_MAX = 30;

export function parseHiddenResults(value: string | null | undefined): string[] {
  if (!value) return [];
  try { value = decodeURIComponent(value); } catch { /* roh verwenden */ }
  return value.split(",").map(s => s.trim()).filter(Boolean).slice(-RESULTS_HIDE_MAX);
}

/** Neue Cookie-Liste: bisherige + neue IDs, ohne Duplikate, auf RESULTS_HIDE_MAX gekürzt */
export function addHiddenResults(current: string[], ids: string[]): string[] {
  return [...current.filter(id => !ids.includes(id)), ...ids].slice(-RESULTS_HIDE_MAX);
}

/** Tagesbonus bei GameSwipe: heute entschiedene Spiele, Ziel, schon geholt?, Münzen */
export type SwipeDaily = { done: number; goal: number; claimed: boolean; coins: number };

export interface HomeTaskInput {
  loggedIn: boolean;
  spunToday: boolean;
  /** Höchster Münz-Gewinn am Glücksrad (aus der Shop-Konfiguration) */
  spinMaxCoins?: number;
  /** GameSwipe: offene Karten und Tagesbonus-Stand (lib/games/deck.ts getSwipeSummary) */
  swipe: { open: number; daily: SwipeDaily } | null;
  /** Laufende Event-Abstimmungen, in denen deine Stimme fehlt (wer zuerst endet zuerst) */
  pollsOpen?: { id: string; title: string; href: string; endsAt: string | Date }[];
  clipVotingOpen: boolean;
  clipVoted: boolean;
  /** Ende des Clip-Votings (für "endet in 2 Tagen") */
  clipVotingEndsAt?: string | Date | null;
  /** Wahl zum Clip des Jahres (läuft und deine Stimme fehlt) */
  clipYearVotingOpen?: boolean;
  clipYearVoted?: boolean;
  clipYearVotingEndsAt?: string | Date | null;
  /** "Ergebnisse sind da" — kürzlich abgeschlossene Events mit Ergebnis (neuestes zuerst) */
  recentResults: { id: string; title: string; href: string }[];
  /** "Danke fürs Mitmachen" — kürzlich abgeschlossene Community-Events, bei denen du dabei warst
   *  (keine Platzierung, nur Teilnahme-Belohnung; neuestes zuerst) */
  communityThanks?: { id: string; title: string; href: string; coins: number; rankPoints: number }[];
  /** Weggeklickte Ergebnis-/Danke-Erinnerungen (Event-IDs) */
  hiddenResultIds?: string[];
  quests: { title: string; current: number; target: number; completed: boolean; reward?: number }[];
  /** Bezugszeitpunkt für Fristen (ms) */
  now?: number;
  /** Community (lib/home-task-sources.ts) */
  ideasNearGoal?: { count: number; href: string } | null;
  proposalOpen?: { id: string; title: string; interested: number } | null;
  /** key: für das Wegklicken (Cookie wie bei Ergebnissen) */
  roadmapNew?: { key: string; title: string; href: string } | null;
  /** Neu im Community-Board seit dem letzten Besuch (lib/board-news.ts) */
  boardNews?: BoardNews | null;
  /** Wanderpokal: eigener Pokal steht bald auf dem Spiel ("defend") oder nächste Chance ("chance"),
   *  siehe pickWanderpokalTask(). startsIn: "morgen", "in 3 Tagen" … Beide Hinweise lassen sich je Event
   *  wegklicken (Cookie wie bei Ergebnissen, Schlüssel wanderpokalDismissKey(kind, eventId)). */
  wanderpokal?: { kind: "defend" | "chance"; trophyTitle: string; eventTitle: string; href: string; startsIn: string | null; eventId?: string } | null;
  /** Januar: Jahresrückblick des Vorjahres ist da und noch nicht geöffnet (lib/year-review-prompt.ts) */
  yearReview?: number | null;
}

/** Cookie-Schlüssel, unter dem ein weggeklickter Wanderpokal-Hinweis für ein Event gemerkt wird —
 *  getrennt je Art, damit die weggeklickte Chance nicht auch die Titelverteidigung ausblendet. */
export function wanderpokalDismissKey(kind: "defend" | "chance", eventId: string): string {
  return kind === "defend" ? `wpd-${eventId}` : `wp-${eventId}`;
}

/** Wanderpokal-Hinweis nur für Events in diesem Zeitraum */
export const WANDERPOKAL_TASK_DAYS = 7;

/**
 * Welcher Wanderpokal-Hinweis für `viewerId` gilt: Steht ein eigener Pokal in den nächsten Tagen auf
 * dem Spiel, ist das die Titelverteidigung (das früheste Event). Sonst die nächste Chance auf einen
 * Pokal, den man noch nicht hält. Ohne passendes Event: null.
 */
export function pickWanderpokalTask(
  viewerId: string,
  shelf: { key: string; holderIds: string[] }[],
  next: Record<string, { id: string; title: string; startAt: string }>,
  now: number,
): { kind: "defend" | "chance"; trophy: string; eventId: string; eventTitle: string; startAt: string } | null {
  const limit = now + WANDERPOKAL_TASK_DAYS * 24 * 3600_000;
  const soon = (key: string) => {
    const ev = next[key];
    return ev && new Date(ev.startAt).getTime() <= limit ? ev : null;
  };
  const pick = (keys: string[]) => keys
    .map(key => ({ key, ev: soon(key) }))
    .filter((x): x is { key: string; ev: NonNullable<ReturnType<typeof soon>> } => !!x.ev)
    .sort((a, b) => new Date(a.ev.startAt).getTime() - new Date(b.ev.startAt).getTime())[0] ?? null;
  const mine = shelf.filter(s => s.holderIds.includes(viewerId)).map(s => s.key);
  const defend = pick(mine);
  if (defend) return { kind: "defend", trophy: defend.key, eventId: defend.ev.id, eventTitle: defend.ev.title, startAt: defend.ev.startAt };
  const chance = pick(shelf.filter(s => !s.holderIds.includes(viewerId)).map(s => s.key));
  return chance ? { kind: "chance", trophy: chance.key, eventId: chance.ev.id, eventTitle: chance.ev.title, startAt: chance.ev.startAt } : null;
}

/** Höchstens so viele Kacheln — sonst wird die Leiste unübersichtlich (Reihenfolge = Wichtigkeit) */
export const HOME_TASKS_MAX = 6;

/** Ab diesem Fortschritt gilt eine Quest als "fast fertig" und bekommt eine Kachel */
export const QUEST_NEAR_DONE = 0.5;

/** "endet heute", "endet morgen", "endet in 3 Tagen" */
export function endsIn(end: string | Date, now: number): string {
  const ms = new Date(end).getTime() - now;
  const h = Math.ceil(ms / 3_600_000);
  if (h <= 0) return "endet jetzt";
  if (h < 24) return `endet in ${h} Std`;
  const d = Math.round(h / 24);
  return d === 1 ? "endet morgen" : `endet in ${d} Tagen`;
}

export function buildHomeTasks(input: HomeTaskInput): HomeTask[] {
  if (!input.loggedIn) return [];
  const tasks: HomeTask[] = [];
  const now = input.now ?? Date.now();

  if (!input.spunToday) {
    const max = input.spinMaxCoins ?? 0;
    tasks.push({
      key: "spin", label: "Glücksrad drehen", href: "/shop#gluecksrad", tone: "amber",
      sub: max > 0 ? `Täglich gratis · bis ${max} Münzen` : "Täglich gratis",
      ...(max > 0 ? { coins: max } : {}),
    });
  }

  // Event-Abstimmung: läuft nur kurz, daher weit vorn. Bei mehreren führt die, die zuerst endet.
  const polls = [...(input.pollsOpen ?? [])].sort((a, b) => new Date(a.endsAt).getTime() - new Date(b.endsAt).getTime());
  if (polls[0]) {
    const p = polls[0];
    const more = polls.length - 1;
    tasks.push({
      key: "vote", label: polls.length === 1 ? "Abstimmen" : `${polls.length} Abstimmungen offen`, href: p.href, tone: "teal",
      sub: `${p.title} · ${endsIn(p.endsAt, now)}${more > 0 ? ` +${more} weitere` : ""}`,
    });
  }

  // Jahresrückblick: nur im Januar und nur bis zum ersten Öffnen — daher weit vorn
  if (input.yearReview) {
    tasks.push({
      key: "year_review", label: `Dein Jahr ${input.yearReview} bei OMA ist da`, href: `/profile/rueckblick/story?year=${input.yearReview}`, tone: "violet",
      sub: "Events, Siege, Pokale – und eine Karte zum Teilen",
    });
  }

  // Eigener Wanderpokal steht auf dem Spiel: wichtig, daher weit vorn
  const wp = input.wanderpokal;
  const wpKey = wp?.eventId ? wanderpokalDismissKey(wp.kind, wp.eventId) : null;
  const wpHidden = !!wpKey && (input.hiddenResultIds ?? []).includes(wpKey);
  if (wp?.kind === "defend" && !wpHidden) {
    tasks.push({
      key: "wanderpokal", label: "Dein Pokal steht auf dem Spiel", href: wp.href, tone: "amber",
      sub: `${wp.trophyTitle} · ${wp.eventTitle}${wp.startsIn ? ` ${wp.startsIn}` : ""}`,
      ...(wpKey ? { dismissIds: [wpKey] } : {}),
    });
  }

  if (input.clipYearVotingOpen && !input.clipYearVoted) {
    tasks.push({
      key: "clip-year", label: "Clip des Jahres wählen", href: "/clip-des-jahres", tone: "twitch",
      sub: input.clipYearVotingEndsAt ? `Voting ${endsIn(input.clipYearVotingEndsAt, now)}` : "Deine Stimme zählt",
    });
  }

  if (input.clipVotingOpen && !input.clipVoted) {
    tasks.push({
      key: "clip", label: "Clip des Monats wählen", href: "/clip-des-monats", tone: "twitch",
      sub: input.clipVotingEndsAt ? `Voting ${endsIn(input.clipVotingEndsAt, now)}` : "Deine Stimme zählt",
    });
  }

  // GameSwipe: nur der Tagesbonus — solange er heute noch offen ist und genug Karten dafür übrig sind
  const daily = input.swipe?.daily;
  if (daily && !daily.claimed) {
    const left = Math.max(0, daily.goal - daily.done);
    if (left > 0 && input.swipe!.open >= left) {
      tasks.push({
        key: "swipe", label: "GameSwipe-Tagesbonus", href: "/spiele", tone: "orange", coins: daily.coins,
        sub: daily.done > 0
          ? `Noch ${left} ${left === 1 ? "Spiel" : "Spiele"} swipen · +${daily.coins}`
          : `${daily.goal} Spiele swipen · +${daily.coins}`,
      });
    }
  }

  const hidden = new Set(input.hiddenResultIds ?? []);
  const results = input.recentResults.filter(r => !hidden.has(r.id));
  const result = results[0];
  if (result) {
    const more = results.length - 1;
    tasks.push({
      key: "results", label: "Ergebnisse sind da", href: result.href, tone: "teal",
      sub: `${result.title}${more > 0 ? ` +${more} weitere` : ""}`,
      // ✕ blendet alle Ergebnisse aus, auf die die Kachel gerade hinweist
      dismissIds: results.map(r => r.id),
    });
  }

  const thanks = (input.communityThanks ?? []).filter(t => !hidden.has(t.id));
  if (thanks[0]) {
    const t = thanks[0];
    const reward = [t.coins > 0 ? `+${t.coins} Münzen` : null, t.rankPoints > 0 ? `+${t.rankPoints} RP` : null].filter(Boolean).join(" · ");
    const more = thanks.length - 1;
    tasks.push({
      key: "thanks", label: "Danke fürs Mitmachen", href: t.href, tone: "teal",
      sub: `${t.title}${reward ? ` · ${reward}` : ""}${more > 0 ? ` +${more} weitere` : ""}`,
      dismissIds: thanks.map(x => x.id),
    });
  }

  // Neu im Community-Board: Persönliches (Lieblingsspiel, eigenes Event) zuerst, sonst die Zahl
  const board = boardNewsTask(input.boardNews);
  if (board) tasks.push({ key: "board", tone: "teal", ...board });

  const near = input.quests
    .filter(q => !q.completed && q.target > 0 && q.current / q.target >= QUEST_NEAR_DONE)
    .sort((a, b) => b.current / b.target - a.current / a.target)[0];
  if (near) {
    tasks.push({
      key: "quest", label: "Quest fast geschafft", href: "/quests", tone: "violet",
      sub: `${near.title} ${near.current}/${near.target}${near.reward ? ` · +${near.reward}` : ""}`,
      progress: Math.min(1, near.current / near.target),
      ...(near.reward ? { coins: near.reward } : {}),
    });
  }

  if (wp?.kind === "chance" && !wpHidden) {
    tasks.push({
      key: "wanderpokal", label: "Chance auf einen Wanderpokal", href: wp.href, tone: "amber",
      sub: `${wp.trophyTitle} · ${wp.eventTitle}${wp.startsIn ? ` ${wp.startsIn}` : ""}`,
      ...(wpKey ? { dismissIds: [wpKey] } : {}),
    });
  }

  if (input.proposalOpen) {
    const p = input.proposalOpen;
    tasks.push({
      key: "proposal", label: "Sucht Organisator", href: `/community-board#proposal-${p.id}`, tone: "teal",
      sub: `${p.title} · ${p.interested} wären dabei`,
    });
  }

  if (input.ideasNearGoal) {
    const n = input.ideasNearGoal.count;
    tasks.push({
      key: "idea", label: n === 1 ? "Idee kurz vor dem Ziel" : `${n} Ideen kurz vor dem Ziel`, href: input.ideasNearGoal.href, tone: "amber",
      sub: "Deine Unterstützung bringt sie ans Team",
    });
  }

  if (input.roadmapNew && !hidden.has(input.roadmapNew.key)) {
    tasks.push({
      key: "roadmap", label: "Neu umgesetzt", href: input.roadmapNew.href, tone: "teal",
      sub: input.roadmapNew.title, dismissIds: [input.roadmapNew.key],
    });
  }

  return tasks.slice(0, HOME_TASKS_MAX);
}

/** Summe der zu holenden Münzen (Kopf der Karte) */
export const homeTaskCoins = (tasks: HomeTask[]) => tasks.reduce((s, t) => s + (t.coins ?? 0), 0);

/** Die Quests, die am nächsten am Ziel sind (offen zuerst, dann nach Fortschritt) */
export function closestQuests<T extends { current: number; target: number; completed: boolean }>(quests: T[], n = 2): T[] {
  return quests
    .filter(q => !q.completed)
    .sort((a, b) => (b.target ? b.current / b.target : 0) - (a.target ? a.current / a.target : 0))
    .slice(0, n);
}
