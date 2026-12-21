// Aufschlüsselung einer Rang-Punkte-Neuberechnung: je Quelle (Event, Saisonabschluss, OMA Blocks,
// Übernahme vor Reset 1.0) vorher → nachher. Genutzt im Admin-Probelauf und im eigenen Profil.
import type { RecalcDetailLine } from "@/lib/reward-recalc";
import { formatBerlinDate } from "@/lib/time";

const KIND_LABEL: Record<RecalcDetailLine["kind"], string> = {
  event: "Event",
  series: "Reihe",
  blocks: "OMA Blocks",
  legacy: "Vor Reset 1.0",
  rest: "Nicht zuzuordnen",
};

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

export default function RecalcDetailList({ lines }: { lines: RecalcDetailLine[] }) {
  if (lines.length === 0) return <p className="text-xs text-gray-500">Keine Einzelheiten gespeichert.</p>;
  return (
    <ul className="divide-y divide-line text-xs">
      {lines.map((l, i) => {
        const d = l.after - l.before;
        return (
          <li key={i} className="flex items-center gap-2 py-1">
            <span className="w-14 shrink-0 text-gray-500 tabular-nums">
              {l.date ? formatBerlinDate(l.date, { day: "2-digit", month: "short", year: "2-digit" }) : "—"}
            </span>
            <span className="min-w-0 flex-1 truncate text-gray-300" title={`${KIND_LABEL[l.kind]}: ${l.title}`}>
              {l.title}{l.place ? ` · Platz ${l.place}` : ""}
            </span>
            <span className="shrink-0 text-gray-400 tabular-nums">{l.before} → {l.after}</span>
            <span className={`w-10 shrink-0 text-right font-bold tabular-nums ${d < 0 ? "text-red-400" : "text-emerald-400"}`}>{signed(d)}</span>
          </li>
        );
      })}
    </ul>
  );
}
