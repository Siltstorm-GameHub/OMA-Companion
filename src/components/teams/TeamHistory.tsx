import Link from "next/link";
import { Swords, Trophy } from "@/components/icons";
import { formatBerlinDate } from "@/lib/time";
import type { TeamHistoryItem } from "@/lib/team-entries";

/**
 * Teamseite: Turniere, bei denen das Team mit Lineup gemeldet ist (Team-Modus, lib/team-entries.ts).
 * Oben die Bilanz über alle Ergebnisse, darunter kommende Termine und Ergebnisse.
 */
export default function TeamHistory({ items, showStats = true, showUpcoming = true }: {
  items: TeamHistoryItem[];
  /** Bilanz-Kacheln (im Dashboard steht die Bilanz schon oben) */
  showStats?: boolean;
  /** Gemeldete Turniere (im Dashboard schon als „Nächstes Turnier“) */
  showUpcoming?: boolean;
}) {
  const upcoming = items.filter(i => i.status !== "finished").sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  const results = items.filter(i => i.status === "finished");
  const wins = results.reduce((n, i) => n + i.wins, 0);
  const losses = results.reduce((n, i) => n + i.losses, 0);
  const draws = results.reduce((n, i) => n + i.draws, 0);
  const titles = results.filter(i => i.place === 1).length;
  const podiums = results.filter(i => i.place !== null && i.place <= 3).length;
  const games = wins + losses + draws;

  const stats = [
    { label: "Turniere", value: results.length },
    { label: "Turniersiege", value: titles },
    { label: "Podestplätze", value: podiums },
    { label: "Bilanz (S–U–N)", value: `${wins}–${draws}–${losses}` },
    { label: "Siegquote", value: games ? `${Math.round((wins / games) * 100)} %` : "–" },
  ];

  const date = (d: Date) => formatBerlinDate(d, { day: "2-digit", month: "2-digit", year: "numeric" });

  return (
    <section aria-labelledby="team-tournaments" className="space-y-3">
      <h2 id="team-tournaments" className="text-base font-extrabold text-fg flex items-center gap-2">
        <Swords className="w-4 h-4 text-primary-fg" /> Turniere als Team
      </h2>

      {showStats && results.length > 0 && (
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {stats.map(s => (
            <div key={s.label} className="rounded-card border border-line bg-surface px-3 py-2.5">
              <dt className="text-xs text-subtle">{s.label}</dt>
              <dd className="text-lg font-extrabold text-fg tabular-nums">{s.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {showUpcoming && upcoming.length > 0 && (
        <div className="space-y-1.5">
          <h3 className="text-xs font-semibold uppercase tracking-widest text-subtle">Gemeldet</h3>
          <ul className="rounded-card border border-line bg-surface divide-y divide-line overflow-hidden">
            {upcoming.map(i => (
              <li key={i.entryId}>
                <Link href={`/tournament/${i.eventId}#teams`} className="flex min-h-12 items-center gap-3 px-4 py-2 hover:bg-surface-2 transition-colors">
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-semibold text-fg truncate">{i.title}</span>
                    {i.series && <span className="block text-xs text-subtle truncate">{i.series.name}</span>}
                  </span>
                  <span className="text-xs text-subtle shrink-0">{i.lineupCount} im Lineup</span>
                  <span className="text-xs text-subtle shrink-0 tabular-nums">{date(i.startAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {results.length > 0 && (
        <div className="space-y-1.5">
          <h3 className="text-xs font-semibold uppercase tracking-widest text-subtle">Ergebnisse</h3>
          <ul className="rounded-card border border-line bg-surface divide-y divide-line overflow-hidden">
            {results.map(i => (
              <li key={i.entryId}>
                <Link href={`/tournament/${i.eventId}`} className="flex min-h-12 items-center gap-3 px-4 py-2 hover:bg-surface-2 transition-colors">
                  <span className={`grid size-8 shrink-0 place-items-center rounded-full text-xs font-extrabold tabular-nums ${
                    i.place === 1 ? "bg-warning-soft text-warning" : i.place !== null && i.place <= 3 ? "bg-primary-soft text-primary-fg" : "bg-line text-muted"}`}>
                    {i.place === 1 ? <Trophy className="size-4" /> : i.place ?? "–"}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-semibold text-fg truncate">{i.title}</span>
                    <span className="block text-xs text-subtle truncate">
                      {i.place ? `Platz ${i.place} von ${i.teams}` : `${i.teams} Teams`}{i.series ? ` · ${i.series.name}` : ""}
                    </span>
                  </span>
                  {i.wins + i.losses + i.draws > 0 && (
                    <span className="text-xs text-muted shrink-0 tabular-nums" title="Siege–Unentschieden–Niederlagen">
                      {i.wins}–{i.draws}–{i.losses}
                    </span>
                  )}
                  <span className="hidden text-xs text-subtle shrink-0 tabular-nums sm:inline">{date(i.startAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
