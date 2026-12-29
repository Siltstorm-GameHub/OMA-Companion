import Link from "next/link";
import { Archive, ChevronRight, ExternalLink, Trophy } from "@/components/icons";
import { formatBerlinDate } from "@/lib/time";
import type { PastSeason } from "./series-shared";

/** Archivierte Saisons derselben Reihe: öffnen in der Verwaltung (ohne Rechte dort: öffentliche Seite) */
export default function PastSeasons({ seasons }: { seasons: PastSeason[] }) {
  if (seasons.length === 0) return null;
  return (
    <section aria-label="Vergangene Saisons" className="space-y-3">
      <h2 className="text-base font-extrabold text-fg">Vergangene Saisons</h2>
      <div className="rounded-control overflow-hidden border border-line divide-y divide-line">
        {seasons.map(s => (
          <div key={s.id} className="flex items-center gap-1 pr-2 hover:bg-surface-2 transition-colors">
            <Link href={s.canManage ? `/events/verwalten/reihen/${s.id}` : `/events/series/${s.id}`}
              className="group flex min-h-14 min-w-0 flex-1 items-center gap-3 px-4 py-2.5">
              <Archive className="size-4 shrink-0 text-subtle" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-fg group-hover:text-primary-fg">
                  {s.seasonNumber != null && <span className="mr-1.5 text-xs font-semibold text-primary-fg">Saison {s.seasonNumber}</span>}
                  {s.name}
                </p>
                <p className="text-xs text-subtle">
                  {s.eventCount} {s.eventCount === 1 ? "Termin" : "Termine"}
                  {s.archivedAt && <> · abgeschlossen {formatBerlinDate(s.archivedAt, { day: "2-digit", month: "2-digit", year: "numeric" })}</>}
                </p>
                {s.winners.length > 0 && (
                  <p className="flex items-center gap-1 text-xs text-coin"><Trophy className="size-3 shrink-0" /> <span className="truncate">{s.winners.join(", ")}</span></p>
                )}
              </div>
              {!s.canManage && <ChevronRight className="size-4 shrink-0 text-subtle" />}
            </Link>
            {s.canManage && (
              <Link href={`/events/series/${s.id}`} aria-label={`${s.name} öffentlich ansehen`} title="Öffentlich ansehen"
                className="flex size-10 shrink-0 items-center justify-center rounded-control text-subtle hover:text-fg">
                <ExternalLink className="size-4" />
              </Link>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
