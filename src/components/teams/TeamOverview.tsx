import Link from "next/link";
import { AlertCircle, ChevronRight, Dumbbell, Swords, Trophy } from "@/components/icons";
import { formatBerlinDateTime } from "@/lib/time";
import type { TeamHistoryItem } from "@/lib/team-entries";
import type { LeadTodo, NextTraining } from "@/lib/team-page";
import TrainingRsvp from "./TrainingRsvp";

const when = (d: Date) => formatBerlinDateTime(d, { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/**
 * Übersicht der Teamseite: Bilanz in einer Zeile, nächstes Training (mit Zusage, nur für Mitglieder),
 * nächstes Turnier und offene Aufgaben für Captains.
 */
export default function TeamOverview({ history, nextTraining, canRsvp, todos }: {
  history: TeamHistoryItem[];
  /** null = kein Training geplant; undefined = Trainings für diesen Besucher nicht sichtbar */
  nextTraining?: NextTraining | null;
  canRsvp: boolean;
  todos: LeadTodo[] | null;
}) {
  const results = history.filter(i => i.status === "finished");
  const wins = results.reduce((n, i) => n + i.wins, 0);
  const losses = results.reduce((n, i) => n + i.losses, 0);
  const draws = results.reduce((n, i) => n + i.draws, 0);
  const titles = results.filter(i => i.place === 1).length;
  const podiums = results.filter(i => i.place !== null && i.place <= 3).length;
  const nextTournament = history.filter(i => i.status !== "finished").sort((a, b) => a.startAt.getTime() - b.startAt.getTime())[0] ?? null;

  return (
    <div className="space-y-4">
      {results.length > 0 && (
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-card border border-line bg-surface px-4 py-2.5 text-sm text-muted">
          <span className="inline-flex items-center gap-1.5 font-semibold text-fg"><Trophy className="size-4 text-coin" /> {titles} {titles === 1 ? "Turniersieg" : "Turniersiege"}</span>
          <span>{podiums} Podest{podiums === 1 ? "" : "e"}</span>
          <span>{results.length} Turnier{results.length === 1 ? "" : "e"}</span>
          <span className="tabular-nums" title="Siege–Unentschieden–Niederlagen">Bilanz {wins}–{draws}–{losses}</span>
        </p>
      )}

      {todos && todos.length > 0 && (
        <div className="rounded-card border border-warning/40 bg-warning-soft p-4 space-y-2">
          <h3 className="text-sm font-extrabold text-fg flex items-center gap-2"><AlertCircle className="size-4 text-warning" /> Zu erledigen</h3>
          <ul className="space-y-1">
            {todos.map(t => (
              <li key={t.key}>
                <a href={t.href} className="flex min-h-9 items-center gap-2 text-sm text-fg hover:text-primary-fg">
                  <span className="flex-1">{t.text}</span><ChevronRight className="size-4 shrink-0 text-subtle" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {nextTraining !== undefined && (
          <div className="rounded-card border border-primary/30 bg-primary-soft p-4 space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-primary-fg flex items-center gap-1.5"><Dumbbell className="size-3.5" /> Nächstes Training</h3>
            {nextTraining ? (
              <>
                <Link href={`/tournament/${nextTraining.id}`} className="block hover:text-primary-fg">
                  <span className="block text-base font-bold text-fg">{nextTraining.title}</span>
                  <span className="block text-sm text-muted">{when(nextTraining.startAt)}</span>
                </Link>
                <p className="text-xs text-subtle">
                  {nextTraining.going.length === 0 ? "Noch keine Zusagen." : `Dabei (${nextTraining.going.length}): ${nextTraining.going.map(g => g.name).join(", ")}`}
                </p>
                {canRsvp && <TrainingRsvp eventId={nextTraining.id} meGoing={nextTraining.meGoing} teamMode={nextTraining.teamMode} />}
              </>
            ) : (
              <p className="text-sm text-muted">Gerade ist kein Training geplant.</p>
            )}
          </div>
        )}

        <div className="rounded-card border border-line bg-surface p-4 space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-widest text-subtle flex items-center gap-1.5"><Swords className="size-3.5" /> Nächstes Turnier</h3>
          {nextTournament ? (
            <Link href={`/tournament/${nextTournament.eventId}#teams`} className="block hover:text-primary-fg">
              <span className="block text-base font-bold text-fg">{nextTournament.title}</span>
              <span className="block text-sm text-muted">{when(nextTournament.startAt)} · {nextTournament.lineupCount} im Lineup</span>
            </Link>
          ) : (
            <p className="text-sm text-muted">Das Team ist für kein Turnier gemeldet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
