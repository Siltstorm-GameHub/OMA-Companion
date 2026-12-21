import Link from "next/link";
import { CalendarDays } from "@/components/icons";
import { formatBerlinDate } from "@/lib/time";
import { placementOf } from "@/lib/event-display";
import RankPointsIcon from "@/components/RankPointsIcon";
import type { RankHistory } from "@/lib/rank-history";
import RecalcDetailList from "@/components/RecalcDetailList";
import { ProfileTabLink } from "./ProfileTabs";

/**
 * "Letzte Events": eine Liste mit Platzierung (ersetzt die getrennten "Turnier-Ergebnisse").
 * Platz 1–3 farbig, sonst "#4", ohne Endplatzierung "dabei", anstehend "angemeldet".
 * Im eigenen Profil zusätzlich: Rang-Punkte je Event und woher die Rang-Punkte insgesamt kommen.
 */
export interface ProfileRecentEventEntry {
  id: string;
  role?: string;
  /** Rang-Punkte aus diesem Event (laut Abschluss) */
  rankPoints?: number;
  /** Platz laut Abschluss (lib/event-medals.ts → userEventPlace); fehlt = aus finalRankingJson */
  place?: number | null;
  event: {
    id: string;
    title: string;
    startAt: Date | string;
    game: string | null;
    status?: string;
    finalRankingJson: string | null;
  };
}

const PLACE_CLS = [
  "bg-yellow-400/15 text-yellow-300 border-yellow-400/30",
  "bg-slate-300/10 text-slate-200 border-slate-300/25",
  "bg-orange-500/15 text-orange-300 border-orange-400/30",
];

const fmtDate = (d: string | Date) => formatBerlinDate(d, { day: "2-digit", month: "short" });

const isUpcoming = (reg: ProfileRecentEventEntry) =>
  !!reg.event.status && reg.event.status !== "finished" && reg.event.status !== "umfrage" && reg.event.status !== "archived" && reg.event.status !== "cancelled";

export default function ProfileRecentEvents({ eventRegs: allRegs, userId, isOwn, rankHistory, hasPlacements }: {
  eventRegs: ProfileRecentEventEntry[]; userId: string; isOwn: boolean; rankHistory?: RankHistory;
  /** Gibt es Platzierungen? Dann Link "Alle Platzierungen" (Reiter Erfolge) */
  hasPlacements?: boolean;
}) {
  // Die nächsten drei anstehenden und die letzten drei vergangenen — der Rest steht unter "Platzierungen"
  const t = (r: ProfileRecentEventEntry) => new Date(r.event.startAt).getTime();
  const eventRegs = [
    ...allRegs.filter(isUpcoming).sort((a, b) => t(a) - t(b)).slice(0, 3),
    ...allRegs.filter(r => !isUpcoming(r)).sort((a, b) => t(b) - t(a)).slice(0, 3),
  ];
  return (
    <section aria-label="Letzte Events">
      <div className="flex items-center justify-between mb-2.5">
        <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest flex items-center gap-1.5">
          <CalendarDays className="w-3.5 h-3.5 text-primary/70" /> Letzte Events
        </h2>
        <span className="flex items-center gap-3">
          {hasPlacements && <ProfileTabLink tab="achievements" className="text-xs text-primary hover:text-primary-fg">Alle Platzierungen →</ProfileTabLink>}
          {isOwn && <Link href="/events?filter=angemeldet" className="text-xs text-primary hover:text-primary-fg">Meine Events →</Link>}
        </span>
      </div>
      {eventRegs.length === 0 ? (
        <div className="glass rounded-2xl px-4 py-5 text-center">
          <p className="text-sm text-gray-400">{isOwn ? "Du warst noch bei keinem Event dabei." : "Noch bei keinem Event dabei."}</p>
          {isOwn && <Link href="/events" className="mt-1 inline-block text-xs text-primary hover:text-primary-fg">Zu den Events →</Link>}
        </div>
      ) : (
        <div className="glass rounded-2xl overflow-hidden divide-y divide-line">
          {eventRegs.map(reg => {
            const place = reg.place !== undefined ? reg.place : placementOf(reg.event.finalRankingJson, userId);
            const upcoming = isUpcoming(reg);
            const badge = place
              ? <span className={`shrink-0 min-w-[2.25rem] text-center text-xs font-bold px-1.5 py-0.5 rounded-md border tabular-nums ${PLACE_CLS[place - 1] ?? "bg-line text-gray-300 border-line"}`}>{place}.</span>
              : <span className="shrink-0 min-w-[2.25rem] text-center text-xs font-medium px-1.5 py-0.5 rounded-md border border-line text-gray-400">
                  {upcoming ? "bald" : reg.role === "spectator" ? "Zusch." : "dabei"}
                </span>;
            return (
              <Link key={reg.id} href={`/tournament/${reg.event.id}`}
                className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-surface-2 transition-colors group">
                {badge}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-white truncate group-hover:text-primary-fg transition-colors">{reg.event.title}</p>
                  <p className="text-xs text-gray-500">
                    {formatBerlinDate(reg.event.startAt, { day: "2-digit", month: "short", year: "numeric" })}
                    {reg.event.game ? ` · ${reg.event.game}` : ""}
                  </p>
                </div>
                {isOwn && !!reg.rankPoints && (
                  <span className="shrink-0 flex items-center gap-0.5 text-xs font-bold text-primary-fg tabular-nums" title="Rang-Punkte aus diesem Event">
                    {reg.rankPoints > 0 ? "+" : ""}{reg.rankPoints}<RankPointsIcon size={12} />
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      )}

      {/* Eigenes Profil: woher die Rang-Punkte kommen */}
      {isOwn && rankHistory && rankHistory.recent.length > 0 && (
        <div className="glass rounded-2xl mt-3 px-3.5 py-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-gray-300 flex items-center gap-1.5"><RankPointsIcon size={13} /> Woher deine Rang-Punkte kommen</p>
            <Link href="/points?waehrung=rang" className="text-xs text-primary hover:text-primary-fg">Alle Buchungen →</Link>
          </div>
          {rankHistory.totals.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {rankHistory.totals.map(t => (
                <span key={t.source} className="text-xs px-2 py-0.5 rounded-full border border-line bg-surface-2 text-gray-300 tabular-nums">
                  {t.label} <span className={t.amount < 0 ? "text-red-400 font-semibold" : "text-primary-fg font-semibold"}>{t.amount > 0 ? "+" : ""}{t.amount}</span>
                </span>
              ))}
            </div>
          )}
          {/* Neuberechnung nach dem festen Belohnungssystem: was sich je Event/Quelle geändert hat */}
          {(rankHistory.recalcRuns ?? []).map(run => (
            <details key={run.appliedAt} className="rounded-lg border border-line bg-surface-2 px-2.5 py-1.5">
              <summary className="cursor-pointer text-xs text-gray-300">
                Neuberechnung am {fmtDate(run.appliedAt)}: {run.before} → {run.after}{" "}
                <span className={run.after < run.before ? "text-red-400 font-semibold" : "text-primary-fg font-semibold"}>
                  ({run.after - run.before > 0 ? "+" : ""}{run.after - run.before})
                </span>
                <span className="text-gray-500"> · Details</span>
              </summary>
              <p className="mt-1.5 text-[11px] text-gray-500">
                Seit dem neuen Belohnungssystem gelten feste Rang-Punkte (10…1 für Platz 1–10, 1 fürs Mitmachen ohne Sieger).
                Rang-Punkte aus übertragenen Tabellenpunkten und für die Endplatzierung einer Reihe gibt es nicht mehr.
                Rang-Punkte, die keinem Termin zuzuordnen sind, sind weggefallen.
              </p>
              <div className="mt-1"><RecalcDetailList lines={run.lines} /></div>
            </details>
          ))}
          <ul className="divide-y divide-line text-xs">
            {rankHistory.recent.map(t => (
              <li key={t.id} className="flex items-center gap-2 py-1.5">
                <span className="w-14 shrink-0 text-gray-500 tabular-nums">{fmtDate(t.createdAt)}</span>
                <span className="min-w-0 flex-1 truncate text-gray-300">{t.label}</span>
                <span className={`shrink-0 font-bold tabular-nums ${t.amount < 0 ? "text-red-400" : "text-primary-fg"}`}>{t.amount > 0 ? "+" : ""}{t.amount}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
