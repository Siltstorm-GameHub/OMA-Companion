import { Check, ChevronRight } from "@/components/icons";
import type { OverlayTheme } from "@/components/overlay/theme";
import { AlertPreview, TestButtons, TwitchNote } from "./AlertsPanel";
import type { Draft } from "./draft";
import { elementsOf, setElement, type Parked, type View } from "./elements";
import { PackGrid } from "./LookPanel";
import { cameraOf, type StudioInfo } from "./studio";
import { Card, Switch, Toggle } from "./ui";

export const QUICK_STEPS = ["Look", "Kacheln", "Kamera", "Alerts"] as const;

/** Schnellstart: in vier Schritten zum fertigen Overlay. Ändert dieselben Einstellungen wie die Bereiche daneben. */
export default function QuickStart({ step, onStep, onDone, draft, change, info, view, parked, theme, connected, saving, stage }: {
  step: number; onStep: (n: number) => void; onDone: () => void; draft: Draft; change: (fn: (d: Draft) => Draft) => void; info: StudioInfo; view: View; parked: Parked;
  theme: OverlayTheme; connected: boolean; saving: boolean; stage: HTMLElement | null;
}) {
  const last = step === QUICK_STEPS.length - 1;
  const list = elementsOf(draft, "gameplay", view);
  const rows = (group: string) => list.filter(e => e.group === group).map(e => (
    <div key={e.key} className="ed-row">
      <Switch checked={e.on} disabled={info.locked.includes(e.key)} label={e.label} onChange={on => change(d => setElement(d, "gameplay", e, on, parked))} />
      <div><e.icon className="ed-ico w-4 h-4 shrink-0" /><span className="ed-row-text"><strong>{e.label}</strong>{e.hint && <small>{e.hint}</small>}</span></div>
    </div>
  ));
  return (
    <>
      <ol className="ed-steps">
        {QUICK_STEPS.map((s, i) => <li key={s}><button type="button" aria-current={i === step ? "step" : undefined} data-done={i < step || undefined} onClick={() => onStep(i)}><i>{i < step ? <Check className="w-3.5 h-3.5" /> : i + 1}</i>{s}</button></li>)}
      </ol>
      {step === 0 && <Card title="Welcher Look passt zu dir?" hint="Gilt für alles: Kacheln, Hintergrund, Kamera-Rahmen und Alerts. Farben und Schrift kannst du später ändern."><PackGrid draft={draft} change={change} info={info} /></Card>}
      {step === 1 && (
        <>
          <section className="glass ed-list"><h2>Was soll im Spiel zu sehen sein?</h2>{rows("Kacheln")}</section>
          <section className="glass ed-list"><h2>Twitch</h2>{rows("Twitch")}</section>
          <p className="ed-hint">Zieh die Kacheln im Bild dorthin, wo sie dein Spiel nicht stören.</p>
        </>
      )}
      {step === 2 && (
        <>
          <section className="glass ed-list"><h2>Kamera im Spiel</h2>{rows("Kamera & Name")}</section>
          <Card>
            <Toggle checked={draft.studio.camFrame.follow} onChange={follow => change(d => ({ ...d, studio: { ...d.studio, camFrame: { ...d.studio.camFrame, follow } } }))} label="Rahmen folgt deiner Kamera"
              hint={!info.camera ? "Richte danach im Studio unter „Bild & Kamera“ deine Kamera ein, dann legt sich der Rahmen um sie." : cameraOf(draft, info, null, "gameplay") === null ? "In der Spiel-Szene ist gerade keine Kamera im Bild." : "Lage, Größe und Form kommen von der Kamera im Studio."} />
          </Card>
        </>
      )}
      {step === 3 && (
        <>
          <AlertPreview stage={stage} config={draft.alerts} theme={theme} ally={false} type="follow" run={0} />
          {!connected && <TwitchNote />}
          <Card title="Alerts zeigen" action={<Switch checked={draft.alerts.enabled} label="Alerts zeigen" onChange={enabled => change(d => ({ ...d, alerts: { ...d.alerts, enabled } }))} />} hint="Bei Followern, Subs, Bits und Raids. Aussehen und Ton folgen deinem Look.">
            <div className="ed-field"><span>Im Studio-Bild testen</span><TestButtons connected={connected} busy={saving} /></div>
          </Card>
        </>
      )}
      <div className="ed-quick-foot">
        {step > 0 && <button type="button" className="ed-btn" onClick={() => onStep(step - 1)}>Zurück</button>}
        <span className="grow" />
        {!last && <button type="button" className="ed-link" onClick={onDone}>Überspringen</button>}
        <button type="button" className="ed-btn primary" onClick={() => (last ? onDone() : onStep(step + 1))}>{last ? "Fertig" : <>Weiter <ChevronRight className="w-4 h-4" /></>}</button>
      </div>
    </>
  );
}
