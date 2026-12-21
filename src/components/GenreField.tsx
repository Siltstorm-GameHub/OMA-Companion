"use client";
import { useEffect, useState } from "react";
import type { EventGenre } from "@prisma/client";
import AppIcon from "@/components/AppIcon";
import { GENRES, genreMeta } from "@/lib/app-icons";

/**
 * Genre eines Events oder einer Reihe. Steht das Spiel in der Spieleliste, gilt dessen Genre (der Server
 * setzt es beim Speichern, lib/games/event-genre-server.ts) — dann gibt es nur die Anzeige. Die Auswahl
 * erscheint nur für Spiele, die nicht in der Liste stehen.
 */
export default function GenreField({ game, value, onChange, label, labelCls, iconSize = 28, allowWithoutGame = false }: {
  game: string;
  value: string | null;
  onChange: (genre: EventGenre | null) => void;
  label: React.ReactNode;
  labelCls: string;
  iconSize?: number;
  /** Ohne Spiel trotzdem die Auswahl zeigen (Reihe mit verschiedenen Spielen) */
  allowWithoutGame?: boolean;
}) {
  const name = game.trim();
  const [lookup, setLookup] = useState<{ name: string; genre: EventGenre | null } | null>(null);
  useEffect(() => {
    if (!name) return;
    let cancelled = false;
    const t = setTimeout(() => {
      fetch(`/api/game-genre?name=${encodeURIComponent(name)}`)
        .then(r => (r.ok ? r.json() as Promise<{ genre: EventGenre | null }> : { genre: null }))
        .catch(() => ({ genre: null }))
        .then(d => { if (!cancelled) setLookup({ name, genre: d.genre }); });
    }, 400);
    return () => { cancelled = true; clearTimeout(t); };
  }, [name]);

  const picker = (hint: string | null) => (
    <div>
      <p className={labelCls}>{label}{hint && <span className="font-normal text-subtle"> · {hint}</span>}</p>
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {GENRES.map(g => (
          <button key={g.value} type="button" onClick={() => onChange(value === g.value ? null : g.value as EventGenre)}
            className={`flex flex-col items-center gap-1.5 rounded-control p-2 border transition-all ${
              value === g.value ? "border-primary/60 bg-primary/10" : "border-line bg-surface-2 hover:border-line-strong"
            }`}>
            <AppIcon kind="genre" name={g.value} size={iconSize} />
            <span className={`text-xs font-medium leading-tight text-center ${value === g.value ? "text-primary-fg" : "text-subtle"}`}>{g.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
  if (!name) return allowWithoutGame ? picker(null) : null;
  const current = lookup?.name === name ? lookup : null;
  if (!current) return null; // Suche läuft noch
  const listed = current.genre ? genreMeta(current.genre) : null;
  if (listed) {
    return (
      <div>
        <p className={labelCls}>{label}</p>
        <p className="flex items-center gap-2 text-sm text-fg/90">
          <AppIcon kind="genre" name={listed.value} size={20} /> {listed.label}
          <span className="text-xs text-subtle">· aus der Spieleliste</span>
        </p>
      </div>
    );
  }
  return picker("Spiel nicht in der Spieleliste");
}
