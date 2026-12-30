"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import OriginalStamp from "@/components/OriginalStamp";
import { Button } from "@/components/ui/Button";
import type { StockRow } from "@/lib/content/autopilot";
import { SERIES, withKeys, type SeriesId } from "@/lib/content/series";
import type { Suggestion, SuggestionKind } from "@/lib/content/suggestions";
import { applyLooks, type LookKey, type SeriesLooks } from "@/lib/content/styles";
import type { ContentSettings, ContentSlide } from "@/lib/content/types";
import { contentApi, messageOf } from "./api";
import ScaledSeries from "./ScaledSeries";
import SeriesLookDialog from "./SeriesLookDialog";
import StockEditor from "./StockEditor";

const KINDS: { id: SuggestionKind; label: string }[] = [
  { id: "community", label: "Aus der Community" }, { id: "spiele", label: "Aus Spieleshops und Spieleliste" }, { id: "anlass", label: "Anlässe" }, { id: "thema", label: "Passt immer" },
];

export default function IdeaBoard({ suggestions, settings, day, looks }: { suggestions: Suggestion[]; settings: ContentSettings; day: string | null; looks: SeriesLooks }) {
  const router = useRouter();
  const [gone, setGone] = useState<string[]>([]);
  const [editing, setEditing] = useState<StockRow | null>(null);
  const [styling, setStyling] = useState<{ series: SeriesId; lookKey: LookKey; slide: ContentSlide } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function create(key: string, body: Record<string, unknown>) {
    setBusy(key);
    try {
      const { id } = await contentApi<{ id: string }>("", "POST", { ...body, ...(day ? { day } : {}) });
      router.push(`/admin/redaktion/${id}`);
    } catch (err) { toast.error(messageOf(err)); setBusy(null); }
  }
  async function choose(key: string, action: "weg" | "spaeter") {
    setGone(g => [...g, key]);
    const back = () => setGone(g => g.filter(k => k !== key));
    try {
      await contentApi("/ideas", "POST", { key, action });
      toast.success(action === "weg" ? "Vorschlag entfernt" : "Kommt in zwei Wochen wieder", {
        action: { label: "Rückgängig", onClick: () => { contentApi("/ideas", "POST", { key, action: "zurueck" }).then(back, err => toast.error(messageOf(err))); } },
      });
    } catch (err) { back(); toast.error(messageOf(err)); }
  }

  return (
    <div className="space-y-8">
      {KINDS.map(k => {
        const list = suggestions.filter(s => s.kind === k.id && !gone.includes(s.key));
        if (!list.length) return null;
        return (
          <section key={k.id} aria-labelledby={`ideen-${k.id}`} className="space-y-3">
            <h2 id={`ideen-${k.id}`} className="text-lg font-bold text-fg">{k.label}</h2>
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {list.map(s => {
                const def = SERIES.find(x => x.id === s.series)!;
                return (
                  <li key={s.key} className={`flex gap-3 rounded-card border p-3 ${s.original ? "border-primary bg-primary-soft" : "border-line bg-surface"}`}>
                    <ScaledSeries series={s.series} slide={s.slides[0]} format="post" position={{ index: 0, total: s.slides.length }} settings={settings} className="w-28 shrink-0 self-start rounded-control" />
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      <div>
                        {s.original && <OriginalStamp width={128} className="mb-2 text-primary-fg" />}
                        <p className="text-xs text-muted">{def.name} · {s.slides.length === 1 ? "1 Bild" : `${s.slides.length} Bilder`}</p>
                        <h3 className="break-words text-sm font-bold text-fg">{s.title}</h3>
                        <p className="mt-1 text-sm text-muted">{s.why}</p>
                      </div>
                      <div className="mt-auto flex flex-wrap gap-1">
                        <Button size="sm" loading={busy === s.key} disabled={!!busy} onClick={() => create(s.key, { series: s.series, title: s.title, slides: s.slides, caption: s.caption, hashtags: s.hashtags, sourceKey: s.key })} aria-label={`„${s.title}“ übernehmen`}>Übernehmen</Button>
                        {s.stock && <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => setEditing(s.stock!)} aria-label={`Vorlage „${s.title}“ ändern`}>Vorlage ändern</Button>}
                        {!s.stock && <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => setStyling({ series: s.series, lookKey: s.original ? "original" : s.series, slide: s.slides[0] })} aria-label={s.original ? "Design der OMA Originals ändern" : `Design der Serie „${def.name}“ ändern`}>{s.original ? "Design der Originals" : "Design der Serie"}</Button>}
                        <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => choose(s.key, "spaeter")} aria-label={`„${s.title}“ später zeigen`}>Später</Button>
                        <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => choose(s.key, "weg")} aria-label={`„${s.title}“ entfernen`}>Entfernen</Button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      {editing && <StockEditor key={editing.key} row={editing} settings={settings} onClose={() => setEditing(null)} />}
      {styling && <SeriesLookDialog key={styling.lookKey} series={styling.series} lookKey={styling.lookKey} slide={styling.slide} current={looks[styling.lookKey]} settings={settings} onClose={() => setStyling(null)} />}

      <section aria-labelledby="serien" className="space-y-3">
        <div>
          <h2 id="serien" className="text-lg font-bold text-fg">Mit eigenem Inhalt starten</h2>
          <p className="text-sm text-muted">„Design ändern“ legt fest, wie alle Ideen der Serie aussehen, die kein eigenes Design haben.</p>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {SERIES.map(s => {
            const slides = applyLooks(s.id, withKeys(s.start), looks);
            return (
              <li key={s.id} className="flex gap-3 rounded-card border border-line bg-surface p-3">
                <ScaledSeries series={s.id as SeriesId} slide={slides[0]} format="post" position={{ index: 0, total: slides.length }} settings={settings} className="w-28 shrink-0 self-start rounded-control" />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <h3 className="text-sm font-bold text-fg">{s.name}</h3>
                  <p className="text-sm text-muted">{s.about}</p>
                  <div className="mt-auto flex flex-wrap gap-1"><Button size="sm" variant="secondary" loading={busy === s.id} disabled={!!busy} onClick={() => create(s.id, { series: s.id })} aria-label={`Beitrag in „${s.name}“ anlegen`}>Anlegen</Button><Button size="sm" variant="ghost" disabled={!!busy} onClick={() => setStyling({ series: s.id, lookKey: s.id, slide: slides[0] })} aria-label={`Design der Serie „${s.name}“ ändern`}>Design ändern</Button></div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
