import TablePointsIcon from "@/components/TablePointsIcon";
import Link from "next/link";
import { BarChart2, ChevronRight } from "@/components/icons";
import SeriesIcon from "@/components/SeriesIcon";
import type { ProfileSeriesEntry } from "@/lib/profile-data";

/** Laufende Reihen, in denen der User mitspielt, mit seinem Tabellenplatz (eigenes und fremde Profile) */
export default function ProfileSeriesSection({ series }: { series: ProfileSeriesEntry[] }) {
  if (series.length === 0) return null;
  return (
    <section aria-label="Laufende Reihen">
      <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-widest flex items-center gap-1.5 mb-3">
        <BarChart2 className="w-3.5 h-3.5" /> Laufende Reihen
      </h2>
      <div className="glass rounded-2xl overflow-hidden divide-y divide-line">
        {series.map(s => (
          <Link key={s.id} href={`/events/series/${s.id}`}
            className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-surface-2 transition-colors group">
            <SeriesIcon name={s.icon} className="w-4 h-4 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-white group-hover:text-primary-fg">{s.name}</span>
              <span className="block text-xs text-gray-500 tabular-nums">
                {s.rank
                  ? <span className="inline-flex items-center gap-1">{s.points.toLocaleString("de-DE")} <TablePointsIcon size={11} /></span>
                  : "noch nicht in der Tabelle"}
              </span>
            </span>
            {s.rank && (
              <span className={`shrink-0 text-xs font-bold tabular-nums ${s.rank <= 3 ? "text-yellow-300" : "text-gray-300"}`}>
                Platz {s.rank}<span className="font-normal text-gray-500"> von {s.size}</span>
              </span>
            )}
            <ChevronRight className="w-3.5 h-3.5 text-gray-600 shrink-0" />
          </Link>
        ))}
      </div>
    </section>
  );
}
