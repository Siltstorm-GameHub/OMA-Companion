import { getScopeTitle, WANDERPOKALE, wanderpokalForGenre } from "./wanderpocal";
import { parseSeriesCompletion } from "./series-seasons";

/**
 * Trophäenregal im Profil (Reiter "Erfolge"): was ein Mitglied für immer behält (Turnier- und Saisonsiege)
 * und welche Wanderpokale es hält oder früher gehalten hat. Reine Funktionen — geladen wird in
 * lib/profile-data.ts, gezeichnet in components/TrophyShelf.tsx.
 */

/** Nur Turniere und Specials bringen eine dauerhafte Trophäe — Spieleabende und Trainings nicht. */
export function givesTrophy(category: string): boolean {
  return category === "competitive" || category === "special";
}

/** Dauerhafte Trophäe */
export interface PermanentTrophy {
  id:    string;
  kind:  "season" | "tournament";
  /** Spielart (Schlüssel aus lib/wanderpocal.ts), null = klassischer Kelch */
  motif: string | null;
  title: string;
  href:  string;
  /** ISO-Datum des Siegs */
  at:    string | null;
  /** Anzahl gewerteter Plätze, null = unbekannt */
  total: number | null;
  seasonNumber: number | null;
}

export interface TournamentWinInput {
  eventId: string; title: string; startAt: string; category: string; genre: string | null; seriesId: string | null;
  place: number; total: number;
}

/** Turniersiege. Termine einer Reihe zählen nicht einzeln — dort gibt es die Trophäe für den Saisonsieg. */
export function tournamentTrophies(rows: TournamentWinInput[]): PermanentTrophy[] {
  return rows
    .filter(r => r.place === 1 && !r.seriesId && givesTrophy(r.category))
    .map(r => ({
      id: `event:${r.eventId}`, kind: "tournament", motif: wanderpokalForGenre(r.genre)?.key ?? null,
      title: r.title, href: `/tournament/${r.eventId}`, at: r.startAt, total: r.total, seasonNumber: null,
    }));
}

export interface SeasonInput {
  id: string; name: string; category: string; genre: string | null; seasonNumber: number | null;
  archivedAt: Date | null; seriesCompletionData: string | null;
}

/** Gesamtsiege abgeschlossener Saisons (bei Gleichstand für alle Sieger). */
export function seasonTrophies(rows: SeasonInput[], userId: string): PermanentTrophy[] {
  return rows.flatMap(s => {
    if (!givesTrophy(s.category)) return [];
    const done = parseSeriesCompletion(s.seriesCompletionData);
    if (!Array.isArray(done.overallWinnerIds) || !done.overallWinnerIds.includes(userId)) return [];
    const ranked = done.finalRankingGroups?.length ? done.finalRankingGroups.flat().length : done.finalRanking?.length ?? 0;
    return [{
      id: `series:${s.id}`, kind: "season" as const, motif: wanderpokalForGenre(s.genre)?.key ?? null,
      title: s.name, href: `/events/series/${s.id}`, at: s.archivedAt?.toISOString() ?? done.lockedAt ?? null,
      total: ranked || null, seasonNumber: s.seasonNumber,
    }];
  });
}

/** Saisonsiege zuerst (die größte Leistung), danach Turniersiege — jeweils neueste vorn. */
export function sortTrophies(list: PermanentTrophy[]): PermanentTrophy[] {
  return [...list].sort((a, b) =>
    Number(b.kind === "season") - Number(a.kind === "season") || (b.at ?? "").localeCompare(a.at ?? ""));
}

export interface TrophyPerson { userId: string; name: string }

/** Ein Wanderpokal, den das Mitglied hält oder gehalten hat (alle Amtszeiten zusammen) */
export interface WanderTrophy {
  key:      string;
  title:    string;
  current:  boolean;
  /** Beginn der laufenden Amtszeit, nur wenn `current` */
  since:    string | null;
  heldMs:   number;
  reigns:   number;
  defenses: number;
  wins:     number;
  /** Platz in der Siege-Wertung dieses Pokals */
  rank:     number | null;
  /** current: Mithalter, sonst: wer ihn jetzt hält */
  others:   TrophyPerson[];
  next:     { id: string; title: string; startAt: string } | null;
}

export interface ReignInput { trophy: string; startedAt: Date; endedAt: Date | null; defenses: number }

export function wanderTrophies(input: {
  /** Nur Amtszeiten des Mitglieds */
  reigns:  ReignInput[];
  userId:  string;
  /** "trophy:<key>" → aktuelle Halter */
  holders: Record<string, TrophyPerson[]>;
  wins:    Map<string, number>;
  ranks:   Map<string, number>;
  next:    Map<string, { id: string; title: string; startAt: string }>;
  now:     Date;
}): WanderTrophy[] {
  return WANDERPOKALE.flatMap(({ key }) => {
    const own = input.reigns.filter(r => r.trophy === key);
    if (own.length === 0) return [];
    const running = own.find(r => !r.endedAt) ?? null;
    return [{
      key, title: getScopeTitle("trophy", key),
      current: !!running,
      since:    running?.startedAt.toISOString() ?? null,
      heldMs:   own.reduce((n, r) => n + Math.max(0, (r.endedAt ?? input.now).getTime() - r.startedAt.getTime()), 0),
      reigns:   own.length,
      defenses: own.reduce((n, r) => n + r.defenses, 0),
      wins:     input.wins.get(key) ?? 0,
      rank:     input.ranks.get(key) ?? null,
      others:   (input.holders[`trophy:${key}`] ?? []).filter(h => h.userId !== input.userId).map(h => ({ userId: h.userId, name: h.name })),
      next:     input.next.get(key) ?? null,
    }];
  }).sort((a, b) => Number(b.current) - Number(a.current));
}
