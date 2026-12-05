"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Play, Save, Loader2, Check, Tv2, Send, Volume2, Target, Bell, RotateCcw } from "@/components/icons";
import { AlertCard, AlertStyles, alertSlotStyle, playAlertSound, type AlertPhase } from "@/components/overlay/AlertCard";
import {
  ALERT_ACCENTS, ALERT_POSITIONS, ALERT_SOUNDS, ALERT_STYLES, ALERT_TEXT_MAX, ALERT_TYPE_LABELS, DEFAULT_ALERT_CONFIG,
  SAMPLE_EVENTS, TWITCH_EVENT_TYPES,
  type AlertConfig, type AlertStyle, type OverlayTwitchEvent, type TwitchEventType,
} from "@/components/overlay/twitchTypes";

const sectionTitle = "text-xs font-semibold text-gray-400 uppercase tracking-wide";
const LOGIN_URL = `/api/twitch/broadcaster/login?returnTo=${encodeURIComponent("/profile/overlay?tab=alerts")}`;

function sample(type: TwitchEventType): OverlayTwitchEvent {
  return { ...SAMPLE_EVENTS[type], id: `preview-${type}`, at: Date.now(), test: true };
}

/** 1920×1080-Bühne, auf die verfügbare Breite verkleinert. */
function Stage({ children, className = "", background = true }: { children: React.ReactNode; className?: string; background?: boolean }) {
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
      style={background ? {
        // Angedeutetes Gameplay: Alerts sollen auch über bunten Szenen lesbar bleiben.
        background: "radial-gradient(circle at 20% 30%, #2d4a3e 0%, transparent 45%), radial-gradient(circle at 80% 70%, #4a2d3e 0%, transparent 50%), linear-gradient(135deg, #1a2130, #0f1218 60%, #23201a)",
      } : undefined}>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, transform: `scale(${scale})`, transformOrigin: "0 0", fontFamily: "var(--font-display, 'Space Grotesk', sans-serif)", color: "#fff" }}>
        {children}
      </div>
    </div>
  );
}

/**
 * Reiter "Alerts" der Overlay-Einstellungen: Designvorschläge, Live-Vorschau, Farbe, Position,
 * Dauer, Ton, Texte je Ereignis, Follower-Ziel — und Test-Alerts direkt ins OBS-Overlay.
 */
export default function AlertSettings({
  initialAlerts, initialFollowGoal, connected,
}: { initialAlerts: AlertConfig; initialFollowGoal: number | null; connected: boolean }) {
  const [cfg, setCfg] = useState(initialAlerts);
  const [goal, setGoal] = useState(initialFollowGoal ? String(initialFollowGoal) : "");
  const [saved, setSaved] = useState(() => JSON.stringify({ a: initialAlerts, g: initialFollowGoal ? String(initialFollowGoal) : "" }));
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify({ a: cfg, g: goal }) !== saved;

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
    playAlertSound(cfg.sound, cfg.volume);
  }

  function pickStyle(style: AlertStyle) {
    set("style", style);
    restart();
  }

  async function save() {
    setSaving(true);
    try {
      const res = await fetch("/api/profile/overlay", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alerts: cfg, followGoal: goal.trim() ? Number(goal) : null }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(data.error ?? "Speichern fehlgeschlagen"); return; }
      const nextGoal = data.followGoal ? String(data.followGoal) : "";
      setCfg(data.alerts);
      setGoal(nextGoal);
      setSaved(JSON.stringify({ a: data.alerts, g: nextGoal }));
      toast.success("Alerts gespeichert – offene OBS-Quellen übernehmen sie in wenigen Sekunden");
    } finally {
      setSaving(false);
    }
  }

  async function testInObs(type: TwitchEventType) {
    if (dirty) toast("Hinweis: Der Test nutzt die zuletzt gespeicherten Einstellungen.");
    const res = await fetch("/api/profile/overlay/control", {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ testAlert: type }),
    });
    if (res.ok) toast.success(`Test-Alert „${ALERT_TYPE_LABELS[type].label}“ geschickt – erscheint gleich in OBS`);
    else toast.error("Test-Alert fehlgeschlagen");
  }

  const swatch = (color: string, active: boolean, onClick: () => void) => (
    <button key={color} type="button" onClick={onClick} title={color}
      className={`w-7 h-7 rounded-full border-2 transition-transform ${active ? "border-white scale-110" : "border-transparent hover:scale-105"}`}
      style={{ background: color }} />
  );

  return (
    <div className="space-y-4">
      <AlertStyles />

      {/* ── Twitch-Login ── */}
      {!connected && (
        <div className="glass rounded-2xl p-5 border border-[#9146ff]/30 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex-1">
            <p className="flex items-center gap-2 text-sm font-semibold text-white"><Bell className="w-4 h-4 text-[#bf94ff]" /> Alerts brauchen den Twitch-Login</p>
            <p className="text-xs text-gray-400 mt-1">
              Dein Kanalname reicht fürs Overlay – für Follower, Subs, Bits und Raids musst du dich einmal bei Twitch anmelden
              (nur Lesezugriff). Einrichten und testen kannst du hier schon jetzt.
            </p>
          </div>
          <a href={LOGIN_URL} className="shrink-0 inline-flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg bg-[#9146ff] hover:bg-[#a970ff] text-white font-medium transition-colors">
            <Tv2 className="w-4 h-4" /> Mit Twitch anmelden
          </a>
        </div>
      )}

      {/* ── Designvorschläge ── */}
      <div className="glass rounded-2xl p-5">
        <div className="flex items-center justify-between gap-3 mb-1">
          <h2 className={sectionTitle}>Design wählen</h2>
          <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
            <input type="checkbox" checked={cfg.enabled} onChange={e => set("enabled", e.target.checked)} className="accent-teal-500" />
            Alerts aktiv
          </label>
        </div>
        <p className="text-xs text-gray-500 mb-3">Fünf Vorschläge im OMA-Stil – Farbe, Texte und Ton passt du darunter an.</p>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {ALERT_STYLES.map(s => {
            const active = cfg.style === s.key;
            const styleCfg = { ...cfg, style: s.key, position: "center" as const };
            return (
              <button key={s.key} type="button" onClick={() => pickStyle(s.key)}
                className={`text-left rounded-xl border p-2 transition-all ${active ? "border-teal-400/60 bg-teal-500/10" : "border-white/[0.08] hover:border-white/20"}`}>
                <Stage>
                  <div style={alertSlotStyle(styleCfg)}>
                    <AlertCard key={`${s.key}-${active ? run : 0}`} event={sample("follow")} config={styleCfg} phase="in" />
                  </div>
                </Stage>
                <p className={`mt-2 text-sm font-semibold flex items-center gap-1.5 ${active ? "text-teal-300" : "text-gray-200"}`}>
                  {active && <Check className="w-3.5 h-3.5" />}{s.label}
                </p>
                <p className="text-[11px] text-gray-500 leading-snug">{s.hint}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Vorschau ── */}
      <div className="glass rounded-2xl p-5">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <h2 className={`${sectionTitle} mr-auto`}>Vorschau</h2>
          {TWITCH_EVENT_TYPES.map(t => (
            <button key={t} type="button" onClick={() => play(t)}
              className={`flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg border transition-colors ${previewType === t ? "border-teal-500/50 bg-teal-500/15 text-teal-200" : "border-white/[0.08] text-gray-400 hover:text-gray-200"}`}>
              <Play className="w-3 h-3" /> {ALERT_TYPE_LABELS[t].label}
            </button>
          ))}
        </div>
        <Stage>
          <div style={alertSlotStyle(cfg)}>
            <AlertCard key={`${previewType}-${run}`} event={sample(previewType)} config={cfg} phase={phase} />
          </div>
        </Stage>
        <div className="flex flex-wrap items-center gap-2 mt-3">
          <span className="text-xs text-gray-500 mr-auto">Ins echte Overlay schicken (OBS bzw. OMA Hub Studio):</span>
          {TWITCH_EVENT_TYPES.map(t => (
            <button key={t} type="button" onClick={() => testInObs(t)} disabled={!connected}
              title={connected ? undefined : "Erst mit Twitch anmelden"}
              className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg border border-white/[0.08] text-gray-400 hover:text-gray-200 hover:border-white/20 transition-colors disabled:opacity-40">
              <Send className="w-3 h-3" /> {ALERT_TYPE_LABELS[t].label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Anpassen ── */}
      <div className="glass rounded-2xl p-5 grid md:grid-cols-2 gap-x-8 gap-y-5">
        <div>
          <h3 className={`${sectionTitle} mb-2`}>Farbe</h3>
          <div className="flex flex-wrap items-center gap-2">
            {ALERT_ACCENTS.map(c => swatch(c, cfg.accent === c, () => set("accent", c)))}
            <label className="relative w-7 h-7 rounded-full overflow-hidden border border-white/20 cursor-pointer" title="Eigene Farbe">
              <input type="color" value={cfg.accent} onChange={e => set("accent", e.target.value)} className="absolute -inset-2 w-12 h-12 cursor-pointer" />
            </label>
          </div>
        </div>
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
          <h3 className={`${sectionTitle} mb-2`}>Ton</h3>
          <div className="flex items-center gap-2">
            <select value={cfg.sound} onChange={e => set("sound", e.target.value as AlertConfig["sound"])} className="input-glass !w-auto !py-1.5 text-sm">
              {ALERT_SOUNDS.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
            <Volume2 className="w-4 h-4 text-gray-500 shrink-0" />
            <input type="range" min={0} max={100} value={cfg.volume} onChange={e => set("volume", Number(e.target.value))}
              disabled={cfg.sound === "none"} className="flex-1 accent-teal-500 disabled:opacity-40" />
            <button type="button" onClick={() => playAlertSound(cfg.sound, cfg.volume)} disabled={cfg.sound === "none"}
              className="p-1.5 rounded-lg border border-white/[0.08] text-gray-400 hover:text-white disabled:opacity-40" title="Probehören">
              <Play className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[11px] text-gray-500 mt-1">In OBS muss die Browserquelle Ton ausgeben dürfen (Standard).</p>
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
          <input type="checkbox" checked={cfg.showAvatar} onChange={e => set("showAvatar", e.target.checked)} className="accent-teal-500" />
          Profilbild der Person zeigen
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
          <input type="checkbox" checked={cfg.showMessage} onChange={e => set("showMessage", e.target.checked)} className="accent-teal-500" />
          Nachricht zu Sub/Bits zeigen <span className="text-[11px] text-gray-500">(ungefiltert)</span>
        </label>
      </div>

      {/* ── Je Ereignis ── */}
      <div className="glass rounded-2xl p-5">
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
                      style={{ background: tc.accent ?? cfg.accent }} title="Eigene Farbe für dieses Ereignis">
                      <input type="color" value={tc.accent ?? cfg.accent} onChange={e => setType(t, { accent: e.target.value })}
                        className="absolute inset-0 opacity-0 cursor-pointer" aria-label={`Farbe ${meta.label}`} />
                    </label>
                    {tc.accent && (
                      <button type="button" onClick={() => setType(t, { accent: null })} className="text-gray-500 hover:text-white" title="Allgemeine Farbe nutzen">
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
      <div className="glass rounded-2xl p-5">
        <h2 className={`${sectionTitle} mb-1 flex items-center gap-1.5`}><Target className="w-3.5 h-3.5" /> Follower-Ziel</h2>
        <p className="text-xs text-gray-500 mb-3">
          Für die Kachel „Follower-Ziel“ (Position unter Layout → Twitch-Kacheln). Leer lassen = nur die Follower-Zahl zeigen.
        </p>
        <input type="number" min={1} value={goal} onChange={e => setGoal(e.target.value)} placeholder="z.B. 1000" className="input-glass !w-48" />
      </div>

      <div className="sticky bottom-4 glass rounded-2xl p-3 flex items-center gap-3">
        <span className="text-xs text-gray-500 flex-1">{dirty ? "Ungespeicherte Änderungen an den Alerts" : "Alerts gespeichert"}</span>
        <button onClick={save} disabled={!dirty || saving}
          className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg bg-teal-500/15 border border-teal-500/40 text-teal-300 hover:bg-teal-500/25 transition-all font-medium disabled:opacity-40">
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          Speichern
        </button>
      </div>
    </div>
  );
}
