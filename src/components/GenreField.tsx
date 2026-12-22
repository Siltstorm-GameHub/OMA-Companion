"use client";
import { useEffect, useRef, useState } from "react";
import type { EventGenre } from "@prisma/client";
import AppIcon from "@/components/AppIcon";
import { GENRES } from "@/lib/app-icons";
import { wanderpokalForGenre } from "@/lib/wanderpocal";
import { PLAY_GENRES, type PlayGenre } from "@/lib/games/play-genres";

interface Info { listed: boolean; playGenres: PlayGenre[]; options: EventGenre[]; genre: EventGenre | null }

/**
 * Genre eines Events oder einer Reihe — es bestimmt, für welchen Wanderpokal das Event zählt. Ausgewählt wird
 * es immer hier; steht das Spiel in der Spieleliste, ist der Vorschlag aus dessen Spielgenres vorausgewählt
 * (lib/games/event-genre.ts), wenn er eindeutig ist. Passen mehrere Pokale oder keiner (Action/Adventure,
 * RPG), entscheidet, wer das Event anlegt.
 *
 * `series`: Reihe ohne festes Spiel — dann nur die Wahl „Alle Termine zählen für Community“ oder „Jeder
 * Termin einzeln“ (value null).
 */
export default function GenreField({ game, value, onChange, label, labelCls, iconSize = 28, series = false }: {
  game: string;
  value: string | null;
  onChange: (genre: EventGenre | null) => void;
  label: React.ReactNode;
  labelCls: string;
  iconSize?: number;
  /** Reihe: ohne festes Spiel gibt es nur Community oder „je Termin“ */
  series?: boolean;
}) {
  const name = game.trim();
  const [lookup, setLookup] = useState<{ name: string; info: Info } | null>(null);
  useEffect(() => {
    if (!name) return;
    let cancelled = false;
    const t = setTimeout(() => {
      fetch(`/api/game-genre?name=${encodeURIComponent(name)}`)
        .then(r => (r.ok ? r.json() as Promise<Info> : null))
        .catch(() => null)
        .then(d => { if (!cancelled) setLookup({ name, info: d ?? { listed: false, playGenres: [], options: [], genre: null } }); });
    }, 400);
    return () => { cancelled = true; clearTimeout(t); };
  }, [name]);

  const info = name && lookup?.name === name ? lookup.info : null;

  // Vorschlag vorauswählen, sobald ein (neues) Spiel bekannt ist — eine eigene Auswahl bleibt unangetastet
  const auto = useRef<{ name: string; genre: EventGenre | null } | null>(null);
  useEffect(() => {
    if (!info || auto.current?.name === name) return;
    const prevAuto = auto.current?.genre ?? null;
    auto.current = { name, genre: info.genre };
    if (info.genre && (value === null || value === prevAuto)) onChange(info.genre);
  }, [info, name, value, onChange]);

  const pokal = wanderpokalForGenre(value);

  if (series && !name) {
    const choices: { v: EventGenre | null; title: string; text: string }[] = [
      { v: "community", title: "Alle Termine: Community", text: "Jeder Termin zählt für den Communitystar." },
      { v: null, title: "Jeder Termin einzeln", text: "Der Wanderpokal wird je Termin ausgewählt." },
    ];
    return (
      <div>
        <p className={labelCls}>{label}</p>
        <div className="grid sm:grid-cols-2 gap-2">
          {choices.map(c => {
            const active = (value || null) === c.v;
            return (
              <button key={c.title} type="button" onClick={() => onChange(c.v)}
                className={`text-left rounded-control p-3 border transition-all ${active ? "border-primary/60 bg-primary/10" : "border-line bg-surface-2 hover:border-line-strong"}`}>
                <span className={`block text-sm font-semibold ${active ? "text-primary-fg" : "text-fg/90"}`}>{c.title}</span>
                <span className="block text-xs text-subtle mt-0.5">{c.text}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const hint = !name ? null
    : !info ? "…"
    : !info.listed ? "Spiel nicht in der Spieleliste — bitte auswählen"
    : info.playGenres.length === 0 ? "Spiel hat noch kein Spielgenre — bitte auswählen"
    : info.genre ? `Vorschlag aus den Spielgenres (${info.playGenres.map(g => PLAY_GENRES[g]).join(", ")})`
    : `Spielgenres: ${info.playGenres.map(g => PLAY_GENRES[g]).join(", ")} — bitte auswählen`;

  return (
    <div>
      <p className={labelCls}>{label}{pokal && <span className="font-normal text-subtle"> · zählt für {pokal.title}</span>}</p>
      {hint && <p className="text-xs text-subtle mb-1.5">{hint}</p>}
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
        {GENRES.map(g => {
          const active = value === g.value;
          const fits = !!info?.options.includes(g.value as EventGenre);
          return (
            <button key={g.value} type="button" onClick={() => onChange(active ? null : g.value as EventGenre)}
              title={`Zählt für ${wanderpokalForGenre(g.value)?.title ?? "keinen Pokal"}`}
              className={`relative flex flex-col items-center gap-1.5 rounded-control p-2 border transition-all ${
                active ? "border-primary/60 bg-primary/10" : fits ? "border-primary/30 bg-surface-2 hover:border-primary/60" : "border-line bg-surface-2 hover:border-line-strong"
              }`}>
              {fits && !active && <span className="absolute top-1 right-1 size-1.5 rounded-full bg-primary" aria-label="passt zum Spiel" />}
              <AppIcon kind="genre" name={g.value} size={iconSize} />
              <span className={`text-xs font-medium leading-tight text-center ${active ? "text-primary-fg" : "text-subtle"}`}>{g.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
