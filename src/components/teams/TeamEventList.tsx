import Link from "next/link";
import { CalendarDays, Dumbbell, Pencil, Repeat } from "@/components/icons";
import { formatBerlinDate, formatBerlinDateTime } from "@/lib/time";

export type TeamListEvent = {
  id: string; title: string; startAt: Date; status: string; game: string | null; hidden: boolean;
  createdById: string | null; category: string; seriesId: string | null;
};
export type TeamListSeries = {
  id: string; name: string; status: string; category: string; hidden: boolean; createdById: string | null; seasonNumber: number | null;
};

const EVENT_STATUS_LABEL: Record<string, string> = {
  open: "Offen", active: "Läuft", closed: "Voll", umfrage: "Umfragephase", finished: "Beendet", cancelled: "Fällt aus",
};

const isOpen = (e: TeamListEvent) => e.status !== "finished" && e.status !== "cancelled";
const date = (d: Date) => formatBerlinDate(d, { day: "2-digit", month: "2-digit", year: "numeric" });
const dateTime = (d: Date) => formatBerlinDateTime(d, { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

type SeriesRow = TeamListSeries & { terms: number; done: number; next: TeamListEvent | null; last: TeamListEvent | null };

/**
 * Team-Events auf der Teamseite. Eventreihen stehen als eine Zeile (nächster Termin, Anzahl Termine) statt
 * mit jedem Einzeltermin; Trainings (Kategorie "training") bekommen einen eigenen, hervorgehobenen Block.
 */
export default function TeamEventList({ events, series, meId, isModerator }: {
  events: TeamListEvent[]; series: TeamListSeries[]; meId: string | null; isModerator: boolean;
}) {
  const seriesIds = new Set(series.map(s => s.id));
  const rows: SeriesRow[] = series.map(s => {
    const terms = events.filter(e => e.seriesId === s.id);
    const open = terms.filter(isOpen).sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
    const past = terms.filter(e => !isOpen(e)).sort((a, b) => b.startAt.getTime() - a.startAt.getTime());
    return { ...s, terms: terms.length, done: terms.filter(e => e.status === "finished").length, next: open[0] ?? null, last: past[0] ?? null };
  });
  // Einzel-Events: alles ohne (Team-)Reihe
  const singles = events.filter(e => !e.seriesId || !seriesIds.has(e.seriesId));
  const training = (c: string) => c === "training";

  const trainingRows = rows.filter(r => training(r.category));
  const trainingSingles = singles.filter(e => training(e.category));
  const otherRows = rows.filter(r => !training(r.category))
    .sort((a, b) => Number(b.status === "active") - Number(a.status === "active") || (a.next?.startAt.getTime() ?? Infinity) - (b.next?.startAt.getTime() ?? Infinity));
  const otherSingles = singles.filter(e => !training(e.category));

  // Nächstes Training über Reihen und Einzeltermine hinweg
  const nextTraining = [...trainingRows.map(r => r.next), ...trainingSingles.filter(isOpen)]
    .filter((e): e is TeamListEvent => !!e)
    .sort((a, b) => a.startAt.getTime() - b.startAt.getTime())[0] ?? null;
  const pastTrainings = trainingSingles.filter(e => !isOpen(e)).length + trainingRows.reduce((n, r) => n + r.done, 0);

  const canEdit = (createdById: string | null) => isModerator || (!!meId && createdById === meId);

  if (events.length === 0 && series.length === 0) {
    return <p className="rounded-card border border-line bg-surface text-sm text-muted text-center py-4">Noch keine Events.</p>;
  }

  return (
    <div className="space-y-4">
      {(trainingRows.length > 0 || trainingSingles.length > 0) && (
        <div className="rounded-card border border-primary/30 bg-primary-soft p-4 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-extrabold text-fg flex items-center gap-2">
              <Dumbbell className="size-4 text-primary-fg" /> Training
            </h3>
            {pastTrainings > 0 && <span className="text-xs text-subtle">{pastTrainings} Trainings absolviert</span>}
          </div>
          {nextTraining ? (
            <Link href={`/tournament/${nextTraining.id}`}
              className="flex items-center gap-3 rounded-control border border-primary/40 bg-surface px-3 py-2.5 hover:border-primary transition-colors">
              <span className="flex-1 min-w-0">
                <span className="block text-xs font-semibold uppercase tracking-widest text-primary-fg">Nächstes Training</span>
                <span className="block text-sm font-bold text-fg truncate">{nextTraining.title}</span>
              </span>
              <span className="text-sm font-semibold text-fg shrink-0 tabular-nums">{dateTime(nextTraining.startAt)}</span>
            </Link>
          ) : (
            <p className="text-sm text-muted">Gerade ist kein Training geplant.</p>
          )}
          {trainingRows.length > 0 && (
            <ul className="space-y-1.5">
              {trainingRows.map(r => <SeriesItem key={r.id} row={r} canEdit={canEdit(r.createdById)} />)}
            </ul>
          )}
          {trainingSingles.filter(isOpen).length > 1 && (
            <ul className="space-y-1">
              {trainingSingles.filter(isOpen).filter(e => e.id !== nextTraining?.id)
                .sort((a, b) => a.startAt.getTime() - b.startAt.getTime())
                .map(e => <EventItem key={e.id} e={e} canEdit={canEdit(e.createdById)} />)}
            </ul>
          )}
        </div>
      )}

      {otherRows.length > 0 && (
        <div className="space-y-1.5">
          <h3 className="text-xs font-semibold uppercase tracking-widest text-subtle">Eventreihen</h3>
          <ul className="space-y-1.5">
            {otherRows.map(r => <SeriesItem key={r.id} row={r} canEdit={canEdit(r.createdById)} />)}
          </ul>
        </div>
      )}

      {otherSingles.length > 0 && <SingleEvents events={otherSingles} canEdit={canEdit} />}
    </div>
  );
}

function SeriesItem({ row, canEdit }: { row: SeriesRow; canEdit: boolean }) {
  const archived = row.status !== "active";
  return (
    <li className={`flex min-h-14 items-center gap-3 rounded-control border border-line bg-surface px-3 py-2 ${archived ? "opacity-70" : ""}`}>
      <Link href={`/events/series/${row.id}`} className="flex items-center gap-3 flex-1 min-w-0">
        <span className="grid size-9 shrink-0 place-items-center rounded-control bg-surface-2 text-primary-fg"><Repeat className="size-4" /></span>
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-semibold text-fg truncate">
            {row.name}{row.seasonNumber ? ` · Saison ${row.seasonNumber}` : ""}
          </span>
          <span className="block text-xs text-subtle truncate">
            {row.next ? `Nächster Termin ${dateTime(row.next.startAt)}` : row.last ? `Zuletzt ${date(row.last.startAt)}` : "Noch kein Termin"}
            {row.terms > 0 ? ` · ${row.terms} ${row.terms === 1 ? "Termin" : "Termine"}` : ""}
          </span>
        </span>
        <span className="text-xs px-2 py-0.5 rounded-full bg-line text-muted shrink-0">
          {row.hidden ? "Ausgeblendet" : archived ? "Abgeschlossen" : "Reihe"}
        </span>
      </Link>
      {canEdit && (
        <Link href={`/events/verwalten/reihen/${row.id}`} aria-label={`${row.name} bearbeiten`}
          className="grid size-9 place-items-center rounded-control text-subtle hover:text-primary transition-colors shrink-0">
          <Pencil className="w-3.5 h-3.5" />
        </Link>
      )}
    </li>
  );
}

function EventItem({ e, canEdit }: { e: TeamListEvent; canEdit: boolean }) {
  return (
    <li className="flex min-h-12 items-center gap-3 rounded-control border border-line bg-surface px-3 py-2 hover:bg-surface-2 transition-colors">
      <Link href={`/tournament/${e.id}`} className="flex items-center gap-3 flex-1 min-w-0">
        <span className="text-sm font-semibold text-fg flex-1 truncate">{e.title}</span>
        {e.game && <span className="hidden text-xs text-subtle shrink-0 sm:inline">{e.game}</span>}
        <span className="text-xs text-subtle shrink-0 tabular-nums">{date(e.startAt)}</span>
        <span className="text-xs px-2 py-0.5 rounded-full bg-line text-muted shrink-0">
          {e.hidden ? "Ausgeblendet" : EVENT_STATUS_LABEL[e.status] ?? e.status}
        </span>
      </Link>
      {canEdit && (
        <Link href={`/events/verwalten/${e.id}`} aria-label={`${e.title} bearbeiten`}
          className="grid size-9 place-items-center rounded-control text-subtle hover:text-primary transition-colors shrink-0">
          <Pencil className="w-3.5 h-3.5" />
        </Link>
      )}
    </li>
  );
}

/** Einzel-Events: kommende offen, vergangene eingeklappt (die letzten 3 sichtbar). */
function SingleEvents({ events, canEdit }: { events: TeamListEvent[]; canEdit: (createdById: string | null) => boolean }) {
  const upcoming = events.filter(isOpen).sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  const past = events.filter(e => !isOpen(e)).sort((a, b) => b.startAt.getTime() - a.startAt.getTime());
  const shownPast = past.slice(0, 3);
  const morePast = past.slice(3);
  return (
    <div className="space-y-1.5">
      <h3 className="text-xs font-semibold uppercase tracking-widest text-subtle flex items-center gap-1.5">
        <CalendarDays className="size-3.5" /> Einzelne Events
      </h3>
      <ul className="space-y-1.5">
        {upcoming.map(e => <EventItem key={e.id} e={e} canEdit={canEdit(e.createdById)} />)}
        {shownPast.map(e => <EventItem key={e.id} e={e} canEdit={canEdit(e.createdById)} />)}
      </ul>
      {morePast.length > 0 && (
        <details>
          <summary className="cursor-pointer text-xs font-semibold text-muted hover:text-fg">{morePast.length} weitere vergangene Events</summary>
          <ul className="mt-1.5 space-y-1.5">
            {morePast.map(e => <EventItem key={e.id} e={e} canEdit={canEdit(e.createdById)} />)}
          </ul>
        </details>
      )}
    </div>
  );
}
