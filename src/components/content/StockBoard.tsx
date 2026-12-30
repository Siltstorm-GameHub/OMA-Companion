"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import type { StockState } from "@/lib/content/autopilot";
import { OUTRO, type SeriesId } from "@/lib/content/series";
import { seriesById, type ContentSettings, type ContentSlide } from "@/lib/content/types";
import { contentApi, messageOf } from "./api";
import ScaledSeries from "./ScaledSeries";

export interface StockRow { key: string; hash: string; series: SeriesId; title: string; caption: string; slides: ContentSlide[]; state: StockState; planned: boolean; occasion: string | null }
const VIEWS: { id: StockState; label: string }[] = [{ id: "neu", label: "Neu" }, { id: "frei", label: "Freigegeben" }, { id: "gestrichen", label: "Gestrichen" }];
const OCCASION = "anlaesse";

/** Textvorrat des Autopiloten: neue Themen gesammelt freigeben, einzelne streichen. Gezeigt wird immer eine Serie. */
export default function StockBoard({ rows, settings }: { rows: StockRow[]; settings: ContentSettings }) {
  const router = useRouter();
  const count = (s: StockState) => rows.filter(r => r.state === s).length;
  const [view, setView] = useState<StockState>(count("neu") ? "neu" : "frei");
  const [tab, setTab] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const inView = rows.filter(r => r.state === view);
  const tabOf = (r: StockRow) => (r.occasion ? OCCASION : r.series);
  const tabs = [...new Set(rows.map(tabOf))].map(id => ({ id, label: id === OCCASION ? "Anlässe" : seriesById(id)!.name, n: inView.filter(r => tabOf(r) === id).length })).filter(t => t.n > 0);
  const current = tabs.find(t => t.id === tab) ?? tabs[0];
  const list = current ? inView.filter(r => tabOf(r) === current.id) : [];

  async function decide(what: string, items: StockRow[], ok: boolean, undo?: boolean) {
    setBusy(what);
    try {
      await contentApi("/stock", "POST", { items: items.map(({ key, hash }) => ({ key, hash })), ok });
      const one = items[0];
      toast.success(items.length > 1 ? `${items.length} Themen freigegeben` : `„${one.title}“ ${ok ? "freigegeben" : "gestrichen"}`,
        !ok && !undo ? { action: { label: "Doch freigeben", onClick: () => { void decide(one.key, [one], true, true); } } } : undefined);
      router.refresh();
    } catch (err) { toast.error(messageOf(err)); }
    finally { setBusy(null); }
  }

  const chip = (on: boolean) => `min-h-11 shrink-0 rounded-control border px-3 text-sm font-semibold ${on ? "border-primary bg-primary text-primary-ink" : "border-line bg-surface-2 text-muted hover:text-fg"}`;
  return (
    <section aria-labelledby="vorrat" className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 id="vorrat" className="text-lg font-bold text-fg">Textvorrat</h2>
          <p className="text-sm text-muted">Streiche, was nicht zu euch passt, und gib den Rest gesammelt frei. Nur Freigegebenes wird gepostet.</p>
        </div>
        {view === "neu" && inView.length > 0 && <Button size="lg" loading={busy === "alle"} disabled={!!busy} onClick={() => decide("alle", inView, true)}>{inView.length === 1 ? "Freigeben" : `Alle ${inView.length} freigeben`}</Button>}
      </div>
      <div role="group" aria-label="Stand" className="flex flex-wrap gap-2">{VIEWS.map(v => <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => setView(v.id)} className={chip(view === v.id)}>{v.label} ({count(v.id)})</button>)}</div>
      {current ? (
        <>
          <div role="group" aria-label="Serie" className="flex gap-2 overflow-x-auto pb-1">{tabs.map(t => <button key={t.id} type="button" aria-pressed={t.id === current.id} onClick={() => setTab(t.id)} className={chip(t.id === current.id)}>{t.label} ({t.n})</button>)}</div>
          {view === "neu" && tabs.length > 1 && <Button size="lg" variant="secondary" loading={busy === "serie"} disabled={!!busy} onClick={() => decide("serie", list, true)}>Nur „{current.label}“ freigeben</Button>}
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {list.map(r => {
              // Das Schlussbild ist überall gleich
              const shown = r.slides.map((s, i) => ({ s, i })).filter(x => x.s.layout !== OUTRO.id);
              return (
                <li key={r.key} className="flex flex-col gap-3 rounded-card border border-line bg-surface p-3">
                  <div className="flex gap-2">{shown.map(({ s, i }) => <ScaledSeries key={s.key} series={r.series} slide={s} format="post" position={{ index: i, total: r.slides.length }} settings={settings} className={`rounded-control ${shown.length > 1 ? "min-w-0 flex-1" : "mx-auto w-2/3"}`} />)}</div>
                  <div>
                    <h3 className="break-words text-sm font-bold text-fg">{r.title}</h3>
                    <p className="text-sm text-muted">{r.occasion ? `${r.occasion} · ` : ""}{r.planned ? "Schon eingeplant · " : ""}Text: {r.caption}</p>
                  </div>
                  <div className="mt-auto">
                    {r.state !== "gestrichen" && <Button size="lg" variant="ghost" loading={busy === r.key} disabled={!!busy} onClick={() => decide(r.key, [r], false)} aria-label={`„${r.title}“ streichen`}>Streichen</Button>}
                    {r.state === "gestrichen" && <Button size="lg" variant="secondary" loading={busy === r.key} disabled={!!busy} onClick={() => decide(r.key, [r], true)} aria-label={`„${r.title}“ doch freigeben`}>Doch freigeben</Button>}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      ) : <p className="text-sm text-muted">{view === "neu" ? "Alles entschieden. Neue Themen erscheinen hier, sobald welche dazukommen." : view === "frei" ? "Noch ist nichts freigegeben." : "Bisher ist nichts gestrichen."}</p>}
    </section>
  );
}
