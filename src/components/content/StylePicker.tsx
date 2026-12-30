"use client";

import type { SeriesId } from "@/lib/content/series";
import { NATIVE_STYLE, styleById, STYLES, withLook, type Look, type StyleId } from "@/lib/content/styles";
import type { ContentSettings, ContentSlide } from "@/lib/content/types";
import ScaledSeries from "./ScaledSeries";

/** Design in zwei Schritten wählen: erst die Stilrichtung, dann die Farbe. Gezeigt wird jede Wahl an der eigenen Folie. */
export default function StylePicker({ series, slide, value, onChange, settings, base = NATIVE_STYLE[series] }: { series: SeriesId; slide: ContentSlide; value: Look; onChange: (l: Look) => void; settings: ContentSettings; base?: StyleId }) {
  const tones = styleById(value.look).tones;
  const card = (key: string, on: boolean, label: string, note: string, look: Look) => (
    <button key={key} type="button" role="radio" aria-checked={on} onClick={() => onChange(look)} className={`overflow-hidden rounded-control border-2 bg-surface-2 text-left ${on ? "border-primary" : "border-line hover:border-primary/50"}`}>
      <ScaledSeries series={series} slide={withLook([slide], look)[0]} format="post" position={{ index: 0, total: 1 }} settings={settings} className="pointer-events-none" />
      <span className="block px-2 py-1.5 text-xs font-semibold text-fg">{label}{note && <span className="block font-normal text-muted">{note}</span>}</span>
    </button>
  );
  return (
    <div className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-fg">1. Stilrichtung</legend>
        <div role="radiogroup" aria-label="Stilrichtung" className="grid grid-cols-[repeat(auto-fill,minmax(6.25rem,1fr))] gap-2">
          {STYLES.map(s => card(s.id, s.id === value.look, s.name, s.id === base ? "Vorgabe" : s.id === "original" ? "Mit Siegel" : "", s.id === value.look ? value : { look: s.id, tone: s.tones[0].id }))}
        </div>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-fg">2. Farbe</legend>
        <div role="radiogroup" aria-label="Farbe" className="grid grid-cols-[repeat(auto-fill,minmax(6.25rem,1fr))] gap-2">
          {tones.map(t => card(t.id, t.id === value.tone, t.name, "", { look: value.look, tone: t.id }))}
        </div>
      </fieldset>
      {value.look === "original" && <p className="text-sm text-muted">Trägt das Siegel „OMA Original“. Nimm es nur für eure eigenen Events und Reihen. Ideen zu Originals bekommen es von selbst.</p>}
      {series === "weisst" && value.look !== NATIVE_STYLE[series] && <p className="text-sm text-muted">Dateiname, Fenstertitel, Uhrzeit und Eingabefeld gibt es nur beim alten Rechner. In dieser Stilrichtung fallen sie weg.</p>}
    </div>
  );
}
