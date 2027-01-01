import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { Toaster } from "sonner";
import {
  Sparkles, Camera, Bell, Gamepad2, Moon, Clapperboard, MessageCircle, Wand2, Zap, Loader2, Check, RotateCcw, Undo2, LayoutGrid, Move,
} from "@/components/icons";
import type { OverlayScene } from "@/components/overlay/types";
import { EditorShellContext } from "@/components/overlay/EditorShell";
import { ThemeDetails, ThemePresetPicker, themeCustomized } from "@/components/overlay/ThemeEditor";
import { THEME_PRESETS, type OverlayTheme } from "@/components/overlay/theme";
import { THEME_RULES_MAX, type ThemeRule, type ThemeRuleKind } from "@/components/overlay/themeRules";
import PresetPicker from "@/components/overlay/PresetPicker";
import { matchingPreset } from "@/components/overlay/layoutPresets";
import BackgroundPicker from "@/components/overlay/BackgroundPicker";
import FrameSettingsPanel, { CameraStylePicker } from "@/components/overlay/FrameSettingsPanel";
import { DEFAULT_FRAME_POSITIONS, DEFAULT_PAUSE_FRAME_POSITIONS, emptyFrameLayout, frameElementSize } from "@/components/overlay/frames";
import LayoutEditor from "@/components/overlay/LayoutEditor";
import { CLIP_SOURCE_OPTIONS, EVENT_EDITOR_OPTIONS, FRAME_EDITOR_OPTIONS, PROFILE_EDITOR_OPTIONS, TWITCH_EDITOR_OPTIONS } from "@/components/overlay/editorOptions";
import { CameraSceneEditor, ClipWidgetsEditor, PauseWidgetsEditor } from "@/components/overlay/SceneWidgetsEditor";
import { DEFAULT_TWITCH_POSITIONS, TWITCH_ELEMENT_SIZE, defaultTwitchLayout } from "@/components/overlay/twitchTypes";
import { DEFAULT_EVENT_POSITIONS, DEFAULT_PROFILE_POSITIONS, PAUSE_TEXT_MAX, defaultProfileLayout, defaultStreamerEventLayout } from "@/components/overlay/layout";
import { defaultCameraScene, defaultClipLayout, defaultPauseLayout } from "@/components/overlay/sceneLayouts";
import { DEFAULT_INTRO_TEXT, DEFAULT_OUTRO_TEXT, DEFAULT_PAUSE_TEXT, ELEMENT_SIZE, PROFILE_ELEMENT_SIZE, PROFILE_STACKABLE, STACKABLE_ELEMENTS } from "@/components/overlay/types";
import AlertSettings, { AlertLookPicker } from "@/app/(app)/(dashboard)/profile/overlay/AlertSettings";
import { EventLookPicker, ThemeRulesList } from "@/app/(app)/(dashboard)/profile/overlay/ThemeSettings";
import CommunityChatSettings from "@/app/(app)/(dashboard)/profile/overlay/CommunityChatSettings";
import MyClipsPanel from "@/app/(app)/(dashboard)/profile/overlay/MyClipsPanel";
import { EDITOR_CHANNEL, type EditorMessage } from "./channel";
import { draftFrom, type Draft, type OverlaySettings } from "./draft";
import { useAutoSave, useDraft } from "./useDraft";

/**
 * Overlay-Editor in OMA Hub Studio. Links die Bereiche, in der Mitte das echte Overlay mit dem aktuellen Entwurf, rechts
 * die Einstellungen des Bereichs. Die einzelnen Bausteine sind dieselben wie auf der Webseite (Profil → OBS-Overlay).
 */

const SECTIONS = {
  stil:      { group: "Aussehen", label: "Stil", icon: Sparkles },
  kamera:    { group: "Aussehen", label: "Kamera & Name", icon: Camera },
  alerts:    { group: "Aussehen", label: "Alerts", icon: Bell },
  spiel:     { group: "Szenen", label: "Im Spiel", icon: Gamepad2 },
  pause:     { group: "Szenen", label: "Pause", icon: Moon },
  szene:     { group: "Szenen", label: "Kamera groß", icon: Camera },
  clips:     { group: "Szenen", label: "Intro, Clips, Outro", icon: Clapperboard },
  chat:      { group: "Mehr", label: "Chat & Community", icon: MessageCircle },
  automatik: { group: "Mehr", label: "Automatik", icon: Wand2 },
  leistung:  { group: "Mehr", label: "Leistung", icon: Zap },
} as const;
type SectionKey = keyof typeof SECTIONS;
const GROUPS = ["Aussehen", "Szenen", "Mehr"] as const;
/** Einsprünge aus dem Studio, auch die Reiter des Editors der Webseite. */
const ALIAS: Record<string, SectionKey> = { aussehen: "stil", szenen: "spiel", mehr: "chat" };

type Shot = "profile" | "event" | "pause" | "camera" | "intro" | "clips" | "outro";
/** Vorschau in Bereichen, die für alle Szenen gelten. */
const SHOTS: { key: Shot; label: string; scene: OverlayScene; mode: "profile" | "event" }[] = [
  { key: "profile", label: "Im Spiel", scene: "gameplay", mode: "profile" },
  { key: "event", label: "Turnier", scene: "gameplay", mode: "event" },
  { key: "pause", label: "Pause", scene: "pause", mode: "profile" },
  { key: "camera", label: "Kamera", scene: "camera", mode: "profile" },
  { key: "intro", label: "Intro", scene: "intro", mode: "profile" },
  { key: "clips", label: "Clips", scene: "clips", mode: "profile" },
  { key: "outro", label: "Outro", scene: "outro", mode: "profile" },
];
const VIEW = [{ key: "profile", label: "Normal" }, { key: "event", label: "Turnier" }] as const;
const DEMO = [{ key: "liga", label: "Liga" }, { key: "ko", label: "K.-o." }] as const;
const NONE: readonly never[] = [];
/** Die Hinweise der Webseite meinen OBS und eine andere Reihenfolge. */
const FRAME_HINT: Partial<Record<string, string>> = { camera: "deine Kamera liegt darunter", socials: "Einträge weiter unten" };
const TWITCH_OPTIONS = TWITCH_EDITOR_OPTIONS.map(o => (o.key === "followGoal" ? { ...o, hint: "Ziel unter „Alerts“" } : o));
const FRAME_OPTIONS = FRAME_EDITOR_OPTIONS.map(o => ({ ...o, hint: FRAME_HINT[o.key] }));

function Pills<K extends string>({ options, value, onChange, label }: { options: readonly { key: K; label: string }[]; value: K; onChange: (v: K) => void; label: string }) {
  return (
    <div className="ed-pills" role="radiogroup" aria-label={label}>
      {options.map(o => <button key={o.key} type="button" role="radio" aria-checked={value === o.key} onClick={() => onChange(o.key)}>{o.label}</button>)}
    </div>
  );
}

function Card({ title, hint, action, children }: { title?: string; hint?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="glass ed-card">
      {(title || action) && <div className="ed-card-head">{title && <h2>{title}</h2>}{action}</div>}
      {hint && <p className="ed-hint">{hint}</p>}
      {children}
    </section>
  );
}

const ResetButton = ({ onClick, label = "Zurücksetzen" }: { onClick: () => void; label?: string }) => (
  <button type="button" className="ed-link" onClick={onClick}><RotateCcw className="w-3.5 h-3.5" /> {label}</button>
);

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <label className="ed-check">
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />
      <span><strong>{label}</strong><small>{hint}</small></span>
    </label>
  );
}

function TextRow({ label, value, placeholder, onChange }: { label: string; value: string | null; placeholder: string; onChange: (v: string | null) => void }) {
  return (
    <label className="ed-field"><span>{label}</span>
      <input className="input-glass" value={value ?? ""} maxLength={PAUSE_TEXT_MAX} placeholder={placeholder} onChange={e => onChange(e.target.value || null)} />
    </label>
  );
}

/** Echtes Overlay, verkleinert auf die Bühne. */
function StageFrame({ src }: { src: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} className="ed-screen">
      {w > 0 && <iframe key={src} src={src} title="Vorschau" tabIndex={-1} style={{ transform: `scale(${w / 1920})` }} />}
    </div>
  );
}

export default function Editor({ settings, previewUrl, start }: { settings: Omit<OverlaySettings, "overlayUrl">; previewUrl: string; start: string | null }) {
  const [initial] = useState(() => draftFrom(settings));
  const { draft, change, undo, redo, canUndo, canRedo } = useDraft(initial);
  const save = useAutoSave(draft);
  const [section, setSection] = useState<SectionKey>(() => (start && start in SECTIONS ? start as SectionKey : ALIAS[start ?? ""] ?? "stil"));
  const [stage, setStage] = useState<HTMLElement | null>(null);
  const shell = useMemo(() => ({ stage }), [stage]);
  const [shot, setShot] = useState<Shot>("profile");
  const [demo, setDemo] = useState<"liga" | "ko">("liga");
  const [view, setView] = useState<"profile" | "event">("profile");
  const [gamePart, setGamePart] = useState<"profile" | "event" | "twitch">("profile");
  const [frameScene, setFrameScene] = useState<"game" | "pause">("game");
  const panel = useRef<HTMLDivElement>(null);

  /** Regel, deren Stil gerade bearbeitet wird (sonst der Grundstil). */
  const [ruleId, setRuleId] = useState<string | null>(null);
  const rule = draft.themeRules.find(r => r.id === ruleId) ?? null;
  const theme = rule ? rule.theme : draft.theme;

  const set = <K extends keyof Draft>(key: K) => (value: Draft[K]) => change(d => ({ ...d, [key]: value }));
  const dispatch = <K extends keyof Draft>(key: K): Dispatch<SetStateAction<Draft[K]>> => v =>
    change(d => ({ ...d, [key]: typeof v === "function" ? (v as (old: Draft[K]) => Draft[K])(d[key]) : v }));
  const setTheme = (t: OverlayTheme) => change(d => (rule
    ? { ...d, themeRules: d.themeRules.map(r => (r.id === rule.id ? { ...r, theme: t } : r)) }
    : { ...d, theme: t }));
  const setClips = (patch: Partial<Draft["clips"]>) => change(d => ({ ...d, clips: { ...d.clips, ...patch } }));

  const open = useCallback((key: SectionKey, rule: string | null = null) => {
    setSection(key);
    setRuleId(rule);
    panel.current?.scrollTo({ top: 0 });
  }, []);

  // Entwurf an die Vorschau: bei jeder Änderung und wenn sie neu lädt. Bei einer Regel zeigt sie deren Stil.
  const shown = useMemo(() => ({ ...draft, theme }), [draft, theme]);
  const shownRef = useRef(shown);
  const channel = useRef<BroadcastChannel | null>(null);
  useEffect(() => {
    const ch = new BroadcastChannel(EDITOR_CHANNEL);
    ch.onmessage = (e: MessageEvent<EditorMessage>) => { if ("hello" in e.data) ch.postMessage({ draft: shownRef.current } satisfies EditorMessage); };
    channel.current = ch;
    return () => ch.close();
  }, []);
  useEffect(() => {
    shownRef.current = shown;
    channel.current?.postMessage({ draft: shown } satisfies EditorMessage);
  }, [shown]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t.matches("input:not([type=checkbox]):not([type=range]):not([type=color]), textarea")) return; // dort gilt das eigene Rückgängig
      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) { e.preventDefault(); undo(); }
      else if (key === "y" || (key === "z" && e.shiftKey)) { e.preventDefault(); redo(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  const src = (scene: OverlayScene, mode: "profile" | "event") => new URL(`${previewUrl}&scene=${scene}&preview=${mode}&demo=${demo}`, window.location.href).href;
  const demoPills = <Pills label="Beispielturnier" options={DEMO} value={demo} onChange={setDemo} />;
  const viewPills = <Pills label="Ansicht" options={VIEW} value={view} onChange={setView} />;

  function addRule(kind: ThemeRuleKind, key: string, label: string) {
    const same = draft.themeRules.find(r => r.kind === kind && r.key.toLowerCase() === key.toLowerCase());
    if (same) { open("stil", same.id); return; }
    if (draft.themeRules.length >= THEME_RULES_MAX) return;
    const next: ThemeRule = { id: `${kind}-${Date.now().toString(36)}`, kind, key, label, theme: draft.theme };
    change(d => ({ ...d, themeRules: [...d.themeRules, next] }));
    open("stil", next.id);
  }

  /** Bereiche ohne eigene Bühne zeigen die Vorschau mit Szenen-Auswahl. */
  const ownStage = section === "alerts" || section === "spiel" || section === "pause" || section === "szene" || section === "clips" || section === "kamera";
  const current = SHOTS.find(s => s.key === shot)!;

  const content: Record<SectionKey, () => ReactNode> = {
    stil: () => (
      <>
        {rule && (
          <div className="ed-note">
            <p>Du bearbeitest den Stil für <strong>{rule.label}</strong>. {rule.kind === "game" ? "Er gilt, wenn du dieses Spiel streamst." : "Er gilt bei Events dieser Reihe."}</p>
            <button type="button" className="ed-btn" onClick={() => open("automatik")}>Fertig</button>
          </div>
        )}
        <Card title="Vorlage" hint={rule ? undefined : "Gilt für alles: Kacheln, Hintergrund, Kamera-Rahmen und Alerts."}>
          <ThemePresetPicker active={theme.preset} onPick={preset => setTheme({ ...theme, preset })} />
        </Card>
        <Card title="Farben & Schrift" action={themeCustomized(theme) && <ResetButton onClick={() => setTheme({ preset: theme.preset } as OverlayTheme)} />}>
          <ThemeDetails value={theme} onChange={setTheme} />
        </Card>
        {!rule && (
          <>
            <Card title="Anordnung im Spiel" hint="Ein Klick stellt alle Kacheln um, auch fürs Turnier. Einzeln verschiebst du sie unter „Im Spiel“.">
              <PresetPicker active={matchingPreset(draft.event, draft.profile)} onPick={p => change(d => ({ ...d, event: p.event, profile: p.profile }))} />
            </Card>
            <Card title="Hintergrund" hint="Für Pause, Intro, Clips, Outro und die große Kamera.">
              <BackgroundPicker value={draft.pauseBackground} onChange={key => { set("pauseBackground")(key); if (current.scene === "gameplay") setShot("pause"); }} preset={draft.theme.preset} />
            </Card>
          </>
        )}
      </>
    ),
    kamera: () => {
      const key = frameScene === "pause" ? "pauseFrameLayout" as const : "frameLayout" as const;
      return (
        <>
          <Card title="Wo einstellen?" hint="Position, Größe und Freistellen gelten je Szene, alles andere für beide.">
            <Pills label="Szene" options={[{ key: "game", label: "Im Spiel" }, { key: "pause", label: "Pause" }]} value={frameScene} onChange={setFrameScene} />
          </Card>
          <LayoutEditor key={key} options={FRAME_OPTIONS} stackable={NONE} elementSize={frameElementSize(draft.frames.aspect)}
            defaultPositions={frameScene === "pause" ? DEFAULT_PAUSE_FRAME_POSITIONS : DEFAULT_FRAME_POSITIONS} value={draft[key]} onChange={set(key)}
            stacking={false} allowEmpty preview={{ src: src(frameScene === "pause" ? "pause" : "gameplay", "profile") }} />
          <Card title="Rahmen-Stil"><CameraStylePicker value={draft.frames.style} onChange={style => set("frames")({ ...draft.frames, style })} /></Card>
          <FrameSettingsPanel value={draft.frames} onChange={set("frames")} scene={frameScene} />
          <ResetButton label="Position und Größe zurücksetzen" onClick={() => set(key)(emptyFrameLayout())} />
        </>
      );
    },
    alerts: () => (
      <AlertSettings value={draft.alerts} onChange={dispatch("alerts")} allyAvailable={settings.allyAvailable}
        goal={draft.followGoal ? String(draft.followGoal) : ""} onGoalChange={g => set("followGoal")(Number(g) > 0 ? Math.round(Number(g)) : null)}
        saveStatus={save.status} theme={draft.theme} connected={settings.twitchConnected} embedded
        lookPicker={<AlertLookPicker value={draft.alerts} onChange={dispatch("alerts")} theme={draft.theme} />} />
    ),
    spiel: () => (
      <>
        <Card title="Was einstellen?" hint={gamePart === "event" ? "Erscheint von selbst, wenn du bei einem OMA-Turnier mitspielst oder es streamst." : gamePart === "twitch" ? "Liegen über dem Spiel, mit und ohne Turnier. Dafür brauchst du die Twitch-Anmeldung auf oma-app.de." : "Dein Overlay, wenn kein Turnier läuft."}>
          <Pills label="Bereich" options={[...VIEW, { key: "twitch", label: "Twitch" }]} value={gamePart} onChange={setGamePart} />
        </Card>
        {gamePart === "profile" && <LayoutEditor key="profile" options={PROFILE_EDITOR_OPTIONS} stackable={PROFILE_STACKABLE} elementSize={PROFILE_ELEMENT_SIZE} defaultPositions={DEFAULT_PROFILE_POSITIONS}
          value={draft.profile} onChange={set("profile")} preview={{ src: src("gameplay", "profile") }} />}
        {gamePart === "event" && <LayoutEditor key="event" options={EVENT_EDITOR_OPTIONS} stackable={STACKABLE_ELEMENTS} elementSize={ELEMENT_SIZE} defaultPositions={DEFAULT_EVENT_POSITIONS}
          value={draft.event} onChange={set("event")} preview={{ src: src("gameplay", "event"), controls: demoPills }} />}
        {gamePart === "twitch" && <LayoutEditor key="twitch" options={TWITCH_OPTIONS} stackable={NONE} elementSize={TWITCH_ELEMENT_SIZE} defaultPositions={DEFAULT_TWITCH_POSITIONS}
          value={draft.twitchLayout} onChange={set("twitchLayout")} stacking={false} preview={{ src: src("gameplay", "profile") }} />}
        <ResetButton label="Diese Ansicht zurücksetzen" onClick={() => (gamePart === "profile" ? set("profile")(defaultProfileLayout()) : gamePart === "event" ? set("event")(defaultStreamerEventLayout()) : set("twitchLayout")(defaultTwitchLayout()))} />
      </>
    ),
    pause: () => (
      <>
        <Card title="Text"><TextRow label="Text in der Pause" value={draft.pauseText} placeholder={DEFAULT_PAUSE_TEXT} onChange={set("pauseText")} /></Card>
        <PauseWidgetsEditor value={draft.pauseLayout} onChange={set("pauseLayout")} previewSrc={src("pause", view)} previewControls={viewPills} />
        <ResetButton label="Diese Ansicht zurücksetzen" onClick={() => set("pauseLayout")(defaultPauseLayout())} />
      </>
    ),
    szene: () => (
      <>
        <CameraSceneEditor value={draft.cameraScene} onChange={set("cameraScene")} frames={draft.frames} onFramesChange={set("frames")} previewSrc={src("camera", view)} previewControls={viewPills} twitchConnected={settings.twitchConnected} />
        <ResetButton label="Diese Ansicht zurücksetzen" onClick={() => set("cameraScene")(defaultCameraScene())} />
      </>
    ),
    clips: () => (
      <>
        <Card title="Texte">
          <div className="space-y-3">
            <TextRow label="Text im Intro" value={draft.clips.introText} placeholder={DEFAULT_INTRO_TEXT} onChange={introText => setClips({ introText })} />
            <TextRow label="Text im Outro" value={draft.clips.outroText} placeholder={DEFAULT_OUTRO_TEXT} onChange={outroText => setClips({ outroText })} />
          </div>
        </Card>
        <Card title="Welche Clips?" hint="Clips aus der Community. Deine eigenen verwaltest du unter „Chat & Community“.">
          <div className="grid grid-cols-2 gap-2">
            {CLIP_SOURCE_OPTIONS.map(o => (
              <button key={o.key} type="button" className="ed-choice" aria-pressed={draft.clips.source === o.key} onClick={() => setClips({ source: o.key })}><strong>{o.label}</strong><small>{o.hint}</small></button>
            ))}
          </div>
          <div className="space-y-3 mt-4">
            <Toggle checked={draft.clips.mature} onChange={mature => setClips({ mature })} label="Clips ab 18 zeigen" hint="Auch aus Spielen ab 18 und von Kanälen mit Inhaltskennzeichnung, ohne den Alters-Hinweis von Twitch." />
            <Toggle checked={!draft.clips.muted} onChange={v => setClips({ muted: !v })} label="Clips mit Ton" hint="Läuft in einem Clip geschützte Musik, kann Twitch deinen Stream stummschalten. Die Vorschau bleibt still." />
          </div>
        </Card>
        <ClipWidgetsEditor value={draft.clipLayout} onChange={set("clipLayout")} previewSrc={src("clips", "profile")} />
        <ResetButton label="Diese Ansicht zurücksetzen" onClick={() => set("clipLayout")(defaultClipLayout())} />
      </>
    ),
    chat: () => (
      <>
        <Card title="Gemeinsam streamen">
          <Toggle checked={draft.togetherHint} onChange={set("togetherHint")} label="Hinweis im Overlay" hint="Die Logo-Kachel und die Pause zeigen „Gemeinsam live mit …“ und den Link zu allen Streams." />
        </Card>
        <Card><CommunityChatSettings value={draft.communityChat} onChange={set("communityChat")} members={settings.communityMembers} /></Card>
        <MyClipsPanel embedded />
      </>
    ),
    automatik: () => (
      <>
        <Card title="Eigene Regeln" hint="Ein Spiel oder eine Eventreihe bekommt von selbst einen anderen Stil.">
          <ThemeRulesList rules={draft.themeRules} scope={null} onEdit={id => open("stil", id)} onRemove={id => change(d => ({ ...d, themeRules: d.themeRules.filter(r => r.id !== id) }))} onAdd={addRule}
            gameOptions={settings.gameOptions} seriesOptions={settings.seriesOptions} />
        </Card>
        <Card title="Bei Events mit eigenem Look" hint="Bei OMA Originals gilt immer der Look des Events.">
          <EventLookPicker value={draft.eventLook} onChange={set("eventLook")} />
        </Card>
      </>
    ),
    leistung: () => (
      <Card title="Leistung">
        <div className="space-y-4">
          <Toggle checked={draft.lite} onChange={set("lite")} label="Leicht-Modus" hint="Ohne Glas, Unschärfe und Dauer-Animationen. Einschalten, wenn dein Stream ruckelt." />
          <Toggle checked={draft.sceneTransitions} onChange={set("sceneTransitions")} label="Übergänge und Einflug" hint="Blende im Stil deines Overlays beim Szenenwechsel, Kacheln fliegen herein." />
        </div>
      </Card>
    ),
  };

  return (
    <EditorShellContext.Provider value={shell}>
      <div className="ed">
        <nav className="ed-nav" aria-label="Bereiche">
          {GROUPS.map(g => (
            <div key={g}>
              <p>{g}</p>
              {(Object.keys(SECTIONS) as SectionKey[]).filter(k => SECTIONS[k].group === g).map(k => {
                const { icon: Icon, label } = SECTIONS[k];
                return <button key={k} type="button" aria-current={section === k ? "page" : undefined} onClick={() => open(k)}><Icon className="w-4 h-4 shrink-0" /><span>{label}</span></button>;
              })}
            </div>
          ))}
        </nav>

        <main className="ed-stage">
          <div className="ed-bar">
            <button type="button" className="ed-btn" disabled={!canUndo} onClick={undo} title="Rückgängig (Strg+Z)"><Undo2 className="w-4 h-4" /> Rückgängig</button>
            <button type="button" className="ed-btn" disabled={!canRedo} onClick={redo} title="Wiederholen (Strg+Y)" aria-label="Wiederholen"><Undo2 className="w-4 h-4 -scale-x-100" /></button>
            <span className="grow" />
            <span className={`ed-status ${save.status}`} role="status">
              {save.status === "saving" ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Speichert …</>
                : save.status === "failed" ? <>Nicht gespeichert: {save.error} <button type="button" className="ed-btn" onClick={save.retry}>Erneut versuchen</button></>
                  : <><Check className="w-3.5 h-3.5" /> Gespeichert</>}
            </span>
          </div>
          <div className="ed-stage-in">
            {!ownStage && (
              <div className="stage-box">
                <div className="ed-shots"><Pills label="Szene in der Vorschau" options={SHOTS} value={shot} onChange={setShot} />{current.mode === "event" && demoPills}</div>
                <StageFrame src={src(current.scene, current.mode)} />
              </div>
            )}
            <div ref={setStage} className="contents" />
            <p className="ed-hint ed-foot">
              {section === "spiel" || section === "kamera" ? <><Move className="w-3.5 h-3.5" /> Kacheln in der Vorschau ziehen. Turnier und Twitch-Werte sind Beispiele.</>
                : section === "alerts" ? <><Bell className="w-3.5 h-3.5" /> So erscheint ein Alert im Bild. Der Name ist ein Beispiel.</>
                : <><LayoutGrid className="w-3.5 h-3.5" /> Das echte Overlay, sofort mit jeder Änderung. Turnier und Twitch-Werte sind Beispiele.</>}
            </p>
          </div>
        </main>

        <aside ref={panel} className="ed-panel" aria-label={SECTIONS[section].label}>
          <h1>{SECTIONS[section].label}{rule && section === "stil" ? `: ${THEME_PRESETS[theme.preset].label}` : ""}</h1>
          {content[section]()}
        </aside>
      </div>
      <Toaster theme="dark" position="bottom-left" />
    </EditorShellContext.Provider>
  );
}
