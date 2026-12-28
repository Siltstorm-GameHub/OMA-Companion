// Gemeinsame Ranglisten-Anzeige der Community-Spiele (OMA Blocks).
import Link from "next/link";
import RankedAvatar from "@/components/RankedAvatar";
import { Trophy } from "@/components/icons";
import { Podium } from "@/components/ui/Podium";

export interface LeaderboardEntry {
  userId: string;
  name: string;
  image: string | null;
  /** Rechts in der Zeile, z.B. „12.340 Punkte“. */
  value: string;
  /** Unter dem Namen, z.B. „Level 7“. */
  detail: string;
}

function Row({ row, place, isViewer }: { row: LeaderboardEntry; place: number; isViewer: boolean }) {
  return (
    <li>
      <Link href={`/profile/${row.userId}`} className={`flex min-h-12 items-center gap-3 rounded-control px-2.5 py-1.5 transition-colors ${isViewer ? "bg-primary-soft" : "hover:bg-surface-2"}`}>
        <span className="w-6 shrink-0 text-center text-sm font-bold tabular-nums text-muted">{place}</span>
        <RankedAvatar userId={row.userId} src={row.image} alt="" size={32} className="shrink-0" />
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-sm font-semibold ${isViewer ? "text-primary-fg" : "text-fg"}`}>{row.name}{isViewer && " (du)"}</span>
          <span className="block truncate text-xs text-muted">{row.detail}</span>
        </span>
        <span className="shrink-0 text-right text-sm font-bold tabular-nums text-fg">{row.value}</span>
      </Link>
    </li>
  );
}

/** Rangliste der Community-Spiele (OMA Blocks): Treppchen und darunter die weiteren Plätze. Mit `limit` nur die ersten
 *  Plätze — der Betrachter wird dann zusätzlich unten angehängt, falls er außerhalb steht. */
export default function LeaderboardList({
  rows,
  viewerId,
  limit,
  note,
  emptyText,
  absentText,
}: {
  rows: LeaderboardEntry[];
  viewerId: string;
  limit?: number;
  /** Kurze Erklärung der Sortierung unter der Liste. */
  note: string;
  emptyText: string;
  /** Hinweis unter der Liste, wenn der Betrachter (noch) nicht drinsteht. */
  absentText: string;
}) {
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 p-5 text-center">
        <Trophy className="size-6 text-subtle" />
        <p className="text-sm text-muted">{emptyText}</p>
      </div>
    );
  }

  const viewerIndex = rows.findIndex((r) => r.userId === viewerId);
  const shown = limit ? rows.slice(0, limit) : rows;

  return (
    <div>
      <Podium size="sm" className="mb-2 border-b border-line" entries={shown.slice(0, 3).map((r) => ({ id: r.userId, name: r.name, image: r.image, href: `/profile/${r.userId}`, isMe: r.userId === viewerId, value: r.value }))} />
      <ul>
        {shown.slice(3).map((row, i) => <Row key={row.userId} row={row} place={i + 4} isViewer={row.userId === viewerId} />)}
        {viewerIndex >= shown.length && <><li aria-hidden className="text-center text-xs text-subtle">…</li><Row row={rows[viewerIndex]} place={viewerIndex + 1} isViewer /></>}
      </ul>
      <p className="px-2.5 pt-2 text-xs text-muted">{viewerIndex === -1 && `${absentText} `}{note}</p>
    </div>
  );
}
