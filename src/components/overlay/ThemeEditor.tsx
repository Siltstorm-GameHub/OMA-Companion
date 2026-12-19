"use client";

import { useEffect, useRef, useState } from "react";
import { Check, RotateCcw } from "@/components/icons";
import { MotionStyles } from "@/components/overlay/motion";
import { LiveInfoTile, PanelShell } from "@/components/overlay/tiles";
import {
  THEME_PRESETS, THEME_PRESET_KEYS, THEME_FONTS, THEME_FONT_LABELS, THEME_CORNERS, THEME_CORNER_LABELS,
  THEME_OPACITY_MIN, THEME_OPACITY_MAX, DEFAULT_THEME, resolveTheme, themeCssVars, themeSkin, SKIN_CSS,
  type OverlayTheme, type ThemePresetKey,
} from "@/components/overlay/theme";

/** Ein paar Farben zum schnellen Wählen — dazu immer die freie Farbauswahl. */
const SWATCHES = ["#5eead4", "#c4a3ff", "#f472b6", "#67e8f9", "#fbbf24", "#38bdf8", "#4ade80", "#fb7185", "#facc15", "#ff3b00", "#00f0ff", "#ff2bd6", "#e5e7eb"];

/**
 * Stil-Editor fürs Overlay: Live-Vorschau mit den echten Kacheln, Stil-Vorlagen und Regler (Farben,
 * Schrift, Ecken, Deckkraft). Genutzt im Design-Reiter der Streamer und für Event-/Reihen-Looks.
 */
export function ThemeEditor({ value: theme, onChange: setTheme, previewHint = "So sehen deine Kacheln im Stream aus" }: {
  value: OverlayTheme; onChange: (theme: OverlayTheme) => void; previewHint?: string;
}) {
  const resolved = resolveTheme(theme);
  const set = (patch: Partial<OverlayTheme>) => setTheme({ ...theme, ...patch });
  // Eine neue Vorlage bringt ihren ganzen Look mit — eigene Anpassungen gelten nur für die gewählte.
  const pickPreset = (preset: ThemePresetKey) => setTheme({ ...DEFAULT_THEME, preset });
  const customized = theme.accent != null || theme.accent2 != null || theme.font != null || theme.corners != null || theme.opacity != null;
  const sectionTitle = "text-xs font-semibold text-gray-400 uppercase tracking-wide";

  return (
    <>
      <div className="glass rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className={sectionTitle}>Vorschau</h2>
          <span className="text-xs text-gray-500">{previewHint}</span>
        </div>
        <ThemePreview theme={theme} />
      </div>

      <div className="glass rounded-2xl p-5">
        <h2 className={sectionTitle}>Stil</h2>
        <p className="text-xs text-gray-500 mt-1 mb-3">Wähle eine Vorlage als Ausgangspunkt – darunter passt du sie an.</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {THEME_PRESET_KEYS.map(key => {
            const p = THEME_PRESETS[key];
            const active = theme.preset === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => pickPreset(key)}
                aria-pressed={active}
                className={`relative text-left rounded-xl p-2.5 border transition-all ${
                  active ? "bg-teal-500/10 border-teal-500/50" : "border-white/[0.08] hover:border-white/20"
                }`}
              >
                <PresetSwatch preset={key} />
                <span className="block mt-2 text-sm font-medium text-gray-100">{p.label}</span>
                <span className="block text-[11px] text-gray-500 leading-snug">{p.hint}</span>
                {active && <Check className="absolute top-2 right-2 w-4 h-4 text-teal-300" />}
              </button>
            );
          })}
        </div>
      </div>

      <div className="glass rounded-2xl p-5 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className={sectionTitle}>Anpassen</h2>
          {customized && (
            <button
              type="button"
              onClick={() => pickPreset(theme.preset)}
              className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-teal-300"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Auf „{THEME_PRESETS[theme.preset].label}“ zurücksetzen
            </button>
          )}
        </div>

        <ColorField
          label="Hauptfarbe" hint="Überschriften, Punkte, Sieger"
          value={resolved.accent} changed={theme.accent != null}
          onChange={accent => set({ accent })} onReset={() => set({ accent: null })}
        />
        <ColorField
          label="Zweitfarbe" hint="Deine eigene Zeile, Twitch-Name, MVP"
          value={resolved.accent2} changed={theme.accent2 != null}
          onChange={accent2 => set({ accent2 })} onReset={() => set({ accent2: null })}
        />

        <div>
          <p className="text-sm text-gray-200 font-medium mb-1.5">Schrift</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {THEME_FONTS.map(f => (
              <Choice key={f} active={resolved.font === f} onClick={() => set({ font: f })}>
                <span style={{ fontFamily: THEME_FONT_LABELS[f].stack }} className="text-base">{THEME_FONT_LABELS[f].label}</span>
              </Choice>
            ))}
          </div>
        </div>

        <div>
          <p className="text-sm text-gray-200 font-medium mb-1.5">Ecken</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {THEME_CORNERS.map(c => (
              <Choice key={c} active={resolved.corners === c} onClick={() => set({ corners: c })}>
                <span className="flex items-center gap-2">
                  <CornerIcon corners={c} />
                  {THEME_CORNER_LABELS[c]}
                </span>
              </Choice>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="theme-opacity" className="flex items-center justify-between text-sm text-gray-200 font-medium mb-1.5">
            Deckkraft der Kacheln
            <span className="text-xs text-gray-500 font-normal">{resolved.opacity} %</span>
          </label>
          <input
            id="theme-opacity" type="range" min={THEME_OPACITY_MIN} max={THEME_OPACITY_MAX} step={2}
            value={resolved.opacity} onChange={e => set({ opacity: Number(e.target.value) })}
            className="w-full accent-teal-400"
          />
          <p className="text-xs text-gray-500 mt-1">Weniger Deckkraft lässt mehr vom Spiel durchscheinen.</p>
        </div>
      </div>

    </>
  );
}

function Choice({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`text-sm rounded-xl px-3 py-2 border transition-all ${
        active ? "bg-teal-500/15 border-teal-500/40 text-teal-200" : "border-white/[0.08] text-gray-300 hover:border-white/20"
      }`}
    >
      {children}
    </button>
  );
}

function ColorField({
  label, hint, value, changed, onChange, onReset,
}: { label: string; hint: string; value: string; changed: boolean; onChange: (v: string) => void; onReset: () => void }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 mb-1.5">
        <p className="text-sm text-gray-200 font-medium">
          {label} <span className="text-xs text-gray-500 font-normal">· {hint}</span>
        </p>
        {changed && (
          <button type="button" onClick={onReset} className="text-xs text-gray-500 hover:text-teal-300">Wie Vorlage</button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label
          className="relative w-9 h-9 rounded-lg border border-white/20 overflow-hidden cursor-pointer"
          style={{ background: value }}
          title="Eigene Farbe wählen"
        >
          <input type="color" value={value} onChange={e => onChange(e.target.value)} className="absolute inset-0 opacity-0 cursor-pointer" aria-label={`${label} wählen`} />
        </label>
        <span className="w-px h-6 bg-white/10 mx-1" />
        {SWATCHES.map(c => (
          <button
            key={c}
            type="button"
            onClick={() => onChange(c)}
            aria-label={`Farbe ${c}`}
            aria-pressed={value === c}
            className={`w-7 h-7 rounded-full transition-transform hover:scale-110 ${value === c ? "ring-2 ring-white ring-offset-2 ring-offset-black/60" : ""}`}
            style={{ background: c }}
          />
        ))}
      </div>
    </div>
  );
}

function CornerIcon({ corners }: { corners: OverlayTheme["corners"] }) {
  const base = "inline-block w-5 h-4 border-2 border-current";
  if (corners === "cut") {
    return <span className="inline-block w-4 h-4 bg-current" style={{ clipPath: "polygon(5px 0, 100% 0, 100% calc(100% - 5px), calc(100% - 5px) 100%, 0 100%, 0 5px)" }} />;
  }
  return <span className={base} style={{ borderRadius: corners === "round" ? 5 : corners === "soft" ? 2 : 0 }} />;
}

/** Kleine Farbprobe einer Vorlage: Fläche, Kante und beide Akzentfarben. */
function PresetSwatch({ preset }: { preset: ThemePresetKey }) {
  const vars = themeCssVars({ ...DEFAULT_THEME, preset }) as React.CSSProperties;
  return (
    <div data-oma-skin={themeSkin({ ...DEFAULT_THEME, preset })} style={vars}>
    <div
      data-oma-tile
      className="relative h-14 overflow-hidden"
      style={{
        ...vars,
        background: "var(--oma-surface, rgba(9,9,14,0.84))",
        border: "var(--oma-border, 1px solid rgba(255,255,255,0.08))",
        borderRadius: "var(--oma-radius, 14px)",
        clipPath: "var(--oma-clip, none)",
        fontFamily: "var(--oma-font, var(--font-display, 'Space Grotesk', sans-serif))",
      }}
    >
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: "var(--oma-edge-h, 2px)", background: `var(--oma-edge, ${THEME_PRESETS.glass.edge})` }} />
      <div className="absolute inset-0 flex items-center gap-2 px-3">
        <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--oma-title-color, #5eead4)", background: "var(--oma-title-bg, transparent)", padding: "var(--oma-title-pad, 0)" }}>
          Tabelle
        </span>
        <span className="grow" />
        <span className="w-3 h-3 rounded-full" style={{ background: "var(--oma-accent, #5eead4)" }} />
        <span className="w-3 h-3 rounded-full" style={{ background: "var(--oma-accent2, #c4a3ff)" }} />
      </div>
    </div>
    </div>
  );
}

/** Bühne in Overlay-Pixeln (wie in OBS), passend zur Breite verkleinert. */
const STAGE_W = 1000;
const STAGE_H = 420;

const SAMPLE_ROWS = [
  { name: "Nova", points: 42 },
  { name: "Du", points: 37, mine: true },
  { name: "Kestrel", points: 31 },
  { name: "Mira", points: 24 },
  { name: "Ox", points: 18 },
];

/** Echte Overlay-Kacheln mit dem gewählten Design über einem Beispiel-Spielbild. */
function ThemePreview({ theme }: { theme: OverlayTheme }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.6);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / STAGE_W));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const vars = themeCssVars(theme) as React.CSSProperties;

  return (
    <div ref={boxRef} className="relative w-full overflow-hidden rounded-xl" style={{ aspectRatio: `${STAGE_W} / ${STAGE_H}` }}>
      <MotionStyles />
      {/* Effekte der Stile (auch für die Farbproben in der Stil-Auswahl) */}
      <style>{SKIN_CSS}</style>
      <div
        data-oma-skin={themeSkin(theme)}
        style={{
          ...vars,
          position: "absolute", top: 0, left: 0, width: STAGE_W, height: STAGE_H,
          transform: `scale(${scale})`, transformOrigin: "top left",
          backgroundImage: "linear-gradient(180deg, rgba(0,0,0,0.15), rgba(0,0,0,0.35)), url(/overlay/pause/thumbs/esports.jpg)",
          backgroundSize: "cover", backgroundPosition: "center",
          fontFamily: "var(--oma-font, var(--font-display, 'Space Grotesk', sans-serif))", color: "#fff",
        }}
      >
        <div style={{ position: "absolute", left: 28, bottom: 28, width: 460, height: 90 }}>
          <LiveInfoTile eventTitle="OMA Rocket Cup" game="Rocket League" isLive />
        </div>
        <div style={{ position: "absolute", right: 28, top: 28, width: 460, height: 340 }}>
          <PanelShell title="Tabelle">
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {SAMPLE_ROWS.map((r, i) => (
                <div
                  key={r.name}
                  style={{
                    display: "flex", alignItems: "center", gap: 12, padding: "8px 10px", borderRadius: 8,
                    background: r.mine ? "rgba(var(--oma-accent2-rgb, 196,163,255),0.16)" : "rgba(255,255,255,0.03)",
                    boxShadow: r.mine ? "inset 3px 0 0 var(--oma-accent2, #c4a3ff)" : undefined,
                  }}
                >
                  <span style={{ width: 22, fontSize: 15, fontWeight: 700, color: i === 0 ? "var(--oma-accent, #5eead4)" : "rgba(255,255,255,0.55)" }}>{i + 1}</span>
                  <span style={{ flex: 1, fontSize: 17, fontWeight: r.mine ? 700 : 500, color: "#fff" }}>{r.name}</span>
                  <span style={{ fontSize: 17, fontWeight: 700, color: "var(--oma-accent, #5eead4)" }}>{r.points}</span>
                </div>
              ))}
            </div>
          </PanelShell>
        </div>
      </div>
    </div>
  );
}
