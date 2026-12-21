import Link from "next/link";
import { TEAM_TABLE_PARTICIPATION, TEAM_TABLE_PLACE_POINTS, type TeamTableRow } from "@/lib/series-team-table";

/** Team-Tabelle einer Reihe (lib/series-team-table.ts) — Reiter "Teams" auf der Reihenseite. */
export default function SeriesTeamTable({ rows, terms, mySquadIds }: { rows: TeamTableRow[]; terms: number; mySquadIds: Set<string> }) {
  const points = TEAM_TABLE_PLACE_POINTS.map((p, i) => `${i + 1}. Platz ${p}`).join(" · ");
  return (
    <div className="space-y-2">
      <p className="text-xs text-subtle">
        {terms} {terms === 1 ? "Termin" : "Termine"} mit Teams ausgewertet · {points} · sonst {TEAM_TABLE_PARTICIPATION} fürs Mitmachen
      </p>
      {rows.length === 0 ? (
        <div className="rounded-card border border-dashed border-line-strong px-4 py-6 text-center text-sm text-muted">Noch keine Team-Ergebnisse</div>
      ) : (
        <div className="overflow-x-auto rounded-card border border-line bg-surface">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-subtle border-b border-line">
                <th className="px-3 py-2 w-10">#</th>
                <th className="px-3 py-2">Team</th>
                <th className="px-3 py-2 text-right">Punkte</th>
                <th className="px-3 py-2 text-right">Siege</th>
                <th className="px-3 py-2 text-right hidden sm:table-cell">Podest</th>
                <th className="px-3 py-2 text-right">Termine</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const mine = !!r.squadId && mySquadIds.has(r.squadId);
                return (
                  <tr key={r.key} className={`border-b border-line last:border-0 ${mine ? "bg-primary-soft" : ""}`}>
                    <td className="px-3 py-2 tabular-nums text-muted">{i + 1}</td>
                    <td className="px-3 py-2 font-semibold text-fg">
                      {r.squadId ? <Link href={`/teams/${r.squadId}`} className="hover:underline">{r.name}</Link> : r.name}
                      {mine && <span className="ml-1 text-xs text-primary-fg">(dein Team)</span>}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums font-bold">{r.points}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{r.wins}</td>
                    <td className="px-3 py-2 text-right tabular-nums hidden sm:table-cell">{r.podiums}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{r.played}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
