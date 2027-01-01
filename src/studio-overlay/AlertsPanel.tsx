import { useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Play, RotateCcw, Send, Tv2 } from "@/components/icons";
import { AlertCard, AlertStyles, alertSlotStyle, playAlertSound } from "@/components/overlay/AlertCard";
import { ALERT_POSITIONS, ALERT_SOUNDS, ALERT_STYLES, ALERT_TEXT_MAX, ALERT_TYPE_LABELS, DEFAULT_ALERT_CONFIG, TWITCH_EVENT_TYPES, type AlertConfig, type TwitchEventType } from "@/components/overlay/twitchTypes";
import { SKIN_CSS, THEME_PRESETS, type OverlayTheme } from "@/components/overlay/theme";
import { AlertLookPicker, Stage as AlertStage, sample } from "@/app/(app)/(dashboard)/profile/overlay/AlertSettings";
import type { Draft } from "./draft";
import { Card, Fold, Pills, Range, Switch, Toggle } from "./ui";

const LOGIN_URL = `/api/twitch/broadcaster/login?returnTo=${encodeURIComponent("/profile/overlay?tab=alerts")}`;

/** Test-Alert ins laufende Overlay. Er nutzt den gespeicherten Stand. */
export async function sendTestAlert(type: TwitchEventType) {
  const res = await fetch("/api/profile/overlay/control", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ testAlert: type }) }).catch(() => null);
  if (res?.ok) toast.success(`Test-Alert „${ALERT_TYPE_LABELS[type].label}“ kommt gleich im Studio-Bild`);
  else toast.error((await res?.json().catch(() => null))?.error ?? "Test-Alert nicht ausgelöst");
}

export function TwitchNote() {
  return (
    <div className="ed-note">
      <p>Für Follower, Subs, Bits und Raids meldest du dich einmal auf oma-app.de mit Twitch an. Einrichten kannst du alles schon jetzt.</p>
      <a href={LOGIN_URL} target="_blank" rel="noreferrer" className="ed-btn"><Tv2 className="w-4 h-4" /> Anmelden</a>
    </div>
  );
}

export function TestButtons({ connected, busy }: { connected: boolean; busy: boolean }) {
  return (
    <div className="ed-pills">
      {TWITCH_EVENT_TYPES.map(t => <button key={t} type="button" disabled={!connected || busy} title={connected ? "Erscheint im Studio-Bild" : "Erst mit Twitch anmelden"} onClick={() => sendTestAlert(t)}><Send className="w-3 h-3 inline" /> {ALERT_TYPE_LABELS[t].label}</button>)}
    </div>
  );
}

/** Alert auf der Bühne; `run` zählt hoch und spielt ihn neu ab. */
export function AlertPreview({ stage, config, theme, ally, type, run }: { stage: HTMLElement | null; config: AlertConfig; theme: OverlayTheme; ally: boolean; type: TwitchEventType; run: number }) {
  if (!stage) return null;
  return createPortal(
    <div className="stage-box">
      <style>{SKIN_CSS}</style><AlertStyles />
      <AlertStage theme={theme}>
        <div style={alertSlotStyle({ ...config, ally })}><AlertCard key={`${type}-${run}-${config.position}-${config.style}`} event={sample(type)} config={config} phase="in" ally={ally} /></div>
      </AlertStage>
    </div>, stage);
}

export default function AlertsPanel({ draft, change, theme, connected, allyAvailable, saving, stage, fold, onFold }: {
  draft: Draft; change: (fn: (d: Draft) => Draft) => void; theme: OverlayTheme; connected: boolean; allyAvailable: boolean;
  /** Noch nicht gespeichert: Der Test würde den alten Stand zeigen. */
  saving: boolean;
  stage: HTMLElement | null; fold: string | null; onFold: (id: string | null) => void;
}) {
  const cfg = draft.alerts;
  const set = (patch: Partial<AlertConfig>) => change(d => ({ ...d, alerts: { ...d.alerts, ...patch } }));
  const setType = (t: TwitchEventType, patch: Partial<AlertConfig["types"][TwitchEventType]>) => change(d => ({ ...d, alerts: { ...d.alerts, types: { ...d.alerts.types, [t]: { ...d.alerts.types[t], ...patch } } } }));
  const [type, setPreview] = useState<TwitchEventType>("follow");
  const [run, setRun] = useState(0);
  const play = (t: TwitchEventType) => { setPreview(t); setRun(n => n + 1); playAlertSound(cfg.sound, cfg.volume, theme.preset); };
  const baseAccent = cfg.style === "theme" ? (theme.accent ?? THEME_PRESETS[theme.preset].accent) : cfg.accent;
  const texts = TWITCH_EVENT_TYPES.filter(t => JSON.stringify(cfg.types[t]) !== JSON.stringify(DEFAULT_ALERT_CONFIG.types[t])).length;

  return (
    <>
      <AlertPreview stage={stage} config={cfg} theme={theme} ally={allyAvailable && cfg.ally} type={type} run={run} />
      {!connected && <TwitchNote />}
      <Card title="Alerts zeigen" action={<Switch checked={cfg.enabled} onChange={enabled => set({ enabled })} label="Alerts zeigen" />}>
        <div className="space-y-4">
          <div className="ed-field"><span>Hier ansehen</span><div className="ed-pills">{TWITCH_EVENT_TYPES.map(t => <button key={t} type="button" onClick={() => play(t)}><Play className="w-3 h-3 inline" /> {ALERT_TYPE_LABELS[t].label}</button>)}</div></div>
          <div className="ed-field"><span>Im Studio-Bild testen</span><TestButtons connected={connected} busy={saving} /></div>
        </div>
      </Card>
      <Card>
        <div className="space-y-4">
          <div className="ed-field"><span>Wo im Bild</span><Pills label="Position" options={ALERT_POSITIONS} value={cfg.position} onChange={position => set({ position })} />
            {cfg.style === "toast" && <p className="ed-hint mt-1">„Dezent“ erscheint am rechten Rand.</p>}</div>
          <Range label="Anzeigedauer" unit="s" min={3} max={20} value={cfg.durationSec} onChange={durationSec => set({ durationSec })} />
          <Range label="Lautstärke" unit="%" min={0} max={100} value={cfg.volume} disabled={cfg.sound === "none"} onChange={volume => set({ volume })} />
        </div>
      </Card>
      <Fold id="alertlook" title="Look & Ton" changed={cfg.style !== "theme" || cfg.sound !== "theme"} value={`${ALERT_STYLES.find(s => s.key === cfg.style)?.label} · ${ALERT_SOUNDS.find(s => s.key === cfg.sound)?.label}`} open={fold} onOpen={onFold}>
        <AlertLookPicker value={cfg} theme={theme} onChange={v => change(d => ({ ...d, alerts: typeof v === "function" ? v(d.alerts) : v }))} />
      </Fold>
      <Fold id="alerttexte" title="Ereignisse & Texte" changed={texts > 0} value={texts ? `${texts} angepasst` : "alle fünf"} open={fold} onOpen={onFold}>
        <p className="ed-hint">{"{name}"} setzt den Namen ein, {"{amount}"} Anzahl, Bits, Zuschauer oder Monate, {"{tier}"} die Stufe.</p>
        <div className="space-y-3">
          {TWITCH_EVENT_TYPES.map(t => {
            const tc = cfg.types[t];
            const meta = ALERT_TYPE_LABELS[t];
            return (
              <div key={t} className="ed-event" data-off={!tc.enabled || undefined}>
                <div>
                  <Switch checked={tc.enabled} onChange={enabled => setType(t, { enabled })} label={meta.label} /><strong>{meta.label}</strong>
                  {meta.amountHint && <label title={meta.amountHint}>ab <input type="number" min={1} value={Math.max(1, tc.min)} onChange={e => setType(t, { min: Number(e.target.value) })} className="input-glass" /></label>}
                  <label className="ed-color" style={{ background: tc.accent ?? baseAccent }} title="Eigene Farbe"><input type="color" value={tc.accent ?? baseAccent} onChange={e => setType(t, { accent: e.target.value })} aria-label={`Farbe ${meta.label}`} /></label>
                  {tc.accent && <button type="button" title="Wieder die allgemeine Farbe" onClick={() => setType(t, { accent: null })}><RotateCcw className="w-3.5 h-3.5" /></button>}
                </div>
                <input value={tc.text} maxLength={ALERT_TEXT_MAX} placeholder={DEFAULT_ALERT_CONFIG.types[t].text} onChange={e => setType(t, { text: e.target.value })} className="input-glass" aria-label={`Text ${meta.label}`} />
              </div>
            );
          })}
        </div>
      </Fold>
      <Fold id="alertmehr" title="Bild & Nachricht" value={[cfg.showAvatar && "Profilbild", cfg.showMessage && "Nachricht", allyAvailable && cfg.ally && "ALLY"].filter(Boolean).join(", ") || "aus"} open={fold} onOpen={onFold}>
        <div className="space-y-3">
          <Toggle checked={cfg.showAvatar} onChange={showAvatar => set({ showAvatar })} label="Profilbild der Person" />
          <Toggle checked={cfg.showMessage} onChange={showMessage => set({ showMessage })} label="Nachricht zu Sub und Bits" hint="Wird ungefiltert gezeigt." />
          {allyAvailable && <Toggle checked={cfg.ally} onChange={ally => set({ ally })} label="ALLY jubelt mit" hint="Er schaut über der Meldung ins Bild, bei Events auch zum Start und zu deinen Siegen." />}
        </div>
      </Fold>
    </>
  );
}
