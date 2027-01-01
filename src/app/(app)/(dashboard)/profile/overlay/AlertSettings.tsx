"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Play, Check, Tv2, Send, Volume2, Target, Bell, RotateCcw, Sparkles } from "@/components/icons";
import type { SaveStatus } from "@/components/overlay/useOverlayAutoSave";
import { StageBox, useInStudio } from "@/components/overlay/EditorShell";
import { AlertCard, AlertStyles, alertSlotStyle, playAlertSound, type AlertPhase } from "@/components/overlay/AlertCard";
import {
  ALERT_ACCENTS, ALERT_POSITIONS, ALERT_SOUNDS, ALERT_STYLES, ALERT_TEXT_MAX, ALERT_TYPE_LABELS, DEFAULT_ALERT_CONFIG,
  SAMPLE_EVENTS, TWITCH_EVENT_TYPES, resolveAlertSound,
  type AlertConfig, type AlertStyle, type OverlayTwitchEvent, type TwitchEventType,
} from "@/components/overlay/twitchTypes";
import { SKIN_CSS, THEME_PRESETS, themeCssVars, themeSkin, type OverlayTheme } from "@/components/overlay/theme";

const sectionTitle = "text-xs font-semibold text-gray-400 uppercase tracking-wide";
/** Abschnitt innerhalb des Feinschliffs (dort schon in einer Glas-Karte). */
const box = "rounded-xl border border-white/[0.06] p-4";
const LOGIN_URL = `/api/twitch/broadcaster/login?returnTo=${encodeURIComponent("/profile/overlay?tab=alerts")}`;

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

/**
 * Alerts unter Aussehen → Feinschliff → Alerts: an/aus, Vorschau, Test, Look und Ton (`lookPicker`),
 * Position, Dauer, Lautstärke, Texte je Ereignis und Follower-Ziel. Gespeichert wird von der Seite;
 * der Speicherstand steht in der gemeinsamen Statuszeile von „Aussehen“.
 */
export default function AlertSettings({
  value: cfg, onChange: setCfg, allyAvailable, goal, onGoalChange: setGoal, saveStatus, theme, connected, embedded = false, lookPicker,
}: {
  value: AlertConfig; onChange: React.Dispatch<React.SetStateAction<AlertConfig>>;
  /** ALLY ist freigespielt (oder man testet ihn als Admin); vorher taucht er hier nicht auf. */
  allyAvailable: boolean;
  goal: string; onGoalChange: (goal: string) => void; saveStatus: SaveStatus;
  /** Wirksamer Grundstil — für Vorschau und Ton „Wie Stil“. */
  theme: OverlayTheme;
  connected: boolean; /** In die Desktop-App eingebettet */ embedded?: boolean;
  /** Auswahl von Look, Farbe und Ton — steht direkt unter der Vorschau. */
  lookPicker?: React.ReactNode;
}) {
  const dirty = saveStatus !== "saved";
  const studio = useInStudio();

  // Vorschau: welcher Typ, Durchlauf-Zähler (key → Animation neu), Phase
  const [previewType, setPreviewType] = useState<TwitchEventType>("follow");
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState<AlertPhase>("in");
  const outTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (outTimer.current) clearTimeout(outTimer.current); }, []);
  /** Vorschau neu abspielen (Animation von vorn, nach der Anzeigedauer ausblenden). */
  function restart(durationSec = cfg.durationSec) {
    setRun(r => r + 1);
    setPhase("in");
    if (outTimer.current) clearTimeout(outTimer.current);
    outTimer.current = setTimeout(() => setPhase("out"), durationSec * 1000);
  }

  const set = <K extends keyof AlertConfig>(key: K, value: AlertConfig[K]) => setCfg(c => ({ ...c, [key]: value }));
  const setType = (t: TwitchEventType, patch: Partial<AlertConfig["types"][TwitchEventType]>) =>
    setCfg(c => ({ ...c, types: { ...c.types, [t]: { ...c.types[t], ...patch } } }));

  function play(type: TwitchEventType = previewType) {
    setPreviewType(type);
    restart();
    playAlertSound(cfg.sound, cfg.volume, theme.preset);
  }

  async function testInObs(type: TwitchEventType) {
    if (dirty) toast("Hinweis: Der Test nutzt die zuletzt gespeicherten Einstellungen – kurz warten, bis gespeichert ist.");
    const res = await fetch("/api/profile/overlay/control", {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ testAlert: type }),
    });
    if (res.ok) toast.success(`Test-Alert „${ALERT_TYPE_LABELS[type].label}“ geschickt – erscheint gleich ${embedded ? "im Studio-Bild" : "in OBS"}`);
    else toast.error("Test-Alert fehlgeschlagen");
  }

  const ally = allyAvailable && cfg.ally;
  // Allgemeine Farbe der festen Looks; bei „Wie Stil“ die Hauptfarbe des Stils.
  const baseAccent = cfg.style === "theme" ? (theme.accent ?? THEME_PRESETS[theme.preset].accent) : cfg.accent;

  return (
    <div className="space-y-4">
      <style>{SKIN_CSS}</style>
      <AlertStyles />

      {/* ── Twitch-Login ── */}
      {!connected && (
        <div className="rounded-xl p-4 border border-[#9146ff]/30 bg-[#9146ff]/[0.06] flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex-1">
            <p className="flex items-center gap-2 text-sm font-semibold text-white"><Bell className="w-4 h-4 text-[#bf94ff]" /> Alerts brauchen den Twitch-Login</p>
            <p className="text-xs text-gray-400 mt-1">
              Dein Kanalname reicht fürs Overlay – für Follower, Subs, Bits und Raids musst du dich einmal bei Twitch anmelden
              (nur Lesezugriff). Einrichten und testen kannst du hier schon jetzt.
            </p>
          </div>
          <a href={LOGIN_URL} {...(embedded ? { target: "_blank", rel: "noreferrer" } : {})} className="shrink-0 inline-flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg bg-[#9146ff] hover:bg-[#a970ff] text-white font-medium transition-colors">
            <Tv2 className="w-4 h-4" /> Mit Twitch anmelden
          </a>
        </div>
      )}

      {/* ── Vorschau ── */}
      <div className={box}>
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <h2 className={`${sectionTitle} mr-auto`}>Vorschau</h2>
          <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer mr-2">
            <input type="checkbox" checked={cfg.enabled} onChange={e => set("enabled", e.target.checked)} className="accent-teal-500" />
            Alerts aktiv
          </label>
          {TWITCH_EVENT_TYPES.map(t => (
            <button key={t} type="button" onClick={() => play(t)}
              className={`flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg border transition-colors ${previewType === t ? "border-teal-500/50 bg-teal-500/15 text-teal-200" : "border-white/[0.08] text-gray-400 hover:text-gray-200"}`}>
              <Play className="w-3 h-3" /> {ALERT_TYPE_LABELS[t].label}
            </button>
          ))}
        </div>
        <StageBox>
          <Stage theme={theme}>
            <div style={alertSlotStyle({ ...cfg, ally })}>
              <AlertCard key={`${previewType}-${run}`} event={sample(previewType)} config={cfg} phase={phase} ally={ally} />
            </div>
          </Stage>
        </StageBox>
        <div className="flex flex-wrap items-center gap-2 mt-3">
          <span className="text-xs text-gray-500 mr-auto">{studio ? "Ins echte Overlay schicken:" : "Ins echte Overlay schicken (OBS bzw. OMA Hub Studio):"}</span>
          {TWITCH_EVENT_TYPES.map(t => (
            <button key={t} type="button" onClick={() => testInObs(t)} disabled={!connected}
              title={connected ? undefined : "Erst mit Twitch anmelden"}
              className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg border border-white/[0.08] text-gray-400 hover:text-gray-200 hover:border-white/20 transition-colors disabled:opacity-40">
              <Send className="w-3 h-3" /> {ALERT_TYPE_LABELS[t].label}
            </button>
          ))}
        </div>
      </div>

      {lookPicker && (
        <div className={box}>
          <h2 className={`${sectionTitle} mb-3 flex items-center gap-1.5`}><Sparkles className="w-3.5 h-3.5 text-teal-300" /> Look &amp; Ton</h2>
          {lookPicker}
        </div>
      )}

      {/* ── Anpassen ── */}
      <div className={`${box} grid md:grid-cols-2 gap-x-8 gap-y-5`}>
        <div>
          <h3 className={`${sectionTitle} mb-2`}>Position</h3>
          <div className="flex rounded-lg border border-white/[0.08] overflow-hidden text-xs w-fit">
            {ALERT_POSITIONS.map(p => (
              <button key={p.key} type="button" onClick={() => { set("position", p.key); restart(); }}
                className={`px-3 py-1.5 transition-colors ${cfg.position === p.key ? "bg-teal-500/20 text-teal-200" : "text-gray-400 hover:text-gray-200"}`}>
                {p.label}
              </button>
            ))}
          </div>
          {cfg.style === "toast" && <p className="text-[11px] text-gray-500 mt-1">„Dezent“ erscheint am rechten Rand.</p>}
        </div>
        <div>
          <h3 className={`${sectionTitle} mb-2`}>Anzeigedauer: {cfg.durationSec} s</h3>
          <input type="range" min={3} max={20} value={cfg.durationSec} onChange={e => set("durationSec", Number(e.target.value))} className="w-full accent-teal-500" />
        </div>
        <div>
          <h3 className={`${sectionTitle} mb-2`}>Lautstärke</h3>
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-gray-500 shrink-0" />
            <input type="range" min={0} max={100} value={cfg.volume} onChange={e => set("volume", Number(e.target.value))}
              disabled={cfg.sound === "none"} className="flex-1 accent-teal-500 disabled:opacity-40" aria-label="Lautstärke" />
            <button type="button" onClick={() => playAlertSound(cfg.sound, cfg.volume, theme.preset)} disabled={cfg.sound === "none"}
              className="p-1.5 rounded-lg border border-white/[0.08] text-gray-400 hover:text-white disabled:opacity-40" title="Probehören">
              <Play className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[11px] text-gray-500 mt-1">
            {embedded
              ? "Im Studio unter Einrichten → Lautstärken „Ton der Browserquellen“ eingeschaltet lassen (Standard)."
              : "In OBS muss die Browserquelle Ton ausgeben dürfen (Standard)."}
          </p>
        </div>
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
            <input type="checkbox" checked={cfg.showAvatar} onChange={e => set("showAvatar", e.target.checked)} className="accent-teal-500" />
            Profilbild der Person zeigen
          </label>
          <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
            <input type="checkbox" checked={cfg.showMessage} onChange={e => set("showMessage", e.target.checked)} className="accent-teal-500" />
            Nachricht zu Sub/Bits zeigen <span className="text-[11px] text-gray-500">(ungefiltert)</span>
          </label>
          {allyAvailable && (
            <div>
              <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
                <input type="checkbox" checked={cfg.ally} onChange={e => { set("ally", e.target.checked); restart(); }} className="accent-teal-500" />
                ALLY jubelt mit
              </label>
              <p className="text-[11px] text-gray-500 mt-0.5 pl-5">
                Er schaut über der Meldung ins Bild und zeigt auf seinem Bildschirm, was los ist. Bei vielen Followern auf einmal macht er kurz Pause.
                Bei Events kommt er auch zum Start, zu deinen Siegen und zur Siegerehrung.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ── Je Ereignis ── */}
      <div className={box}>
        <h2 className={`${sectionTitle} mb-1`}>Texte je Ereignis</h2>
        <p className="text-xs text-gray-500 mb-3">
          Platzhalter: <code className="text-teal-300">{"{name}"}</code>, <code className="text-teal-300">{"{amount}"}</code> (Anzahl, Bits, Zuschauer, Monate),{" "}
          <code className="text-teal-300">{"{tier}"}</code>
        </p>
        <div className="space-y-3">
          {TWITCH_EVENT_TYPES.map(t => {
            const tc = cfg.types[t];
            const meta = ALERT_TYPE_LABELS[t];
            return (
              <div key={t} className={`rounded-xl border border-white/[0.06] p-3 grid gap-3 sm:grid-cols-[150px_1fr_auto] items-center ${tc.enabled ? "" : "opacity-60"}`}>
                <label className="flex items-center gap-2 text-sm text-gray-200 font-medium cursor-pointer">
                  <input type="checkbox" checked={tc.enabled} onChange={e => setType(t, { enabled: e.target.checked })} className="accent-teal-500" />
                  {meta.label}
                </label>
                <input value={tc.text} maxLength={ALERT_TEXT_MAX} onChange={e => setType(t, { text: e.target.value })}
                  placeholder={DEFAULT_ALERT_CONFIG.types[t].text} className="input-glass !py-1.5 text-sm" />
                <div className="flex items-center gap-2 flex-wrap">
                  {meta.amountHint && (
                    <label className="flex items-center gap-1.5 text-[11px] text-gray-500" title={meta.amountHint}>
                      ab
                      <input type="number" min={1} value={Math.max(1, tc.min)} onChange={e => setType(t, { min: Number(e.target.value) })}
                        className="input-glass !w-20 !py-1 text-sm" />
                    </label>
                  )}
                  <span className="flex items-center gap-1">
                    <label className="relative w-7 h-7 rounded-full overflow-hidden border-2 border-white/20 cursor-pointer"
                      style={{ background: tc.accent ?? baseAccent }} title="Eigene Farbe für dieses Ereignis">
                      <input type="color" value={tc.accent ?? baseAccent} onChange={e => setType(t, { accent: e.target.value })}
                        className="absolute inset-0 opacity-0 cursor-pointer" aria-label={`Farbe ${meta.label}`} />
                    </label>
                    {tc.accent && (
                      <button type="button" onClick={() => setType(t, { accent: null })} className="text-gray-500 hover:text-white" title="Wieder die allgemeine Farbe nutzen">
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </span>
                  <button type="button" onClick={() => play(t)} className="p-1.5 rounded-lg border border-white/[0.08] text-gray-400 hover:text-white" title="Vorschau">
                    <Play className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Follower-Ziel ── */}
      <div className={box}>
        <h2 className={`${sectionTitle} mb-1 flex items-center gap-1.5`}><Target className="w-3.5 h-3.5" /> Follower-Ziel</h2>
        <p className="text-xs text-gray-500 mb-3">
          Für die Kachel „Follower-Ziel“ (Position unter {studio ? "Im Spiel → Twitch" : "Szenen → Im Spiel → Twitch-Kacheln"}). Leer lassen = nur die Follower-Zahl zeigen.
        </p>
        <input type="number" min={1} value={goal} onChange={e => setGoal(e.target.value)} placeholder="z.B. 1000" className="input-glass !w-48" />
      </div>

    </div>
  );
}
