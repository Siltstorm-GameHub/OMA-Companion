"use client";

import { useEffect, useState } from "react";
import { Check, Loader2 } from "@/components/icons";
import { EVENT_COVER_PRESETS } from "@/lib/event-cover-presets";
import { getGameCoverUrl } from "@/lib/game-cover";

/**
 * Unter dem Spiel-Feld: zeigt, welches Spiel-Cover gefunden wurde, und bietet die eigenen Cover-Vorlagen
 * an — von selbst, wenn kein Cover gefunden wurde (z.B. Browsergame, Spieleabend ohne echtes Spiel),
 * sonst per "Passt nicht?". Die Auswahl landet im Event-/Reihen-Bild (coverImageUrl), das vor dem
 * Spiel-Cover greift.
 */
export default function GameCoverPresetHint({
  game, cover, onPickCover,
}: {
  game: string;
  /** Aktuelles eigenes Bild (Vorlage, Upload oder URL) */
  cover: string;
  onPickCover: (url: string) => void;
}) {
  const name = game.trim();
  const [found, setFound] = useState<{ name: string; url: string | null } | null>(null);
  const [open, setOpen] = useState(false);

  // Bekannte Spiele sofort, alles andere per Live-Suche (Spieleliste, Steam, IGDB)
  const staticUrl = name ? getGameCoverUrl(name) : null;

  useEffect(() => {
    if (!name || staticUrl) return;
    let cancelled = false;
    const t = setTimeout(() => {
      fetch(`/api/game-cover?name=${encodeURIComponent(name)}`)
        .then(r => (r.ok ? r.json() as Promise<{ url: string | null }> : { url: null }))
        .catch(() => ({ url: null }))
        .then(d => { if (!cancelled) setFound({ name, url: d.url }); });
    }, 500);
    return () => { cancelled = true; clearTimeout(t); };
  }, [name, staticUrl]);

  if (!name) return null;
  const loading = !staticUrl && found?.name !== name;
  const coverUrl = staticUrl ?? (loading ? null : found?.url ?? null);
  const ownCover = cover.trim();
  const activePreset = EVENT_COVER_PRESETS.find(p => p.url === ownCover);
  // Kein Spiel-Cover und noch kein eigenes Bild → Vorlagen gleich zeigen
  const showPresets = open || (!loading && !coverUrl && !ownCover);

  return (
    <div className="mt-2 space-y-2">
      <div className="flex items-center gap-2 text-xs text-muted">
        {loading ? (
          <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Suche Spiel-Cover …</>
        ) : ownCover ? (
          <span>
            {activePreset ? <>Vorlage „{activePreset.label}“ wird als Bild genutzt.</> : <>Eigenes Bild wird genutzt.</>}{" "}
            <button type="button" onClick={() => onPickCover("")} className="text-primary-fg hover:text-fg underline-offset-2 hover:underline">
              {coverUrl ? "Stattdessen Spiel-Cover" : "Entfernen"}
            </button>
          </span>
        ) : coverUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={coverUrl} alt="" className="h-8 w-14 rounded object-cover border border-line" />
            <span>Spiel-Cover gefunden.</span>
            <button type="button" onClick={() => setOpen(o => !o)} className="text-primary-fg hover:text-fg underline-offset-2 hover:underline">
              {open ? "Vorlagen ausblenden" : "Passt nicht? Vorlage wählen"}
            </button>
          </>
        ) : (
          <span>Kein Spiel-Cover gefunden — wähle eine unserer Vorlagen:</span>
        )}
      </div>

      {showPresets && !loading && (
        <div className="flex gap-2 overflow-x-auto pb-1 snap-x">
          {EVENT_COVER_PRESETS.map(p => {
            const active = p.url === ownCover;
            return (
              <button key={p.id} type="button" title={p.label}
                onClick={() => { onPickCover(p.url); setOpen(false); }}
                className={`relative shrink-0 snap-start w-28 rounded-lg overflow-hidden border-2 transition-colors ${active ? "border-primary" : "border-transparent hover:border-line"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt="" className="w-full aspect-[1200/630] object-cover" loading="lazy" />
                <span className="block truncate px-1 py-0.5 text-[10px] text-fg/80 bg-surface-2">{p.label}</span>
                {active && <Check className="absolute top-1 right-1 w-4 h-4 text-primary-fg drop-shadow" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
