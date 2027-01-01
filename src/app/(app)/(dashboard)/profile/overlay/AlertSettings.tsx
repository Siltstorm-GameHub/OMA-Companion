"use client";

import { useEffect, useRef, useState } from "react";
import { Play, Check } from "@/components/icons";
import { useInStudio } from "@/components/overlay/EditorShell";
import { AlertCard, AlertStyles, alertSlotStyle, playAlertSound } from "@/components/overlay/AlertCard";
import { ALERT_ACCENTS, ALERT_SOUNDS, ALERT_STYLES, SAMPLE_EVENTS, resolveAlertSound, type AlertConfig, type AlertStyle, type OverlayTwitchEvent, type TwitchEventType } from "@/components/overlay/twitchTypes";
import { SKIN_CSS, THEME_PRESETS, themeCssVars, themeSkin, type OverlayTheme } from "@/components/overlay/theme";


export function sample(type: TwitchEventType): OverlayTwitchEvent {
  return { ...SAMPLE_EVENTS[type], id: `preview-${type}`, at: Date.now(), test: true };
}

/** 1920×1080-Bühne mit dem Overlay-Stil (für „Wie Stil“), auf die verfügbare Breite verkleinert. */
export function Stage({ children, theme, className = "" }: { children: React.ReactNode; theme: OverlayTheme; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.3);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / 1920));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} className={`relative w-full aspect-video overflow-hidden rounded-xl border border-white/[0.08] ${className}`}
      style={{
        // Angedeutetes Gameplay: Alerts sollen auch über bunten Szenen lesbar bleiben.
        background: "radial-gradient(circle at 20% 30%, #2d4a3e 0%, transparent 45%), radial-gradient(circle at 80% 70%, #4a2d3e 0%, transparent 50%), linear-gradient(135deg, #1a2130, #0f1218 60%, #23201a)",
      }}>
      <div data-oma-skin={themeSkin(theme)} style={{
        ...(themeCssVars(theme) as React.CSSProperties),
        position: "absolute", left: 0, top: 0, width: 1920, height: 1080, transform: `scale(${scale})`, transformOrigin: "0 0",
        fontFamily: "var(--oma-font, var(--font-display, 'Space Grotesk', sans-serif))", color: "#fff",
      }}>
        {children}
      </div>
    </div>
  );
}

/**
 * Feinschliff → Alerts (Bereich „Aussehen“): Look, Farbe und Ton. „Wie Stil“ folgt dem Overlay-Stil.
 */
export function AlertLookPicker({ value: cfg, onChange: setCfg, theme }: {
  value: AlertConfig; onChange: React.Dispatch<React.SetStateAction<AlertConfig>>; theme: OverlayTheme;
}) {
  const [run, setRun] = useState(0);
  const studio = useInStudio();
  const set = <K extends keyof AlertConfig>(key: K, value: AlertConfig[K]) => setCfg(c => ({ ...c, [key]: value }));
  const swatch = (color: string, active: boolean, onClick: () => void) => (
    <button key={color} type="button" onClick={onClick} title={color}
      className={`w-7 h-7 rounded-full border-2 transition-transform ${active ? "border-white scale-110" : "border-transparent hover:scale-105"}`}
      style={{ background: color }} />
  );
  const styleLabel = THEME_PRESETS[theme.preset].label;
  const soundName = ALERT_SOUNDS.find(s => s.key === resolveAlertSound("theme", theme.preset))?.label;

  return (
    <div className="space-y-5">
      <style>{SKIN_CSS}</style>
      <AlertStyles />
      <div>
        <p className="text-sm text-gray-200 font-medium mb-1.5">Look</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {ALERT_STYLES.map(s => {
            const active = cfg.style === s.key;
            const styleCfg = { ...cfg, style: s.key as AlertStyle, position: "center" as const };
            return (
              <button key={s.key} type="button" onClick={() => { set("style", s.key); setRun(r => r + 1); }} aria-pressed={active}
                className={`text-left rounded-xl border p-2 transition-all ${active ? "border-teal-400/60 bg-teal-500/10" : "border-white/[0.08] hover:border-white/20"}`}>
                <Stage theme={theme}>
                  <div style={alertSlotStyle(styleCfg)}>
                    <AlertCard key={`${s.key}-${active ? run : 0}`} event={sample("follow")} config={styleCfg} phase="in" />
                  </div>
                </Stage>
                <p className={`mt-2 text-sm font-semibold flex items-center gap-1.5 ${active ? "text-teal-300" : "text-gray-200"}`}>
                  {active && <Check className="w-3.5 h-3.5" />}
                  {s.key === "theme" ? <>{s.label} <span className="text-[11px] font-normal text-gray-500">· {styleLabel}</span></> : s.label}
                </p>
                <p className="text-[11px] text-gray-500 leading-snug">{s.hint}</p>
              </button>
            );
          })}
        </div>
      </div>

      {cfg.style !== "theme" && (
        <div>
          <p className="text-sm text-gray-200 font-medium mb-1.5">Farbe</p>
          <div className="flex flex-wrap items-center gap-2">
            {ALERT_ACCENTS.map(c => swatch(c, cfg.accent === c, () => set("accent", c)))}
            <label className="relative w-7 h-7 rounded-full overflow-hidden border border-white/20 cursor-pointer" title="Eigene Farbe">
              <input type="color" value={cfg.accent} onChange={e => set("accent", e.target.value)} className="absolute -inset-2 w-12 h-12 cursor-pointer" />
            </label>
          </div>
        </div>
      )}

      <div>
        <p className="text-sm text-gray-200 font-medium mb-1.5">Ton</p>
        <div className="flex items-center gap-2">
          <select value={cfg.sound} onChange={e => set("sound", e.target.value as AlertConfig["sound"])} className="input-glass !w-auto !py-1.5 text-sm" aria-label="Ton">
            {ALERT_SOUNDS.map(s => <option key={s.key} value={s.key}>{s.key === "theme" ? `Wie Stil (${soundName})` : s.label}</option>)}
          </select>
          <button type="button" onClick={() => playAlertSound(cfg.sound, Math.max(cfg.volume, 40), theme.preset)} disabled={cfg.sound === "none"}
            className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border border-white/[0.08] text-gray-400 hover:text-white disabled:opacity-40">
            <Play className="w-3.5 h-3.5" /> Probehören
          </button>
        </div>
        {!studio && <p className="text-[11px] text-gray-500 mt-1">Die Lautstärke stellst du weiter unten ein.</p>}
      </div>
    </div>
  );
}

