"use client";
import { useEffect, useState } from "react";
import { Loader2 } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { isGameCoverUrl } from "@/lib/game-cover-url";
import type { ComposePrefill } from "../compose";

interface FeedItem { id: string | number; name: string; discountPercent?: number; price?: string; headerImage?: string; url: string }
type FeedKey = "steamSales" | "steamReleases" | "xboxDeals" | "gamePassNew" | "gamePassLeaving";

const TABS: { key: FeedKey; label: string }[] = [
  { key: "steamSales", label: "Steam-Angebote" },
  { key: "steamReleases", label: "Neu auf Steam" },
  { key: "xboxDeals", label: "Xbox-Angebote" },
  { key: "gamePassNew", label: "Neu im Game Pass" },
  { key: "gamePassLeaving", label: "Bald nicht mehr im Game Pass" },
];

/** Vorbelegung für einen Beitrag zu einem Spiel; der Link wird beim Absenden angehängt, falls er im Text fehlt. */
function prefillFor(tab: FeedKey, s: FeedItem): ComposePrefill {
  const discount = s.discountPercent ? ` (-${s.discountPercent}%)` : "";
  const off = s.discountPercent ? ` mit -${s.discountPercent}%${s.price ? ` für ${s.price}` : ""}` : "";
  const [title, line] = ({
    steamSales: [`${s.name} im Steam-Sale${discount}`, `${s.name} ist gerade im Steam-Sale${off}.`],
    steamReleases: [`Neu auf Steam: ${s.name}`, `${s.name} ist neu auf Steam erschienen.`],
    xboxDeals: [`${s.name} im Xbox-Angebot${discount}`, `${s.name} ist gerade im Xbox Store reduziert${off}.`],
    gamePassNew: [`Neu im Game Pass: ${s.name}`, `${s.name} ist jetzt im Xbox Game Pass verfügbar.`],
    gamePassLeaving: [`Bald weg aus dem Game Pass: ${s.name}`, `${s.name} verlässt bald den Xbox Game Pass. Jetzt noch spielen!`],
  } satisfies Record<FeedKey, [string, string]>)[tab];
  return {
    title, body: `${line}\n\n${s.url}`, link: s.url, linkLabel: s.name,
    // Cover des Spiels als Bild vorschlagen (nur bekannte Cover-Hosts)
    imageUrl: isGameCoverUrl(s.headerImage) ? s.headerImage : undefined,
  };
}

export default function GameTipsPicker({ onPick }: { onPick: (prefill: ComposePrefill) => void }) {
  const [lists, setLists] = useState<Partial<Record<FeedKey, FeedItem[]>> | null>(null);
  const [tab, setTab] = useState<FeedKey>("steamSales");
  useEffect(() => {
    let cancelled = false;
    fetch("/api/community-jobs/game-tips").then(r => (r.ok ? r.json() : {})).catch(() => ({})).then(d => { if (!cancelled) setLists(d); });
    return () => { cancelled = true; };
  }, []);

  if (!lists) return <div className="flex justify-center py-10"><Loader2 className="size-5 animate-spin text-primary" /></div>;
  const available = TABS.filter(t => (lists[t.key]?.length ?? 0) > 0);
  if (available.length === 0) return <p className="text-sm text-muted">Gerade sind keine Angebote abrufbar. Versuch es später noch einmal.</p>;
  const active = available.find(t => t.key === tab) ?? available[0];

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">Such dir ein Spiel aus, Text, Link und Bild sind dann schon im Beitrag.</p>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quelle">
        {available.map(t => (
          <button key={t.key} type="button" aria-pressed={t.key === active.key} onClick={() => setTab(t.key)}
            className={`min-h-9 rounded-full border px-3 text-xs font-semibold transition-colors ${
              t.key === active.key ? "border-primary/40 bg-primary-soft text-primary-fg" : "border-line bg-surface text-muted hover:border-line-strong hover:text-fg"
            }`}>{t.label}</button>
        ))}
      </div>
      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {lists[active.key]!.map(s => (
          <li key={s.id} className="flex min-w-0 flex-col overflow-hidden rounded-control border border-line bg-surface-2">
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="block transition-opacity hover:opacity-90">
              <span className="relative block aspect-[460/215] bg-surface-3">
                {s.headerImage && (
                  // eslint-disable-next-line @next/next/no-img-element -- Store-Cover (Steam/Microsoft), beliebiger Host
                  <img src={s.headerImage} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
                )}
                {!!s.discountPercent && <span className="absolute right-1.5 top-1.5 rounded-md bg-emerald-400 px-1.5 py-0.5 text-xs font-bold text-emerald-950">-{s.discountPercent}%</span>}
              </span>
              <span className="block truncate px-2.5 pt-2 text-xs font-semibold text-fg">{s.name}</span>
              {s.price && <span className="block px-2.5 text-xs text-subtle">{s.price}</span>}
            </a>
            <div className="mt-auto p-2.5"><Button size="sm" variant="secondary" className="w-full" onClick={() => onPick(prefillFor(active.key, s))}>Beitrag dazu</Button></div>
          </li>
        ))}
      </ul>
    </div>
  );
}
