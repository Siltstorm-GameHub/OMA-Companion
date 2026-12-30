"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { FIELD_CLASSES } from "@/components/ui/field-styles";
import { Modal } from "@/components/ui/Modal";
import type { StockRow } from "@/lib/content/autopilot";
import { OUTRO } from "@/lib/content/series";
import { CAPTION_MAX, HASHTAGS_MAX, seriesById, TITLE_MAX, type ContentSettings, type ContentSlide } from "@/lib/content/types";
import { contentApi, messageOf } from "./api";
import { FieldInput, input } from "./fields";
import ScaledSeries from "./ScaledSeries";

/** Texte eines Themas im Vorrat ändern. Aufbau und Anzahl der Bilder bleiben. */
export default function StockEditor({ row, settings, onClose }: { row: StockRow; settings: ContentSettings; onClose: () => void }) {
  const router = useRouter();
  const [v, setV] = useState({ title: row.title, slides: row.slides, caption: row.caption, hashtags: row.hashtags });
  const [busy, setBusy] = useState<"save" | "reset" | null>(null);
  const def = seriesById(row.series)!;
  const edit = (key: string, change: (s: ContentSlide) => ContentSlide) => setV(p => ({ ...p, slides: p.slides.map(s => (s.key === key ? change(s) : s)) }));

  async function send(what: "save" | "reset") {
    setBusy(what);
    try {
      // Das Schlussbild hängt die App selbst an
      await contentApi("/stock", "PATCH", { key: row.key, hash: row.hash, ...(what === "reset" ? { reset: true } : { ...v, slides: v.slides.filter(s => s.layout !== OUTRO.id) }) });
      toast.success(what === "reset" ? "Ursprünglicher Text ist zurück und wartet unter „Neu“ auf deine Freigabe" : "Gespeichert und freigegeben");
      router.refresh();
      onClose();
    } catch (err) { toast.error(messageOf(err)); setBusy(null); }
  }

  // Direkt am Seitenende eingehängt, sonst liegt die App-Leiste über dem hohen Dialog
  return createPortal(
    <Modal open onClose={onClose} title="Text ändern" size="lg">
      <div className="space-y-6">
        {v.slides.map((s, index) => {
          if (s.layout === OUTRO.id) return null;
          const layout = def.layouts.find(l => l.id === s.layout)!;
          return (
            <section key={s.key} aria-label={layout.name} className="grid gap-4 sm:grid-cols-[13rem_minmax(0,1fr)]">
              <ScaledSeries series={row.series} slide={s} format="post" position={{ index, total: v.slides.length }} settings={settings} className="mx-auto w-52 self-start rounded-control sm:sticky sm:top-0" />
              <div className="min-w-0 space-y-3">
                {layout.fields.map(f => <FieldInput key={f.key} field={f} value={s.f[f.key] ?? ""} onChange={x => edit(s.key, o => ({ ...o, f: { ...o.f, [f.key]: x } }))} />)}
                {layout.rows && s.rows?.map((r, i) => (
                  <fieldset key={i} className="grid grid-cols-2 gap-3 rounded-control bg-surface-2 p-3">
                    <legend className="sr-only">{layout.rows!.label.split(" (")[0]} {i + 1}</legend>
                    {layout.rows!.fields.map(f => <div key={f.key} className={f.multiline || layout.rows!.fields.length < 3 ? "col-span-2" : ""}><FieldInput field={f} value={r[f.key] ?? ""} onChange={x => edit(s.key, o => ({ ...o, rows: o.rows!.map((y, j) => (j === i ? { ...y, [f.key]: x } : y)) }))} /></div>)}
                  </fieldset>
                ))}
              </div>
            </section>
          );
        })}
        <div className="space-y-3">
          <label className="block space-y-1.5"><span className="text-sm font-semibold text-fg">Begleittext</span>
            <textarea className={`${FIELD_CLASSES} py-2.5`} rows={3} maxLength={CAPTION_MAX} value={v.caption} onChange={e => setV({ ...v, caption: e.target.value })} /></label>
          <label className="block space-y-1.5"><span className="text-sm font-semibold text-fg">Hashtags</span>
            <input className={input} maxLength={HASHTAGS_MAX} value={v.hashtags} onChange={e => setV({ ...v, hashtags: e.target.value })} /></label>
          <label className="block space-y-1.5"><span className="text-sm font-semibold text-fg">Titel (nur für euch)</span>
            <input className={input} maxLength={TITLE_MAX} value={v.title} onChange={e => setV({ ...v, title: e.target.value })} /></label>
        </div>
        {row.planned && <p className="text-sm text-muted">Dieses Thema ist schon verplant. Ein Beitrag, dessen Vorschau du schon bekommen hast, behält seinen Text. Ändere ihn dann im Redaktionsplan.</p>}
        <div className="flex flex-wrap justify-end gap-2">
          {row.edited && <Button size="lg" variant="ghost" className="mr-auto" loading={busy === "reset"} disabled={!!busy} onClick={() => send("reset")}>Ursprünglicher Text</Button>}
          <Button size="lg" variant="ghost" disabled={!!busy} onClick={onClose}>Abbrechen</Button>
          <Button size="lg" loading={busy === "save"} disabled={!!busy || !v.title.trim()} onClick={() => send("save")}>Speichern und freigeben</Button>
        </div>
      </div>
    </Modal>,
    document.body,
  );
}
