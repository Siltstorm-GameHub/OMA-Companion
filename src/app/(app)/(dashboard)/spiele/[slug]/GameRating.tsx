"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { StarRatingInput } from "@/components/games/StarRating";
import { ChevronDown } from "@/components/icons";
import { MIN_RATINGS_FOR_AVERAGE, averageRating, formatRating } from "@/lib/games/rating";

/** Bewertung in einer Zeile: Schnitt der Community und die eigenen Sterne, Verteilung zum Aufklappen */
export default function GameRating({ slug, sum, count, initialMine, initialDistribution, canRate }: {
  slug: string; sum: number; count: number; initialMine: number | null;
  initialDistribution: { stars: number; count: number }[];
  canRate: boolean;
}) {
  const router = useRouter();
  const [stats, setStats] = useState({ sum, count });
  const [mine, setMine] = useState(initialMine);
  const [distribution, setDistribution] = useState(initialDistribution);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function rate(rating: number | null) {
    const before = { mine, distribution };
    setMine(rating);
    setDistribution(d => d.map(row => ({ stars: row.stars, count: row.count - (row.stars === mine ? 1 : 0) + (row.stars === rating ? 1 : 0) })));
    setBusy(true);
    try {
      const res = await fetch(`/api/games/${encodeURIComponent(slug)}/reaction`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rating }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Speichern fehlgeschlagen");
      setStats(s => ({ sum: data.ratingSum ?? s.sum, count: data.ratingCount ?? s.count }));
      toast.success(rating ? "Bewertung gespeichert" : "Bewertung entfernt");
      router.refresh();
    } catch (err) {
      setMine(before.mine);
      setDistribution(before.distribution);
      toast.error(err instanceof Error ? err.message : "Speichern fehlgeschlagen");
    } finally {
      setBusy(false);
    }
  }

  const avg = averageRating(stats.sum, stats.count);
  const enough = avg !== null && stats.count >= MIN_RATINGS_FOR_AVERAGE;
  const max = Math.max(1, ...distribution.map(d => d.count));
  return (
    <section aria-label="Bewertung" className="rounded-2xl border border-line bg-surface p-4 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} disabled={stats.count === 0} className="flex min-h-11 items-center gap-3 text-left">
          <span className="font-display text-3xl font-extrabold tabular-nums text-fg">{enough ? formatRating(avg) : "–"}</span>
          <span>
            <span className="block text-sm font-bold text-fg">Community</span>
            <span className="flex items-center gap-1 text-xs text-muted">
              {stats.count === 0 ? "Noch keine Bewertung" : `${stats.count} ${stats.count === 1 ? "Bewertung" : "Bewertungen"}`}
              {stats.count > 0 && <ChevronDown className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} />}
            </span>
          </span>
        </button>
        {canRate && (
          <div className="grid gap-0.5 text-xs text-muted">
            <span>{mine ? "Deine Sterne" : "Wie findest du es?"}</span>
            <StarRatingInput value={mine} onChange={rate} disabled={busy} size="md" />
          </div>
        )}
      </div>
      {open && stats.count > 0 && (
        <div className="mt-3 space-y-1.5">
          {distribution.map(d => (
            <div key={d.stars} className="flex items-center gap-2.5 text-xs tabular-nums text-muted">
              <span className="w-2 text-right" aria-label={`${d.stars} Sterne`}>{d.stars}</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-warning" style={{ width: `${(d.count / max) * 100}%` }} /></span>
              <span className="w-4">{d.count}</span>
            </div>
          ))}
          {!enough && <p className="text-xs text-muted">Noch zu wenige Bewertungen für einen Schnitt.</p>}
        </div>
      )}
    </section>
  );
}
