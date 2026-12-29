"use client";
import Link from "next/link";
import { useState } from "react";
import { Medal, Vote } from "@/components/icons";
import PlaceMedal from "@/components/PlaceMedal";
import { formatBerlinDate } from "@/lib/time";
import type { ProfilePlacement } from "@/lib/profile-data";

const PLACE_CLS = [
  "bg-yellow-400/15 text-yellow-300 border-yellow-400/30",
  "bg-slate-300/10 text-slate-200 border-slate-300/25",
  "bg-orange-500/15 text-orange-300 border-orange-400/30",
];
const STEP = 10;

/**
 * "Platzierungen": alle gewerteten Plätze in vergangenen Events (eigenes und fremde Profile).
 * Oben die Bilanz (Gold, Silber, Bronze, gewonnene Abstimmungen), darunter die Liste — filterbar nach Podest.
 * Zählung wie die Medaillen der Rangliste (lib/event-medals.ts → userEventPlace).
 */
export default function ProfilePlacements({ placements, pollWins, isOwn, displayName }: {
  placements: ProfilePlacement[];
  /** Gewonnene Abstimmungen (MVP, Community-Champion) */
  pollWins: number;
  isOwn: boolean; displayName: string;
}) {
  const [onlyPodium, setOnlyPodium] = useState(false);
  const [shown, setShown] = useState(STEP);
  const count = (p: number) => placements.filter(x => x.place === p).length;
  const podium = placements.filter(x => x.place <= 3).length;
  const list = onlyPodium ? placements.filter(x => x.place <= 3) : placements;

  return (
    <section aria-label="Platzierungen" className="space-y-2.5">
      <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest flex items-center gap-1.5">
        <Medal className="w-3.5 h-3.5 text-primary/70" /> Platzierungen
      </h2>
      {(podium > 0 || pollWins > 0) && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl glass px-4 py-3 text-sm text-gray-300">
          {([1, 2, 3] as const).filter(p => count(p) > 0).map(p => (
            <span key={p} className="inline-flex items-center gap-1.5">
              <PlaceMedal place={p} />
              <b className="text-lg font-extrabold tabular-nums text-white">{count(p)}</b> {["Gold", "Silber", "Bronze"][p - 1]}
            </span>
          ))}
          {pollWins > 0 && (
            <span className="inline-flex items-center gap-1.5" title="Als MVP gewählt oder Community-Champion">
              <Vote className="w-4 h-4 text-violet-300" />
              <b className="text-lg font-extrabold tabular-nums text-white">{pollWins}</b> {pollWins === 1 ? "Abstimmung" : "Abstimmungen"} gewonnen
            </span>
          )}
        </div>
      )}
      {placements.length === 0 ? (
        <div className="glass rounded-2xl px-4 py-5 text-center">
          <p className="text-sm text-gray-400">
            {isOwn ? "Noch keine Platzierung. Sobald ein Event mit Wertung abgeschlossen ist, steht dein Platz hier." : `${displayName} hat noch keine Platzierung.`}
          </p>
        </div>
      ) : (
        <>
          <div className="flex gap-1.5" role="group" aria-label="Filter">
            {([[false, `Alle (${placements.length})`], [true, `Nur Podest (${podium})`]] as const).map(([v, label]) => (
              <button key={label} type="button" onClick={() => { setOnlyPodium(v); setShown(STEP); }} aria-pressed={onlyPodium === v}
                className={`min-h-8 rounded-full border px-3 text-xs font-semibold transition-colors ${
                  onlyPodium === v ? "border-primary/40 bg-primary-soft text-primary-fg" : "border-line text-gray-400 hover:text-white"
                }`}>
                {label}
              </button>
            ))}
          </div>

          {list.length === 0 ? (
            <p className="text-sm text-gray-400">Noch kein Podestplatz.</p>
          ) : (
            <div className="glass rounded-2xl overflow-hidden divide-y divide-line">
              {list.slice(0, shown).map(p => (
                <Link key={p.eventId} href={`/tournament/${p.eventId}`}
                  className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-surface-2 transition-colors group">
                  <span className={`shrink-0 min-w-[2.25rem] text-center text-xs font-bold px-1.5 py-0.5 rounded-md border tabular-nums ${PLACE_CLS[p.place - 1] ?? "bg-line text-gray-300 border-line"}`}>
                    {p.place}.
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-white truncate group-hover:text-primary-fg transition-colors">{p.title}</p>
                    <p className="text-xs text-gray-500 truncate">
                      {formatBerlinDate(p.startAt, { day: "2-digit", month: "short", year: "numeric" })}
                      {p.seriesName ? ` · ${p.seriesName}` : p.game ? ` · ${p.game}` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-gray-500 tabular-nums">von {p.total}</span>
                </Link>
              ))}
            </div>
          )}
          {list.length > shown && (
            <button type="button" onClick={() => setShown(n => n + STEP * 2)}
              className="w-full rounded-2xl border border-line py-2 text-xs font-semibold text-gray-400 hover:text-white hover:bg-surface-2">
              Weitere anzeigen ({list.length - shown})
            </button>
          )}
        </>
      )}
    </section>
  );
}
