"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Crown, RotateCcw } from "@/components/icons";
import { MotionStyles } from "@/components/overlay/motion";
import { LiveInfoTile, PanelShell, TopEdge } from "@/components/overlay/tiles";
import SkinAmbient from "@/components/overlay/SkinAmbient";
import { AlertCard, AlertStyles } from "@/components/overlay/AlertCard";
import { CameraFrame } from "@/components/overlay/FrameTiles";
import { getPauseBackground } from "@/components/overlay/pauseBackgrounds";
import { SAMPLE_EVENTS, type AlertConfig } from "@/components/overlay/twitchTypes";
import type { CameraStyle } from "@/components/overlay/frames";
import {
  THEME_PRESETS, USER_PRESET_KEYS, ORIGINAL_PRESET_KEYS, THEME_FONTS, THEME_FONT_LABELS, THEME_CORNERS, THEME_CORNER_LABELS,
  THEME_OPACITY_MIN, THEME_OPACITY_MAX, DEFAULT_THEME, resolveTheme, themeCssVars, themeSkin, SKIN_CSS,
  type OverlayTheme, type ThemePresetKey,
} from "@/components/overlay/theme";

/** Ein paar Farben zum schnellen Wählen — dazu immer die freie Farbauswahl. */
const SWATCHES = ["#5eead4", "#c4a3ff", "#f472b6", "#67e8f9", "#fbbf24", "#38bdf8", "#4ade80", "#fb7185", "#facc15", "#ff3b00", "#00f0ff", "#ff2bd6", "#e5e7eb"];

/** Ein Abschnitt im Feinschliff (Farben & Schrift kommen vom Editor selbst, die übrigen von der Seite). */
export type FinetuneSection = {
  key: string; label: string;
  /** Eigene Wahl statt „folgt dem Stil“. */
  custom: boolean;
  onReset?: () => void;
  content: React.ReactNode;
};

/** Was die Vorschau außer den Kacheln zeigt (nur in den Streamer-Einstellungen). */
export type PreviewExtras = {
  /** Tatsächliches Motiv der Pause (schon aufgelöst, z. B. aus „Passend zum Stil“). */
  pauseBackground?: string;
  alerts?: AlertConfig;
  cameraStyle?: CameraStyle;
};

/**
 * Stil-Editor fürs Overlay: Live-Vorschau mit den echten Kacheln, Stil-Vorlagen und ein eingeklappter
 * Feinschliff. Der Stil ist ein Komplett-Look: Was die Seite in `finetune` dazugibt (Hintergrund,
 * Kamera, Alerts), folgt ihm, solange dort nichts Eigenes gewählt ist. Genutzt im Bereich „Aussehen“
 * der Streamer und für Event-/Reihen-Looks (dort nur Farben & Schrift).
 */
export function ThemeEditor({
  value: theme, onChange: setTheme, previewHint = "So sieht dein Overlay im Stream aus", originals = false,
  afterPresets, finetune = [], previewExtras, focus,
}: {
  value: OverlayTheme; onChange: (theme: OverlayTheme) => void; previewHint?: string;
  /** Look eines OMA Originals: Die exklusiven Original-Designs stehen zur Wahl. */
  originals?: boolean;
  /** Steht direkt unter der Stil-Auswahl (z. B. „Wie anordnen?“). */
  afterPresets?: React.ReactNode;
  finetune?: FinetuneSection[];
  previewExtras?: PreviewExtras;
  /** Öffnet den Feinschliff bei diesem Abschnitt und scrollt hin (`n` zählt hoch, damit es wiederholt geht). */
  focus?: { key: string; n: number } | null;
}) {
  // Eine neue Vorlage bringt ihren ganzen Look mit — eigene Anpassungen gelten nur für die gewählte.
  const pickPreset = (preset: ThemePresetKey) => setTheme({ ...DEFAULT_THEME, preset });
  const customized = themeCustomized(theme);
  const sectionTitle = "text-xs font-semibold text-gray-400 uppercase tracking-wide";

  const colors: FinetuneSection = {
    key: "colors", label: "Farben & Schrift", custom: customized, onReset: () => pickPreset(theme.preset),
    content: (
      <ThemeDetails value={theme} onChange={setTheme} />
    ),
  };
  const sections = [colors, ...finetune];
  const [openKey, setOpenKey] = useState(focus?.key ?? sections[0].key);
  const detailsRef = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (!focus) return;
    const el = detailsRef.current;
    if (!el) return;
    el.open = true;
    requestAnimationFrame(() => el.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, [focus]);
  const open = sections.find(s => s.key === openKey) ?? sections[0];
  const customLabels = sections.filter(s => s.custom).map(s => s.label);

  return (
    <>
      <div className="glass rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className={sectionTitle}>Vorschau</h2>
          <span className="text-xs text-gray-500">{previewHint}</span>
        </div>
        <ThemePreview theme={theme} extras={previewExtras} />
      </div>

      {originals && (
        <div className="glass rounded-2xl p-5">
          <h2 className={`${sectionTitle} flex items-center gap-1.5`}><Crown className="w-3.5 h-3.5 text-amber-300" /> OMA Original-Designs</h2>
          <p className="text-xs text-gray-500 mt-1 mb-3">Nur für OMA Originals: eigene Verzierungen, Bewegung und Partikel in der Pause.</p>
          <PresetGrid keys={ORIGINAL_PRESET_KEYS} active={theme.preset} onPick={pickPreset} />
        </div>
      )}

      <div className="glass rounded-2xl p-5">
        <h2 className={sectionTitle}>{originals ? "Weitere Stile" : "Stil"}</h2>
        <p className="text-xs text-gray-500 mt-1 mb-3">
          {finetune.length > 0
            ? "Ein Klick, alles passt: Kacheln, Hintergrund, Kamera-Rahmen und Alerts samt Ton kommen aus dem Stil."
            : "Wähle eine Vorlage als Ausgangspunkt – darunter passt du sie an."}
        </p>
        <PresetGrid keys={USER_PRESET_KEYS} active={theme.preset} onPick={pickPreset} />
      </div>

      {afterPresets}

      <details ref={detailsRef} className="glass rounded-2xl group scroll-mt-4" open={customLabels.length > 0 || undefined}>
        <summary className="flex items-center gap-2 p-5 cursor-pointer list-none">
          <span className="grow">
            <span className="block text-sm font-medium text-gray-100">Feinschliff</span>
            <span className="block text-xs text-gray-500">
              {customLabels.length > 0
                ? <>Eigene Wahl bei: <span className="text-teal-300">{customLabels.join(", ")}</span> – alles andere folgt dem Stil</>
                : `${sections.map(s => s.label).join(", ")} – folgt gerade komplett dem Stil`}
            </span>
          </span>
          <ChevronDown className="w-4 h-4 text-gray-500 transition-transform group-open:rotate-180" />
        </summary>
        <div className="px-5 pb-5 space-y-4">
          {sections.length > 1 && (
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Feinschliff">
              {sections.map(s => (
                <button
                  key={s.key} type="button" role="tab" aria-selected={open.key === s.key} onClick={() => setOpenKey(s.key)}
                  className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border transition-colors ${
                    open.key === s.key ? "bg-teal-500/15 border-teal-500/40 text-teal-200" : "border-white/[0.08] text-gray-400 hover:text-gray-200"
                  }`}
                >
                  {s.label}
                  {s.custom && <span className="w-1.5 h-1.5 rounded-full bg-teal-300" aria-label="eigene Wahl" />}
                </button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {open.custom
              ? <span className="rounded-md bg-teal-500/15 text-teal-200 px-2 py-0.5">Eigene Wahl</span>
              : <span className="rounded-md bg-white/[0.06] text-gray-400 px-2 py-0.5">Folgt dem Stil „{THEME_PRESETS[theme.preset].label}“</span>}
            {open.custom && open.onReset && (
              <button type="button" onClick={open.onReset} className="flex items-center gap-1.5 text-gray-400 hover:text-teal-300">
                <RotateCcw className="w-3.5 h-3.5" /> Zurück zum Stil
              </button>
            )}
          </div>
          {open.content}
        </div>
      </details>
    </>
  );
}

/** Weicht der Stil von seiner Vorlage ab? */
export const themeCustomized = (t: OverlayTheme) => t.accent != null || t.accent2 != null || t.font != null || t.corners != null || t.opacity != null;

/** Farben, Schrift, Ecken und Deckkraft eines Stils. */
export function ThemeDetails({ value: theme, onChange }: { value: OverlayTheme; onChange: (theme: OverlayTheme) => void }) {
  const resolved = resolveTheme(theme);
  const set = (patch: Partial<OverlayTheme>) => onChange({ ...theme, ...patch });
  return (
    <div className="space-y-5">
      <ColorField
        label="Hauptfarbe" hint="Überschriften, Punkte, Sieger, Alerts"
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

/** Nur die Stil-Auswahl (z. B. im Einrichtungs-Assistenten) — ohne Vorschau und Feinschliff. */
export function ThemePresetPicker({ active, onPick }: { active: ThemePresetKey; onPick: (key: ThemePresetKey) => void }) {
  return (
    <>
      <style>{SKIN_CSS}</style>
      <PresetGrid keys={USER_PRESET_KEYS} active={active} onPick={onPick} />
    </>
  );
}

function PresetGrid({ keys, active, onPick }: { keys: ThemePresetKey[]; active: ThemePresetKey; onPick: (key: ThemePresetKey) => void }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {keys.map(key => {
        const p = THEME_PRESETS[key];
        const on = active === key;
        return (
          <button
            key={key}
            type="button"
            onClick={() => onPick(key)}
            aria-pressed={on}
            className={`relative text-left rounded-xl p-2.5 border transition-all ${
              on ? "bg-teal-500/10 border-teal-500/50" : "border-white/[0.08] hover:border-white/20"
            }`}
          >
            <PresetSwatch preset={key} />
            <span className="block mt-2 text-sm font-medium text-gray-100">{p.label}</span>
            <span className="block text-[11px] text-gray-500 leading-snug">{p.hint}</span>
            {on && <Check className="absolute top-2 right-2 w-4 h-4 text-teal-300" />}
          </button>
        );
      })}
    </div>
  );
}

/** Kleine Probe einer Vorlage: eine echte Kachel samt Verzierungen, halb so groß gezeichnet. */
function PresetSwatch({ preset }: { preset: ThemePresetKey }) {
  const vars = themeCssVars({ ...DEFAULT_THEME, preset }) as React.CSSProperties;
  return (
    <div className="relative h-14 overflow-hidden" data-oma-skin={themeSkin({ ...DEFAULT_THEME, preset })} style={vars}>
      <div
        data-oma-tile
        className="absolute top-0 left-0 overflow-hidden"
        style={{
          width: "200%", height: 112, transform: "scale(0.5)", transformOrigin: "top left",
          background: "var(--oma-surface, rgba(9,9,14,0.84))",
          border: "var(--oma-border, 1px solid rgba(255,255,255,0.08))",
          boxShadow: "var(--oma-shadow, none)",
          borderRadius: "var(--oma-radius, 14px)",
          clipPath: "var(--oma-clip, none)",
          fontFamily: "var(--oma-font, var(--font-display, 'Space Grotesk', sans-serif))",
          color: "#fff",
        }}
      >
        <TopEdge />
        <div className="absolute inset-0 flex items-center gap-3 px-6" style={{ zIndex: 1 }}>
          <span data-oma-title className="font-bold uppercase" style={{ fontSize: 20, letterSpacing: "0.1em", color: "var(--oma-title-color, #5eead4)", background: "var(--oma-title-bg, transparent)", padding: "var(--oma-title-pad, 0)" }}>
            Tabelle
          </span>
          <span className="grow" />
          <span className="w-5 h-5 rounded-full" style={{ background: "var(--oma-accent, #5eead4)" }} />
          <span className="w-5 h-5 rounded-full mr-8" style={{ background: "var(--oma-accent2, #c4a3ff)" }} />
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
function ThemePreview({ theme, extras }: { theme: OverlayTheme; extras?: PreviewExtras }) {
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
  const skin = themeSkin(theme);
  /** Spiel-Szene, Pause (dort laufen die Partikel der Original-Designs) oder ein Beispiel-Alert. */
  const [scene, setScene] = useState<"game" | "pause" | "alert">("game");
  const pause = scene === "pause";
  const alert = scene === "alert" && !!extras?.alerts;
  // Jeder Klick auf „Alert“ spielt ihn neu ab.
  const [alertRun, setAlertRun] = useState(0);
  const bg = extras?.pauseBackground ? getPauseBackground(extras.pauseBackground) : null;
  const scenes = (extras?.alerts ? ["game", "pause", "alert"] : ["game", "pause"]) as ("game" | "pause" | "alert")[];
  const sceneLabel = { game: "Im Spiel", pause: "Pause", alert: "Alert" };

  return (
    <div ref={boxRef} className="relative w-full overflow-hidden rounded-xl" style={{ aspectRatio: `${STAGE_W} / ${STAGE_H}` }}>
      <MotionStyles />
      {extras?.alerts && <AlertStyles />}
      {/* Effekte der Stile (auch für die Farbproben in der Stil-Auswahl) */}
      <style>{SKIN_CSS}</style>
      <div
        data-oma-skin={skin}
        style={{
          ...vars,
          position: "absolute", top: 0, left: 0, width: STAGE_W, height: STAGE_H,
          transform: `scale(${scale})`, transformOrigin: "top left",
          backgroundImage: pause
            ? bg
              ? (bg.image ? `${bg.overlay}, url(${bg.image.replace("/overlay/pause/", "/overlay/pause/thumbs/")})` : bg.overlay)
              : "radial-gradient(ellipse at 50% 30%, rgba(var(--oma-accent-rgb, 20,184,166),0.22), rgba(6,6,9,0.96) 65%)"
            : "linear-gradient(180deg, rgba(0,0,0,0.15), rgba(0,0,0,0.35)), url(/overlay/pause/thumbs/esports.jpg)",
          backgroundColor: "#06060a", backgroundSize: "cover", backgroundPosition: "center",
          fontFamily: "var(--oma-font, var(--font-display, 'Space Grotesk', sans-serif))", color: "#fff",
        }}
      >
        {pause && (
          <>
            <SkinAmbient skin={skin} width={STAGE_W} height={STAGE_H} scale={0.55} />
            <div style={{ position: "absolute", left: 0, right: 0, top: 110, textAlign: "center" }}>
              <h1 data-oma-pause-title style={{ margin: 0, fontSize: 54, fontWeight: 700, color: "#fff" }}>Gleich geht&apos;s weiter</h1>
              <p style={{ margin: "10px 0 0", fontSize: 20, fontWeight: 600, color: "var(--oma-accent2, #c4a3ff)" }}>twitch.tv/deinname</p>
            </div>
          </>
        )}
        <div style={{ position: "absolute", left: 28, bottom: 28, width: 460, height: 90 }}>
          <LiveInfoTile eventTitle="OMA Rocket Cup" game="Rocket League" isLive />
        </div>
        {extras?.cameraStyle && !alert && (
          <div style={{ position: "absolute", left: 520, bottom: 28, width: 240, height: 135, background: "linear-gradient(160deg, #3b3f4a, #1d2027)", borderRadius: 4 }}>
            <span style={{ position: "absolute", left: "50%", top: "55%", width: 70, height: 70, transform: "translate(-50%, -50%)", borderRadius: "50% 50% 40% 40%", background: "rgba(255,255,255,0.12)" }} />
            <div style={{ position: "absolute", inset: 0 }}><CameraFrame width={240} height={135} variant={extras.cameraStyle} /></div>
          </div>
        )}
        {alert && extras?.alerts && (
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", zIndex: 5 }}>
            <div style={{ transform: "scale(0.85)" }}>
              <AlertCard key={alertRun} event={{ ...SAMPLE_EVENTS.follow, id: `vorschau-${alertRun}`, at: 0, test: true }} config={{ ...extras.alerts, position: "center" }} phase="in" />
            </div>
          </div>
        )}
        <div style={{ position: "absolute", right: 28, top: 28, width: 460, height: 340, display: pause || alert ? "none" : undefined }}>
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
      <div className="absolute top-2 left-2 flex rounded-lg overflow-hidden border border-white/15 bg-black/60 text-xs" role="group" aria-label="Szene der Vorschau">
        {scenes.map(s => (
          <button
            key={s} type="button" onClick={() => { setScene(s); if (s === "alert") setAlertRun(r => r + 1); }} aria-pressed={scene === s}
            className={`px-2.5 py-1 ${scene === s ? "bg-teal-500/30 text-teal-100" : "text-gray-300 hover:text-white"}`}
          >
            {sceneLabel[s]}
          </button>
        ))}
      </div>
    </div>
  );
}
