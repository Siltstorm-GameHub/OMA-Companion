"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Crown, Loader2, Sparkles, Trash2 } from "@/components/icons";
import { ThemeEditor } from "./ThemeEditor";
import { DEFAULT_THEME, THEME_PRESETS, type OverlayTheme } from "./theme";

type LookData = { theme: OverlayTheme | null; seriesTheme: OverlayTheme | null; seriesName: string | null; original: boolean };

/**
 * Overlay-Look eines Events oder einer Eventreihe festlegen (components/overlay/eventLook.ts). Speichert
 * eigenständig (eigener Knopf), unabhängig vom restlichen Formular der Seite.
 */
export default function OverlayLookCard({ eventId, seriesId }: { eventId?: string; seriesId?: string }) {
  const query = eventId ? `eventId=${encodeURIComponent(eventId)}` : `seriesId=${encodeURIComponent(seriesId ?? "")}`;
  const [data, setData] = useState<LookData | null>(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState<OverlayTheme | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/admin/overlay-look?${query}`)
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then((d: LookData) => { if (!cancelled) { setData(d); setDraft(d.theme); } })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [query]);

  async function save(theme: OverlayTheme | null) {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/overlay-look", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...(eventId ? { eventId } : { seriesId }), theme }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "Speichern fehlgeschlagen");
      setData(d => d && { ...d, theme });
      setDraft(theme);
      toast.success(theme ? "Overlay-Look gespeichert" : "Overlay-Look entfernt");
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : "Speichern fehlgeschlagen");
    } finally {
      setSaving(false);
    }
  }

  const title = "text-xs font-semibold text-gray-400 uppercase tracking-wide";
  if (failed) return null;
  if (!data) {
    return <div className="glass rounded-2xl p-5 flex items-center gap-2 text-sm text-gray-500"><Loader2 className="w-4 h-4 animate-spin" /> Overlay-Look wird geladen …</div>;
  }

  const kind = eventId ? "dieses Event" : "Termine dieser Reihe";
  const dirty = JSON.stringify(draft) !== JSON.stringify(data.theme);
  const inherited = !draft && data.seriesTheme;

  return (
    <div className="space-y-4">
      <div className="glass rounded-2xl p-5">
        <h2 className={`${title} flex items-center gap-1.5`}><Sparkles className="w-3.5 h-3.5" /> Overlay-Look</h2>
        <p className="text-sm text-gray-300 mt-2">
          Wer {kind} mit dem OMA-Overlay streamt, bekommt diesen Stil und diese Farben – so passen alle Streams zum Event.
        </p>
        {data.original ? (
          <p className="flex items-start gap-1.5 text-xs text-amber-200/90 mt-2">
            <Crown className="w-3.5 h-3.5 mt-px shrink-0" />
            OMA Original: Der Look ist für alle Streamer verbindlich.
          </p>
        ) : (
          <p className="text-xs text-gray-500 mt-2">
            Für Streamer ist der Look ein Vorschlag: Sie übernehmen ihn ganz, nur die Farben oder bleiben bei ihrem Stil. Bei OMA Originals ist er verbindlich.
          </p>
        )}

        {inherited && (
          <p className="text-sm text-gray-300 mt-3">
            Von der Reihe {data.seriesName ? `„${data.seriesName}“` : ""} übernommen: <span className="text-teal-200 font-medium">{THEME_PRESETS[data.seriesTheme!.preset].label}</span>
          </p>
        )}

        {!draft && (
          <button
            type="button"
            onClick={() => setDraft(data.seriesTheme ?? { ...DEFAULT_THEME })}
            className="mt-3 text-sm px-3 py-2 rounded-lg border border-teal-500/40 text-teal-200 hover:bg-teal-500/10 transition-all"
          >
            {inherited ? "Eigenen Look für dieses Event" : "Look festlegen"}
          </button>
        )}
      </div>

      {draft && (
        <>
          <ThemeEditor value={draft} onChange={setDraft} previewHint="So sehen die Overlays der Streamer aus" originals={data.original} />
          <div className="glass rounded-2xl p-4 flex flex-wrap items-center gap-2 sticky bottom-3 z-10">
            <button
              type="button"
              disabled={saving || !dirty}
              onClick={() => save(draft)}
              className="text-sm px-4 py-2 rounded-lg bg-teal-500/20 border border-teal-500/50 text-teal-100 hover:bg-teal-500/30 disabled:opacity-40 transition-all"
            >
              {saving ? "Speichert …" : dirty ? "Look speichern" : "Gespeichert"}
            </button>
            {dirty && (
              <button type="button" onClick={() => setDraft(data.theme)} className="text-sm px-3 py-2 text-gray-400 hover:text-gray-200">
                Verwerfen
              </button>
            )}
            <span className="grow" />
            <button
              type="button"
              disabled={saving}
              onClick={() => (data.theme ? save(null) : setDraft(null))}
              className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg border border-white/[0.08] text-gray-400 hover:text-red-300 transition-all"
            >
              <Trash2 className="w-3.5 h-3.5" /> {eventId && data.seriesTheme ? "Wieder den Look der Reihe nutzen" : "Keinen Look vorgeben"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
