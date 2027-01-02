import type { ReactNode } from "react";
import { ArrowLeft, ChevronRight, Repeat } from "@/components/icons";
import { CLIP_SOURCE_OPTIONS } from "@/components/overlay/editorOptions";
import { CameraAspectPicker, CameraStylePicker, GreenscreenSwitch, NameSubInput, SocialLinksEditor } from "@/components/overlay/FrameSettingsPanel";
import { CAMERA_WIDTH, emptyFrameLayout, isGreenscreen } from "@/components/overlay/frames";
import { defaultProfileLayout, defaultStreamerEventLayout } from "@/components/overlay/layout";
import { VariantSketch } from "@/components/overlay/SceneWidgetsEditor";
import {
  CAMERA_SLOTS, CAMERA_SLOT_LABELS, CAMERA_VARIANTS, PAUSE_SLOTS, PAUSE_SLOT_LABELS, defaultCameraScene, defaultClipLayout, defaultPauseLayout, type CameraVariant,
} from "@/components/overlay/sceneLayouts";
import { DEFAULT_MUSIC, hasMusic } from "@/components/overlay/sceneMusic";
import { defaultTwitchLayout } from "@/components/overlay/twitchTypes";
import { rescaled } from "@/components/overlay/layout";
import { DEFAULT_INTRO_TEXT, DEFAULT_OUTRO_TEXT, DEFAULT_PAUSE_TEXT, type OverlayScene } from "@/components/overlay/types";
import type { Draft } from "./draft";
import {
  CHAT_FRAME, PAUSE_TITLE, alertElement, cycleOf, setCycle, elementsOf, entryOf, layoutOf, patchEntry, setElement, setSlot, sizeOf, stackOf, type Elem, type Parked, type View,
} from "./elements";
import { TEXT_OF, baseText, cameraOf, patchScene, sceneChanged, setBaseText, setSceneElement, type StudioInfo, type StudioScene } from "./studio";
import { Card, Range, ResetButton, SizeRow, Switch, TextRow, Toggle } from "./ui";

/**
 * Rechte Spalte unter „Szenen“: ohne Auswahl die Liste aller Elemente der Szene, sonst nur die Einstellungen des
 * ausgewählten. Für eine einzelne Studio-Szene wird nur an- und ausgeschaltet; Plätze und Größen gelten überall.
 */

const DEFAULT_TEXT = { pause: DEFAULT_PAUSE_TEXT, intro: DEFAULT_INTRO_TEXT, outro: DEFAULT_OUTRO_TEXT };
const VARIANT: Record<CameraVariant, [string, string]> = {
  solo: ["Nur Kamera", "groß in der Mitte"], info: ["Kamera + Infos", "rechts zwei Plätze"], chat: ["Kamera + Chat", "rechts dein Multichat"],
};
const DEFAULT_CYCLE = { onSec: 10, offSec: 6 };

export type ScenePanelProps = {
  draft: Draft; change: (fn: (d: Draft) => Draft) => void; info: StudioInfo; parked: Parked;
  scene: OverlayScene; view: View; studioScene: StudioScene | null;
  selected: string | null; onSelect: (key: string | null) => void;
  onAllScenes: () => void;
};

/** Elemente, die in dieser Ansicht zur Wahl stehen, und ob sie dort gerade an sind. */
export function sceneElements({ draft, scene, view, studioScene }: Pick<ScenePanelProps, "draft" | "scene" | "view" | "studioScene">) {
  const list = elementsOf(draft, scene, view);
  const elements = studioScene ? [...list, alertElement(draft)] : list;
  const isOn = (el: Elem) => studioScene?.els[el.key] ?? el.on;
  return { elements, isOn };
}

export default function ScenePanel(p: ScenePanelProps) {
  const { draft: d, change, info, scene, view, studioScene, selected, onSelect } = p;
  const { elements, isOn } = sceneElements(p);
  const switchTo = (el: Elem, on: boolean) => change(x => (studioScene
    ? setSceneElement(x, x.studio.scenes.find(s => s.id === studioScene.id) ?? studioScene, el.key, on, el.on)
    : setElement(x, scene, el, on, p.parked)));
  const textKey = TEXT_OF[scene];

  const extra = scene === "pause" ? [PAUSE_TITLE] : scene === "camera" && d.cameraScene.variant === "chat" ? [CHAT_FRAME] : [];
  const el = [...elements, ...extra].find(x => x.key === selected);
  const isCamera = scene === "camera" && selected === "camera";
  if (el || isCamera) {
    const fixed = !el || extra.includes(el);
    return (
      <>
        <button type="button" className="ed-back" onClick={() => onSelect(null)}><ArrowLeft className="w-4 h-4" /> Alle Elemente</button>
        <Card title={el?.label ?? "Kamera"} action={!fixed && el && <Switch checked={isOn(el)} onChange={v => switchTo(el, v)} label={`${el.label} zeigen`} disabled={info.locked.includes(el.key)} />} hint={el?.hint}>
          {el && info.locked.includes(el.key) && <p className="ed-hint">Die Event-Leitung blendet das gerade in allen Overlays aus.</p>}
          {studioScene ? <SceneOnly {...p} el={el ?? null} /> : <ElementSettings {...p} elKey={selected!} el={el ?? null} on={el ? isOn(el) : true} />}
        </Card>
      </>
    );
  }

  const groups = [...new Set(elements.map(x => x.group))];
  return (
    <>
      {scene === "camera" && !studioScene && <VariantCard draft={d} change={change} />}
      {textKey && (
        <Card>
          {studioScene
            ? <TextRow label={`Text nur in „${studioScene.name}“`} value={studioScene.text} placeholder={baseText(d, textKey) || DEFAULT_TEXT[textKey]} onChange={text => change(x => patchScene(x, studioScene.id, { text }))} />
            : <TextRow label={scene === "clips" ? "Text (derselbe wie in der Pause)" : "Text"} value={baseText(d, textKey)} placeholder={DEFAULT_TEXT[textKey]} onChange={v => change(x => setBaseText(x, textKey, v))} />}
        </Card>
      )}
      {!studioScene && hasMusic(scene) && <MusicCard draft={d} change={change} />}
      {groups.map(g => (
        <section key={g} className="glass ed-list">
          <h2>{g}</h2>
          {elements.filter(x => x.group === g).map(x => {
            const own = !!studioScene && studioScene.els[x.key] !== undefined && studioScene.els[x.key] !== x.on;
            return (
              <div key={x.key} className="ed-row">
                <Switch checked={isOn(x)} onChange={v => switchTo(x, v)} label={x.label} disabled={info.locked.includes(x.key)} />
                <button type="button" onClick={() => onSelect(x.key)}>
                  <x.icon className="ed-ico w-4 h-4 shrink-0" />
                  <span className="ed-row-text"><strong>{x.label}{own && <i className="ed-dot" title="Nur in dieser Szene anders" />}</strong>{x.hint && <small>{x.hint}</small>}</span>
                  <ChevronRight className="ed-ico w-4 h-4 shrink-0" />
                </button>
              </div>
            );
          })}
        </section>
      ))}
      {studioScene
        ? sceneChanged(studioScene) && <ResetButton label="Alles wieder wie in allen Szenen" onClick={() => change(x => patchScene(x, studioScene.id, { look: { preset: "", background: "" }, text: "", els: {} }))} />
        : <ResetButton label="Diese Szene auf Standard" onClick={() => change(x => resetScene(x, scene, view))} />}
    </>
  );
}

function MusicCard({ draft: d, change }: Pick<ScenePanelProps, "draft" | "change">) {
  const set = (music: number) => change(x => ({ ...x, clips: { ...x.clips, music } }));
  return (
    <Card title="Musik" hint="Gilt für Pause, Intro, Outro und Rewind. Streamst du ein Event, läuft in Intro, Pause und zur Siegerehrung der Event-Song. Zwischen den Clips gibt es kurze Klänge. Dein OBS-Link hat auf oma-app.de eine eigene Einstellung.">
      <Toggle checked={d.clips.music > 0} onChange={on => set(on ? DEFAULT_MUSIC : 0)} label="Musik abspielen" hint="Haben deine Clips Ton, pausiert das Lied. Die Vorschau bleibt still. Mach deine eigene Musik in diesen Szenen aus, sonst läuft beides." />
      {d.clips.music > 0 && <Range label="Lautstärke" unit="%" min={5} max={100} value={d.clips.music} onChange={set} />}
    </Card>
  );
}

function resetScene(d: Draft, scene: OverlayScene, view: View): Draft {
  if (scene === "pause") return { ...d, pauseLayout: defaultPauseLayout(), pauseFrameLayout: emptyFrameLayout() };
  if (scene === "camera") return { ...d, cameraScene: defaultCameraScene() };
  if (scene !== "gameplay") return { ...d, clipLayout: defaultClipLayout() };
  const layouts = view === "event" ? { event: defaultStreamerEventLayout() } : { profile: defaultProfileLayout() };
  return { ...d, ...layouts, twitchLayout: defaultTwitchLayout(), frameLayout: emptyFrameLayout(), studio: { ...d.studio, hidden: [], camFrame: { show: "", follow: true } } };
}

/** Auswahl in einer einzelnen Studio-Szene: Plätze und Größen stehen bei „Alle Szenen“. */
function SceneOnly({ el, studioScene, draft, change, scene, onAllScenes }: ScenePanelProps & { el: Elem | null }) {
  const k = TEXT_OF[scene];
  const isTitle = el?.key === "title" || el?.key === "pausetitle";
  return (
    <div className="space-y-3">
      {isTitle && k && studioScene && <TextRow label={`Text nur in „${studioScene.name}“`} value={studioScene.text} placeholder={baseText(draft, k) || DEFAULT_TEXT[k]} onChange={text => change(x => patchScene(x, studioScene.id, { text }))} />}
      {el && el.key !== "pausetitle" && el.key !== "chatframe" && <p className="ed-hint">Der Schalter gilt nur in „{studioScene?.name}“.</p>}
      <p className="ed-hint">Platz, Größe und Inhalt sind in allen Szenen gleich.</p>
      <button type="button" className="ed-btn" onClick={onAllScenes}>Für alle Szenen einstellen</button>
    </div>
  );
}

function VariantCard({ draft, change }: Pick<ScenePanelProps, "draft" | "change">) {
  return (
    <Card title="Aufbau">
      <div className="ed-variants" role="radiogroup" aria-label="Aufbau der Kamera-Szene">
        {CAMERA_VARIANTS.map(v => (
          <button key={v} type="button" role="radio" aria-checked={draft.cameraScene.variant === v} className="ed-choice"
            onClick={() => change(d => ({ ...d, cameraScene: { ...d.cameraScene, variant: v } }))}>
            <VariantSketch variant={v} /><strong>{VARIANT[v][0]}</strong><small>{VARIANT[v][1]}</small>
          </button>
        ))}
      </div>
    </Card>
  );
}

function ElementSettings(p: ScenePanelProps & { elKey: string; el: Elem | null; on: boolean }): ReactNode {
  const { draft: d, change, scene, elKey: key, el, on } = p;
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => change(x => ({ ...x, [k]: v }));
  const clips = (patch: Partial<Draft["clips"]>) => change(x => ({ ...x, clips: { ...x.clips, ...patch } }));

  if (key === "chatframe") return <p className="ed-hint">Hier liegt der Multichat des Studios. Schaltest du ihn ein oder wählst diesen Aufbau, setzt ihn das Programm von selbst in den Rahmen. Kanäle und Aussehen stellst du unter Einrichten → Chat &amp; Overlay → Multichat ein.</p>;
  if (key === "pausetitle" || key === "title") {
    const k = TEXT_OF[scene];
    return k && <TextRow label={scene === "clips" ? "Text (derselbe wie in der Pause)" : "Text"} value={baseText(d, k)} placeholder={DEFAULT_TEXT[k]} onChange={v => change(x => setBaseText(x, k, v))} />;
  }
  if (key === "camera" && scene === "camera") return <CameraSceneSettings draft={d} change={change} />;
  if (key === "player" || (key === "clips" && scene === "pause")) return (
    <div className="space-y-4">
      {key === "player" && (
        <div className="grid grid-cols-2 gap-2">
          {CLIP_SOURCE_OPTIONS.map(o => <button key={o.key} type="button" className="ed-choice" aria-pressed={d.clips.source === o.key} onClick={() => clips({ source: o.key })}><strong>{o.label}</strong><small>{o.hint}</small></button>)}
        </div>
      )}
      <Toggle checked={!d.clips.muted} onChange={v => clips({ muted: !v })} label="Clips mit Ton" hint="Läuft in einem Clip geschützte Musik, kann Twitch deinen Stream stummschalten. Die Vorschau bleibt still." />
      <Toggle checked={d.clips.mature} onChange={mature => clips({ mature })} label="Clips ab 18 zeigen" hint="Auch aus Spielen ab 18 und von Kanälen mit Inhaltskennzeichnung." />
      <p className="ed-hint">Deine eigenen Clips gibst du unter „Community“ frei.</p>
    </div>
  );
  if (!on && el && el.slot === undefined) return <p className="ed-hint">Gerade aus. Schalte es oben ein, um es einzustellen.</p>;
  if (el?.slot !== undefined) return <SlotSettings {...p} el={el} />;

  const content = key === "nameplate" || key === "brand" ? (
    <div className="space-y-4">
      <div className="ed-field"><span>Zweite Zeile unter deinem Namen</span><NameSubInput value={d.frames.nameSub} onChange={nameSub => set("frames", { ...d.frames, nameSub })} /></div>
      <Toggle checked={d.togetherHint} onChange={v => set("togetherHint", v)} label="„Gemeinsam live mit …“ zeigen" hint="Solange du mit anderen streamst, mit dem Link zu allen Streams. Gilt auch für die Fußzeile in Pause und Clips." />
      <Toggle checked={d.statusHint} onChange={v => set("statusHint", v)} label="Turnierstand zeigen" hint="Spielst du selbst mit: dein Platz und dein nächstes Match." />
    </div>
  )
    : key === "socials" ? <div className="ed-field"><span>Deine Kanäle</span><SocialLinksEditor value={d.frames.socials} onChange={socials => set("frames", { ...d.frames, socials })} /></div>
      : key === "followGoal" ? (
        <label className="ed-field"><span>Dein Ziel</span>
          <input type="number" min={1} className="input-glass" value={d.followGoal ?? ""} placeholder="leer = nur die Zahl deiner Follower" onChange={e => set("followGoal", Number(e.target.value) > 0 ? Math.round(Number(e.target.value)) : null)} />
        </label>
      ) : null;
  if (!el?.field) return content ?? <p className="ed-hint">Steht an einem festen Platz. Mehr gibt es hier nicht einzustellen.</p>;

  const { field } = el;
  const entry = entryOf(d, field, key);
  if (key === "camera") return <FrameSettings {...p} field={field as "frameLayout" | "pauseFrameLayout"} />;
  if (!entry) return content;
  const stack = stackOf(d, field, key);
  const cycle = cycleOf(d, field, key);
  return (
    <div className="space-y-4">
      {content}
      <SizeRow value={entry.scale} onChange={scale => change(x => patchEntry(x, field, stack, rescaled(entry, scale, sizeOf(x, field, key))))} />
      {stack.length > 1 && (
        <div>
          <p className="ed-hint flex items-center gap-1.5"><Repeat className="w-3.5 h-3.5" /> Wechselt sich ab mit {stack.filter(k => k !== key).map(k => elementsOf(d, scene, p.view).find(x => x.key === k)?.label ?? k).join(", ")}.</p>
          <Range label="Wechsel alle" unit="Sekunden" min={4} max={60} value={layoutOf(d, field).rotateSeconds} onChange={rotateSeconds => change(x => ({ ...x, [field]: { ...layoutOf(x, field), rotateSeconds } }))} />
        </div>
      )}
      {key !== "brand" && (field === "profile" || field === "event") && stack.length < 2 && <p className="ed-hint">Zieh die Kachel im Bild auf eine andere, dann wechseln sich beide ab.</p>}
      <Toggle checked={!!cycle} onChange={v => change(x => setCycle(x, field, key, v ? { ...DEFAULT_CYCLE } : undefined))} label="Nur zeitweise zeigen" />
      {cycle && (
        <div className="grid grid-cols-2 gap-3">
          <Range label="Zu sehen" unit="s" min={2} max={120} value={cycle.onSec} onChange={onSec => change(x => setCycle(x, field, key, { ...cycle, onSec }))} />
          <Range label="Ausgeblendet" unit="s" min={2} max={300} value={cycle.offSec} onChange={offSec => change(x => setCycle(x, field, key, { ...cycle, offSec }))} />
        </div>
      )}
    </div>
  );
}

/** Platz eines Widgets in Pause oder Kamera – dasselbe wie Ziehen im Bild. */
function SlotSettings({ draft: d, change, scene, el }: ScenePanelProps & { el: Elem }) {
  const cam = scene === "camera";
  const slots = cam ? CAMERA_SLOTS.map(k => [k, CAMERA_SLOT_LABELS[k]] as const) : PAUSE_SLOTS.map(k => [k, PAUSE_SLOT_LABELS[k]] as const);
  const shared = el.slot && Object.values(cam ? d.cameraScene.slots : d.pauseLayout.slots).filter(s => s === el.slot).length > 1;
  const rotate = cam ? d.cameraScene.rotateSeconds : d.pauseLayout.rotateSeconds;
  return (
    <div className="space-y-4">
      <div className="ed-field"><span>Platz</span>
        <div className="ed-spots" data-cam={cam || undefined} role="radiogroup" aria-label="Platz">
          {slots.map(([k, label]) => <button key={k} type="button" role="radio" aria-checked={el.slot === k} data-at={k} onClick={() => change(x => setSlot(x, scene, el.key, k))}>{label}</button>)}
        </div>
      </div>
      {shared && <Range label="Wechsel auf diesem Platz alle" unit="Sekunden" min={6} max={60} step={2} value={rotate}
        onChange={rotateSeconds => change(x => (cam ? { ...x, cameraScene: { ...x.cameraScene, rotateSeconds } } : { ...x, pauseLayout: { ...x.pauseLayout, rotateSeconds } }))} />}
    </div>
  );
}

/** Kamera-Rahmen im Spiel und in der Pause. Folgt er der Kamera, bleiben nur Stil und der Schalter dafür. */
function FrameSettings({ draft: d, change, info, scene, field }: ScenePanelProps & { field: "frameLayout" | "pauseFrameLayout" }) {
  const entry = d[field].elements.camera;
  const follow = d.studio.camFrame.follow;
  const cam = cameraOf(d, info, null, scene);
  const frames = (patch: Partial<Draft["frames"]>) => change(x => ({ ...x, frames: { ...x.frames, ...patch } }));
  return (
    <div className="space-y-4">
      <Toggle checked={follow} onChange={v => change(x => ({ ...x, studio: { ...x.studio, camFrame: { ...x.studio.camFrame, follow: v } } }))} label="Folgt deiner Kamera"
        hint={follow && cam === null ? "Hier ist gerade keine Kamera im Bild, darum auch kein Rahmen." : "Lage, Größe und Form kommen von der Kamera im Studio."} />
      <div className="ed-field"><span>Stil des Rahmens</span><CameraStylePicker value={d.frames.style} onChange={style => frames({ style })} /></div>
      {!follow && entry && (
        <>
          <Range label="Breite" unit="px" min={CAMERA_WIDTH.min} max={CAMERA_WIDTH.max} step={8} value={entry.w ?? CAMERA_WIDTH.default} onChange={w => change(x => {
            // Beim Vergrößern im Bild bleiben
            const size = sizeOf(x, field, "camera");
            const max = (px: number, full: number) => Math.max(0, 100 - (px / full) * 100);
            const e = x[field].elements.camera!;
            return patchEntry(x, field, ["camera"], { w, x: Math.min(e.x, max(w, 1920)), y: Math.min(e.y, max(w * size.height / size.width, 1080)) });
          })} />
          <div className="ed-field"><span>Format</span><CameraAspectPicker value={d.frames.aspect} onChange={aspect => frames({ aspect })} /></div>
          <GreenscreenSwitch value={d.frames} onChange={v => change(x => ({ ...x, frames: v }))} scene={field === "frameLayout" ? "game" : "pause"} />
        </>
      )}
    </div>
  );
}

function CameraSceneSettings({ draft: d, change }: Pick<ScenePanelProps, "draft" | "change">) {
  const cut = isGreenscreen(d.frames, "camera");
  return (
    <div className="space-y-4">
      <p className="ed-hint">Hier hinein kommt deine Kamera. Im Studio setzt du sie mit „Kamera in den Rahmen setzen“ genau passend.</p>
      <GreenscreenSwitch value={d.frames} onChange={v => change(x => ({ ...x, frames: v }))} scene="camera" />
      {cut && (
        <div className="grid grid-cols-2 gap-2">
          {([["framed", "Im Rahmen", "vor deinem Hintergrund"], ["free", "Frei stehend", "ohne Rahmen, unten bündig"]] as const).map(([k, label, hint]) => (
            <button key={k} type="button" className="ed-choice" aria-pressed={d.cameraScene.greenscreenLook === k} onClick={() => change(x => ({ ...x, cameraScene: { ...x.cameraScene, greenscreenLook: k } }))}><strong>{label}</strong><small>{hint}</small></button>
          ))}
        </div>
      )}
    </div>
  );
}
