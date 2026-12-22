"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Pencil } from "@/components/icons";
import { PLAY_GENRES, PLAY_GENRE_KEYS, type PlayGenre } from "@/lib/games/play-genres";

/** Spielgenres eines Spiels (Kopf der Detailseite). Mods und Admins können sie von Hand zuordnen. */
export default function PlayGenrePanel({ slug, initial, initialManual, isModerator }: {
  slug: string;
  initial: PlayGenre[];
  /** Von Hand gesetzt (sonst aus den Genres abgeleitet) */
  initialManual: boolean;
  isModerator: boolean;
}) {
  const [genres, setGenres] = useState(initial);
  const [manual, setManual] = useState(initialManual);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<PlayGenre[]>(initial);
  const [saving, setSaving] = useState(false);

  async function save(next: PlayGenre[]) {
    setSaving(true);
    try {
      const res = await fetch(`/api/games/${encodeURIComponent(slug)}/play-genres`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ genres: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error ?? "Speichern fehlgeschlagen");
      setGenres(data.playGenres);
      setManual(data.manual);
      setEditing(false);
      toast.success(data.manual ? "Spielgenres gespeichert" : "Spielgenres wieder automatisch");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Speichern fehlgeschlagen");
    } finally {
      setSaving(false);
    }
  }

  const toggle = (g: PlayGenre) => setDraft(d => (d.includes(g) ? d.filter(x => x !== g) : [...d, g]));

  if (editing) {
    return (
      <div className="rounded-control border border-line bg-surface-2 p-3 space-y-2.5">
        <p className="text-xs font-semibold text-fg/85">Spielgenres zuordnen</p>
        <div className="flex flex-wrap gap-1.5">
          {PLAY_GENRE_KEYS.map(g => (
            <button key={g} type="button" onClick={() => toggle(g)} aria-pressed={draft.includes(g)}
              className={`text-xs px-2.5 py-1 rounded-full border transition-colors max-lg:min-h-9 ${
                draft.includes(g) ? "bg-primary/15 border-primary/60 text-primary-fg" : "border-line text-fg/80 hover:border-line-strong"}`}>
              {PLAY_GENRES[g]}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          {manual
            ? <button type="button" onClick={() => save([])} disabled={saving} className="text-xs text-subtle hover:text-fg">Zurück auf automatisch</button>
            : <span className="text-xs text-subtle">Ohne Auswahl bleibt es automatisch.</span>}
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)} disabled={saving}>Abbrechen</Button>
            <Button size="sm" onClick={() => save(draft)} disabled={saving}>Speichern</Button>
          </div>
        </div>
      </div>
    );
  }

  if (genres.length === 0 && !isModerator) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {genres.map(g => (
        <span key={g} className="text-xs px-2 py-0.5 rounded-full bg-primary/10 border border-primary/30 text-primary-fg font-semibold">{PLAY_GENRES[g]}</span>
      ))}
      {genres.length === 0 && <span className="text-xs text-subtle">Noch kein Spielgenre</span>}
      {isModerator && (
        <button type="button" onClick={() => { setDraft(genres); setEditing(true); }}
          className="inline-flex items-center gap-1 text-[11px] text-subtle hover:text-fg px-1 max-lg:min-h-9"
          title={manual ? "Von Hand zugeordnet" : "Automatisch aus den Genres"}>
          <Pencil className="w-3 h-3" /> {genres.length === 0 ? "Zuordnen" : manual ? "Von Hand · ändern" : "Ändern"}
        </button>
      )}
    </div>
  );
}
