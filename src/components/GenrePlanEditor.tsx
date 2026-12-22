"use client";

// Genre-Plan der Spielwahl (lib/game-vote/genre-plan.ts): je Termin, aus welchen Spielgenres die Spiele zur Wahl
// stehen dürfen, und — wenn das nicht schon eindeutig ist — für welchen Wanderpokal der Termin zählt.
// Wird im Assistenten (neue Reihe) und in der Reihen-Verwaltung (Reiter „Allgemein“ → Spielwahl) benutzt.

import { useState } from "react";
import type { EventGenre } from "@prisma/client";
import { GENRES } from "@/lib/app-icons";
import { PLAY_GENRES, PLAY_GENRE_KEYS, type PlayGenre } from "@/lib/games/play-genres";
import { eventGenreOptions } from "@/lib/games/event-genre";
import { wanderpokalForGenre } from "@/lib/wanderpocal";
import { fixedPokal, planDayKey, type GenrePlan, type GenrePlanEntry } from "@/lib/game-vote/genre-plan";

export interface PlanTerm { startAt: string; label?: string | null }

const fmtDay = (iso: string) =>
  new Date(iso).toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", year: "2-digit", timeZone: "Europe/Berlin" });

const chip = (active: boolean) =>
  `rounded-full border px-2.5 py-1 text-xs transition-colors ${active
    ? "border-accent bg-accent/15 text-fg"
    : "border-line bg-surface text-muted hover:text-fg"}`;

export default function GenrePlanEditor({ terms, value, onChange, seriesGenre }: {
  terms: PlanTerm[];
  value: GenrePlan;
  onChange: (plan: GenrePlan) => void;
  /** Reihe zählt für alle Termine zu einem Pokal (z. B. Community) — dann nur die Genre-Auswahl */
  seriesGenre?: EventGenre | null;
}) {
  const [open, setOpen] = useState<string | null>(null);
  if (terms.length === 0) {
    return <p className="text-xs text-subtle">Sobald der Ablauf der Reihe feststeht, kannst du hier je Termin die Genres festlegen.</p>;
  }

  const update = (day: string, entry: GenrePlanEntry) => {
    const next = { ...value };
    if (entry.genres.length === 0 && !entry.pokal) delete next[day];
    else next[day] = entry;
    onChange(next);
  };

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted max-w-2xl">
        Leg je Termin fest, aus welchen Genres die Spiele kommen dürfen. Nur Spiele dieser Genres werden Kandidaten, und Mitglieder
        können nur solche vorschlagen. Ohne Auswahl ist jedes Genre erlaubt. Bei einem Genre steht der Wanderpokal direkt fest, bei
        mehreren entscheidet das Siegerspiel (oder du legst ihn hier fest).
      </p>
      <ul className="divide-y divide-line rounded-control border border-line">
        {terms.map(t => {
          const day = planDayKey(t.startAt);
          const entry = value[day] ?? { genres: [], pokal: null };
          const auto = fixedPokal({ genres: entry.genres, pokal: null });
          const pokal = seriesGenre ?? entry.pokal ?? auto;
          const pokalName = pokal ? wanderpokalForGenre(pokal)?.title ?? null : null;
          const isOpen = open === day;
          // Nur Genres ohne eigenen Pokal (Action/Adventure, RPG): Pokal muss bei der Einrichtung feststehen
          const mustPick = !seriesGenre && entry.genres.length > 0 && eventGenreOptions(entry.genres).length === 0;
          const summary = entry.genres.length
            ? entry.genres.map(g => PLAY_GENRES[g]).join(", ")
            : "Alle Genres";
          return (
            <li key={day} className="p-2.5">
              <button type="button" onClick={() => setOpen(isOpen ? null : day)}
                className="flex w-full items-center gap-2 text-left text-sm" aria-expanded={isOpen}>
                <span className="w-28 shrink-0 text-fg">{fmtDay(t.startAt)}</span>
                <span className="min-w-0 flex-1 truncate text-muted">{t.label ? `${t.label} · ` : ""}{summary}</span>
                <span className={`shrink-0 text-xs ${!pokalName && mustPick ? "text-warning" : "text-subtle"}`}>
                  {pokalName ? `🏆 ${pokalName}` : mustPick ? "Pokal festlegen!" : "Siegerspiel entscheidet"}
                </span>
                <span className="shrink-0 text-subtle" aria-hidden>{isOpen ? "▴" : "▾"}</span>
              </button>
              {isOpen && (
                <div className="mt-2.5 space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {PLAY_GENRE_KEYS.map(g => {
                      const active = entry.genres.includes(g);
                      return (
                        <button key={g} type="button" className={chip(active)} aria-pressed={active}
                          onClick={() => {
                            const genres: PlayGenre[] = active ? entry.genres.filter(x => x !== g) : [...entry.genres, g];
                            update(day, { genres, pokal: entry.pokal });
                          }}>
                          {PLAY_GENRES[g]}
                        </button>
                      );
                    })}
                  </div>
                  {seriesGenre ? (
                    <p className="text-xs text-subtle">Wanderpokal: kommt aus der Reihe ({pokalName}).</p>
                  ) : auto ? (
                    <p className="text-xs text-subtle">Wanderpokal steht fest: {wanderpokalForGenre(auto)?.title}.</p>
                  ) : (
                    <div className="space-y-1.5">
                      <p className={`text-xs ${mustPick && !entry.pokal ? "text-warning" : "text-muted"}`}>
                        {mustPick
                          ? "Für diese Genres gibt es keinen eigenen Wanderpokal — leg fest, wofür der Termin zählt:"
                          : "Wanderpokal:"}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {!mustPick && (
                          <button type="button" className={chip(!entry.pokal)} aria-pressed={!entry.pokal}
                            onClick={() => update(day, { genres: entry.genres, pokal: null })}>
                            Siegerspiel entscheidet
                          </button>
                        )}
                        {GENRES.map(g => (
                          <button key={g.value} type="button" className={chip(entry.pokal === g.value)} aria-pressed={entry.pokal === g.value}
                            onClick={() => update(day, { genres: entry.genres, pokal: g.value })}>
                            {g.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
