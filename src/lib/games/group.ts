/**
 * Gruppen-Finder ("Was zocken wir?") — Auswertung, client-sicher.
 *
 * Ein Spiel "hat" ein Mitglied, wenn es dort "Am Start" ist (Spieleliste-Swipen) oder das Spiel im Profil unter
 * "Zockt gerade" stehen hat. Kostenlose Spiele hat automatisch jeder. Weggewischte Spiele rutschen nach unten.
 */

import { fitsPlayerCount, popularityScore, type GameListItem } from "./filter";
import { weightedRating } from "./rating";

export interface GroupGameInfo { owners: string[]; wanters: string[] }

/** Antwort von /api/games/group */
export interface GroupInfo {
  games: Record<string, GroupGameInfo>;
  /** Spiele, die jemand aus der Runde mit "Nicht meins" weggewischt hat — ohne zu sagen, wer */
  mixed: string[];
}

/** Wer weniger Spiele entschieden hat, zählt beim Verbergen nicht als weitere Person */
const MIXED_MIN_DECISIONS = 5;
/** Weggewischt wiegt so viel wie zwei Leute, die Lust haben — rutscht nach unten, ohne aufzufallen */
const MIXED_PENALTY = 20;

/**
 * "Nicht meins" ist privat. Nur wenn außer einem selbst mindestens zwei Leute dabei sind, die auch wirklich
 * wischen, bleibt offen, von wem die Ablehnung kommt — sonst gibt es keine Angabe. Die Seite darf das auch
 * nicht als Hinweis anzeigen: Beim An- und Abwählen einzelner Leute sähe man sofort, wer es war. Es wirkt nur
 * auf die Reihenfolge. Rein, siehe Tests.
 */
export function mixedGames(decisions: { userId: string; gameId: string; out: boolean }[], viewerId: string): string[] {
  const count = new Map<string, number>();
  for (const d of decisions) if (d.userId !== viewerId) count.set(d.userId, (count.get(d.userId) ?? 0) + 1);
  const active = new Set([...count].filter(([, n]) => n >= MIXED_MIN_DECISIONS).map(([id]) => id));
  if (active.size < 2) return [];
  return [...new Set(decisions.filter(d => d.out && active.has(d.userId)).map(d => d.gameId))];
}

export interface GroupMatch {
  game: GameListItem;
  /** Mitglieder der Gruppe, denen das Spiel noch fehlt */
  missing: string[];
  /** Mitglieder der Gruppe, die es holen wollen ("Würde ich holen") */
  wanters: string[];
  /** Wer es selbst hat (bei kostenlosen Spielen: wer schon am Start ist) */
  owners: string[];
  free: boolean;
}

export interface GroupResult {
  /** Alle haben's (oder kostenlos) */
  ready: GroupMatch[];
  /** Fehlt nur wenigen — evtl. kauft's noch jemand */
  almost: GroupMatch[];
}

const LIMIT = 30;

export function rankForGroup(
  games: GameListItem[], info: Record<string, GroupGameInfo>, memberIds: string[],
  mixed: ReadonlySet<string> = new Set(),
): GroupResult {
  const n = memberIds.length;
  if (n === 0) return { ready: [], almost: [] };
  const members = new Set(memberIds);
  const allowedMissing = Math.max(1, Math.floor(n / 3));

  const matches: GroupMatch[] = games
    .filter(g => fitsPlayerCount(g, n))
    .map(g => {
      const i = info[g.id] ?? { owners: [], wanters: [] };
      const free = g.isFree === true;
      const owners = new Set(i.owners.filter(id => members.has(id)));
      return {
        game: g,
        free,
        owners: [...owners],
       
        missing: free ? [] : memberIds.filter(id => !owners.has(id)),
        wanters: i.wanters.filter(id => members.has(id)),
      };
    });

  const score = (m: GroupMatch) =>
    (m.wanters.length + m.owners.length) * 10 - (mixed.has(m.game.id) ? MIXED_PENALTY : 0) + weightedRating(m.game.ratingSum, m.game.ratingCount) + popularityScore(m.game) / 100;
  const byScore = (a: GroupMatch, b: GroupMatch) => score(b) - score(a) || a.game.name.localeCompare(b.game.name, "de");

  // Ein Spiel taugt erst als Vorschlag, wenn es irgendwer aus der Gruppe hat, will oder es gratis ist
  const relevant = matches.filter(m => m.free || m.missing.length < n || m.wanters.length > 0);

  const ready = relevant.filter(m => m.missing.length === 0).sort(byScore).slice(0, LIMIT);
  const almost = n < 2 ? [] : relevant
    .filter(m => m.missing.length > 0 && m.missing.length <= allowedMissing && m.missing.length < n)
    .sort((a, b) => a.missing.length - b.missing.length || byScore(a, b))
    .slice(0, LIMIT);

  return { ready, almost };
}

const NUMBERS = ["null", "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf"];
/** "vier", ab 13 als Ziffer */
export const numberWord = (n: number) => NUMBERS[n] ?? String(n);

/** Warum dieses Spiel passt, als kurzer Satz. `name` liefert den Anzeigenamen ("dir" für einen selbst im Dativ). */
export function matchReason(m: GroupMatch, n: number, name: (id: string) => string): string {
  if (m.missing.length > 0) {
    if (m.missing.length > 2) return `Fehlt ${numberWord(m.missing.length)} von euch`;
    return `Fehlt nur ${m.missing.map(name).join(" und ")}`;
  }
  if (n === 1) return m.free ? "Kostenlos, du kannst gleich loslegen" : "Du hast es schon";
  if (!m.free) return n === 2 ? "Ihr habt es beide" : `Alle ${numberWord(n)} haben es`;
  const fans = new Set([...m.owners, ...m.wanters]).size;
  if (fans === n) return n === 2 ? "Kostenlos, und ihr habt beide Lust darauf" : "Kostenlos, und alle haben Lust darauf";
  return fans > 0 ? `Kostenlos, und ${fans === 1 ? "eine Person hat" : `${numberWord(fans)} von euch haben`} Lust darauf` : "Kostenlos, jeder kann mitmachen";
}

/** Runde aus dem Teilen-Link (?mit=id1,id2) — nur bekannte Mitglieder, ohne Doppelte */
export function parseGroupParam(raw: string | undefined, known: ReadonlySet<string>, max: number): string[] {
  return [...new Set((raw ?? "").split(","))].filter(id => known.has(id)).slice(0, max);
}
