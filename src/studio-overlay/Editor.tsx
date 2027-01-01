import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Toaster } from "sonner";
import { Sparkles, Bell, Gamepad2, MessageCircle, Wand2, Rocket, Loader2, Check, Undo2, Search, X, RefreshCw } from "@/components/icons";
import type { OverlayScene } from "@/components/overlay/types";
import { EditorShellContext } from "@/components/overlay/EditorShell";
import { THEME_RULES_MAX, type ThemeRule, type ThemeRuleKind } from "@/components/overlay/themeRules";
import { EventLookPicker, ThemeRulesList } from "@/app/(app)/(dashboard)/profile/overlay/ThemeSettings";
import MyClipsPanel from "@/app/(app)/(dashboard)/profile/overlay/MyClipsPanel";
import AlertsPanel from "./AlertsPanel";
import { EDITOR_CHANNEL, type EditorMessage } from "./channel";
import { draftFrom, type OverlaySettings, type Shown } from "./draft";
import type { Parked, View } from "./elements";
import LookPanel from "./LookPanel";
import QuickStart, { QUICK_STEPS } from "./QuickStart";
import ScenePanel, { sceneElements } from "./ScenePanel";
import { search, type Area, type Target } from "./search";
import Stage from "./Stage";
import { NO_INFO, cameraOf, findScene, lookOf, sceneChanged, sceneKind, type StudioInfo, type StudioPart } from "./studio";
import { Card, Fold, Pills, Toggle } from "./ui";
import { useAutoSave, useDraft } from "./useDraft";

/**
 * Overlay-Editor in OMA Hub Studio. In der Mitte das echte Overlay zum Anfassen, rechts nur die Einstellungen dessen,
 * was gerade gewählt ist. Oben steht, wofür alles gilt: für alle Szenen oder nur für eine des Studios.
 */

const AREAS = {
  look: { label: "Look", icon: Sparkles }, szenen: { label: "Szenen", icon: Gamepad2 }, alerts: { label: "Alerts", icon: Bell },
  community: { label: "Community", icon: MessageCircle }, automatik: { label: "Automatik", icon: Wand2 },
} as const;
const AREA_KEYS = Object.keys(AREAS) as Area[];
/** Frühere Bereiche und die Reiter der Webseite. */
const ALIAS: Record<string, Target> = {
  stil: { area: "look" }, aussehen: { area: "look" }, kamera: { area: "szenen", select: "camera" }, spiel: { area: "szenen" },
  pause: { area: "szenen", scene: "pause" }, szene: { area: "szenen", scene: "camera" }, clips: { area: "szenen", scene: "clips" },
  hintergrund: { area: "look", fold: "hintergrund" }, chat: { area: "community" }, mehr: { area: "community" }, leistung: { area: "automatik", fold: "leistung" },
};
const SCENES = [
  { key: "gameplay", label: "Spiel" }, { key: "pause", label: "Pause" }, { key: "camera", label: "Kamera" }, { key: "intro", label: "Intro" }, { key: "clips", label: "Clips" }, { key: "outro", label: "Outro" },
] as const satisfies readonly { key: OverlayScene; label: string }[];
const VIEW = [{ key: "profile", label: "Normal" }, { key: "event", label: "Turnier" }] as const;
const DEMO = [{ key: "liga", label: "Liga" }, { key: "ko", label: "K.-o." }] as const;

/** Standbild aus dem Studio, damit man sieht, was die Kacheln verdecken. */
function useStill(wanted: boolean) {
  const [image, setImage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    const res = await fetch("/overlay/still").catch(() => null);
    const src = res?.ok ? ((await res.json().catch(() => null)) as { image?: string } | null)?.image : null;
    setImage(src ?? null);
    setFailed(!src);
  }, []);
  // Laden ist hier der Sinn des Effekts; gesetzt wird erst nach der Antwort
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (wanted) void load(); }, [wanted, load]);
  return { image: wanted ? image : null, failed: wanted && failed, load };
}

export default function Editor({ settings, studio, previewUrl, start, startScene }: {
  settings: Omit<OverlaySettings, "overlayUrl">; studio?: { part: StudioPart; info: StudioInfo }; previewUrl: string; start: string | null; startScene: string | null;
}) {
  const info = studio?.info ?? NO_INFO;
  // Der Schnellstart kommt nur beim allerersten Öffnen von selbst
  const [first] = useState(() => !!studio && !studio.part.view.quick && !start && !startScene);
  const [initial] = useState(() => {
    const d = draftFrom(settings, studio?.part);
    return first ? { ...d, studio: { ...d.studio, view: { ...d.studio.view, quick: true } } } : d;
  });
  useEffect(() => {
    if (first) void fetch("/overlay/studio", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ view: { quick: true } }) }).catch(() => {});
  }, [first]);

  const { draft, change, undo, redo, canUndo, canRedo } = useDraft(initial);
  const save = useAutoSave(draft);
  const [begin] = useState<Target>(() => (start && start in AREAS ? { area: start as Area } : ALIAS[start ?? ""] ?? { area: startScene ? "szenen" : "look" }));
  const [quick, setQuick] = useState<number | null>(first ? 0 : null);
  const [area, setArea] = useState<Area>(begin.area);
  const [sceneId, setSceneId] = useState<string | null>(() => (findScene(initial, startScene) ? startScene : null));
  const [pickedScene, setPickedScene] = useState<OverlayScene>(begin.scene ?? "gameplay");
  const [view, setView] = useState<View>("profile");
  const [demo, setDemo] = useState<"liga" | "ko">("liga");
  const [selected, setSelected] = useState<string | null>(begin.select ?? null);
  const [fold, setFold] = useState<string | null>(begin.fold ?? null);
  const [query, setQuery] = useState("");
  const [alertStage, setAlertStage] = useState<HTMLElement | null>(null);
  const shell = useMemo(() => ({ stage: alertStage }), [alertStage]);
  const [parked] = useState<Parked>(() => new Map());
  const panel = useRef<HTMLDivElement>(null);

  /** Regel, deren Stil gerade bearbeitet wird (sonst der Grundstil). */
  const [ruleId, setRuleId] = useState<string | null>(null);
  const rule = (area === "look" && draft.themeRules.find(r => r.id === ruleId)) || null;

  const studioScene = quick === null ? findScene(draft, sceneId) : null;
  const scene: OverlayScene = studioScene ? sceneKind(studioScene) : quick !== null ? "gameplay" : pickedScene;
  const shownView: View = scene === "gameplay" ? view : "profile";

  const go = useCallback((t: Target) => {
    setQuick(null);
    setRuleId(null);
    setArea(t.area);
    // Ein Ziel in einer bestimmten Szene gilt für alle; Alerts, Community und Automatik gibt es nur für alle
    if (t.scene || (t.area !== "look" && t.area !== "szenen")) setSceneId(null);
    if (t.scene) setPickedScene(t.scene);
    if (t.view) setView(t.view);
    setSelected(t.select ?? null);
    setFold(t.fold ?? null);
    panel.current?.scrollTo({ top: 0 });
  }, []);
  const select = useCallback((key: string | null) => {
    setSelected(key);
    if (key) setArea("szenen");
    panel.current?.scrollTo({ top: 0 });
  }, []);
  function pickScope(id: string) {
    setSceneId(id || null);
    setSelected(null);
    setRuleId(null);
    setQuick(null);
    if (id && area !== "look") setArea("szenen");
    if (!id && studioScene) setPickedScene(sceneKind(studioScene) === "rewind" ? "gameplay" : sceneKind(studioScene));
  }

  // Entwurf an die Vorschau: bei jeder Änderung und wenn sie neu lädt. Bei einer Regel zeigt sie deren Stil.
  const shown = useMemo<Shown>(() => ({
    draft: rule ? { ...draft, theme: rule.theme, studio: { ...draft.studio, look: { ...draft.studio.look, preset: "" } } } : draft, info, sceneId: studioScene?.id ?? null,
  }), [draft, rule, info, studioScene?.id]);
  const shownRef = useRef(shown);
  const channel = useRef<BroadcastChannel | null>(null);
  useEffect(() => {
    const ch = new BroadcastChannel(EDITOR_CHANNEL);
    ch.onmessage = (e: MessageEvent<EditorMessage>) => { if ("hello" in e.data) ch.postMessage({ shown: shownRef.current } satisfies EditorMessage); };
    channel.current = ch;
    return () => ch.close();
  }, []);
  useEffect(() => {
    shownRef.current = shown;
    channel.current?.postMessage({ shown } satisfies EditorMessage);
  }, [shown]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t.matches("input:not([type=checkbox]):not([type=range]):not([type=color]), textarea");
      const ctrl = (e.ctrlKey || e.metaKey) && !e.altKey;
      const key = e.key.toLowerCase();
      if (ctrl && key === "f") { e.preventDefault(); document.getElementById("ed-search")?.focus(); return; }
      if (typing) return; // dort gilt das eigene Rückgängig
      if (key === "escape") setSelected(null);
      if (!ctrl) return;
      if (key === "z" && !e.shiftKey) { e.preventDefault(); undo(); }
      else if (key === "y" || (key === "z" && e.shiftKey)) { e.preventDefault(); redo(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  const still = useStill(draft.studio.view.still && scene === "gameplay");
  const src = new URL(`${previewUrl}&scene=${scene}&preview=${shownView}&demo=${demo}`, window.location.href).href;
  const theme = lookOf(draft, null).theme;
  const hits = search(query);
  const pickHit = (t: Target) => { setQuery(""); go(t); };

  function addRule(kind: ThemeRuleKind, key: string, label: string) {
    const same = draft.themeRules.find(r => r.kind === kind && r.key.toLowerCase() === key.toLowerCase());
    if (!same && draft.themeRules.length >= THEME_RULES_MAX) return;
    const next: ThemeRule = same ?? { id: `${kind}-${Date.now().toString(36)}`, kind, key, label, theme };
    if (!same) change(d => ({ ...d, themeRules: [...d.themeRules, next] }));
    editRule(next.id);
  }
  function editRule(id: string) { go({ area: "look", fold: "stil" }); setSceneId(null); setRuleId(id); }

  const alerts = quick === 3 || (quick === null && area === "alerts");
  const common = { draft, scene, view: shownView, studioScene };
  const { elements, isOn } = sceneElements(common);

  const content: Record<Area, () => ReactNode> = {
    look: () => (
      <LookPanel draft={draft} change={change} info={info} studioScene={studioScene} rule={rule} fold={fold} onFold={setFold}
        onRuleTheme={t => change(d => ({ ...d, themeRules: d.themeRules.map(r => (r.id === rule?.id ? { ...r, theme: t } : r)) }))} onRuleDone={() => go({ area: "automatik" })}
        onBackground={() => { if (scene === "gameplay") setPickedScene("pause"); }} />
    ),
    szenen: () => <ScenePanel {...common} change={change} info={info} parked={parked} selected={selected} onSelect={select} onAllScenes={() => { const keep = selected; pickScope(""); setSelected(keep); }} />,
    alerts: () => <AlertsPanel draft={draft} change={change} theme={theme} connected={settings.twitchConnected} allyAvailable={settings.allyAvailable} saving={save.status !== "saved"} stage={alertStage} fold={fold} onFold={setFold} />,
    community: () => (
      <>
        <Card title="Gemeinsam streamen">
          <Toggle checked={draft.togetherHint} onChange={togetherHint => change(d => ({ ...d, togetherHint }))} label="Hinweis im Overlay" hint="Die Logo-Kachel und die Pause zeigen „Gemeinsam live mit …“ und den Link zu allen Streams." />
        </Card>
        <MyClipsPanel embedded />
        <Card title="Chat" hint="Den Chat zeigt der Multichat des Studios, auch im Rahmen der Kamera-Szene. Kanäle und Aussehen stellst du unter Einrichten → Chat & Overlay → Multichat ein." />
      </>
    ),
    automatik: () => (
      <>
        <Card title="Eigener Stil je Spiel oder Eventreihe" hint="Wechselt von selbst, sobald du dieses Spiel oder diese Reihe streamst.">
          <ThemeRulesList rules={draft.themeRules} scope={null} onEdit={editRule} onRemove={id => change(d => ({ ...d, themeRules: d.themeRules.filter(r => r.id !== id) }))} onAdd={addRule}
            gameOptions={settings.gameOptions} seriesOptions={settings.seriesOptions} />
        </Card>
        <Fold id="eventlook" title="Events mit eigenem Look" open={fold} onOpen={setFold}>
          <p className="ed-hint">Bei OMA Originals gilt immer der Look des Events.</p>
          <EventLookPicker value={draft.eventLook} onChange={eventLook => change(d => ({ ...d, eventLook }))} />
        </Fold>
        <Fold id="leistung" title="Leistung" value={draft.lite ? "Leicht-Modus an" : undefined} changed={draft.lite || !draft.sceneTransitions} open={fold} onOpen={setFold}>
          <div className="space-y-4">
            <Toggle checked={draft.lite} onChange={lite => change(d => ({ ...d, lite }))} label="Leicht-Modus" hint="Ohne Glas, Unschärfe und Dauer-Animationen. Einschalten, wenn dein Stream ruckelt." />
            <Toggle checked={draft.sceneTransitions} onChange={sceneTransitions => change(d => ({ ...d, sceneTransitions }))} label="Übergänge und Einflug" hint="Blende beim Szenenwechsel, Kacheln fliegen herein." />
          </div>
        </Fold>
      </>
    ),
  };

  const sceneLabel = SCENES.find(s => s.key === scene)?.label;
  const title = quick !== null ? "Schnellstart" : rule ? `Stil für ${rule.label}` : area === "szenen" ? (studioScene ? studioScene.name : sceneLabel) : AREAS[area].label;
  const dragHint = quick === 3 || area === "alerts" ? "So erscheint ein Alert im Bild. Der Name ist ein Beispiel."
    : studioScene ? `Schalter gelten nur in „${studioScene.name}“. Plätze und Größen sind in allen Szenen gleich.`
      : scene === "gameplay" ? "Anklicken zum Einstellen, ziehen zum Verschieben. Turnier und Twitch-Werte sind Beispiele."
        : scene === "pause" || (scene === "camera" && draft.cameraScene.variant === "info") ? "Widgets auf einen Platz ziehen oder daneben, um sie herauszunehmen." : "Anklicken zum Einstellen. Twitch-Werte sind Beispiele.";

  return (
    <EditorShellContext.Provider value={shell}>
      <div className="ed">
        <nav className="ed-nav" aria-label="Bereiche">
          <div>
            {AREA_KEYS.map(k => {
              const { icon: Icon, label } = AREAS[k];
              const allOnly = !!studioScene && k !== "look" && k !== "szenen";
              return <button key={k} type="button" aria-current={quick === null && area === k ? "page" : undefined} title={allOnly ? `${label} gilt für alle Szenen` : label} onClick={() => go({ area: k })}><Icon className="w-4 h-4 shrink-0" /><span>{label}</span></button>;
            })}
          </div>
          <div className="ed-nav-foot">
            <button type="button" aria-current={quick !== null ? "page" : undefined} title="Schnellstart" onClick={() => { go({ area: "look" }); setSceneId(null); setView("profile"); setQuick(0); }}><Rocket className="w-4 h-4 shrink-0" /><span>Schnellstart</span></button>
          </div>
        </nav>

        <main className="ed-stage">
          <div className="ed-bar">
            {draft.studio.scenes.length > 0 && (
              <label className="ed-scope"><span>Gilt für</span>
                <select className="input-glass" value={studioScene?.id ?? ""} onChange={e => pickScope(e.target.value)}>
                  <option value="">Alle Szenen</option>
                  <optgroup label="Nur in einer Szene">
                    {draft.studio.scenes.map(s => <option key={s.id} value={s.id}>{s.name}{sceneChanged(s) ? " (angepasst)" : ""}</option>)}
                  </optgroup>
                </select>
              </label>
            )}
            <div className="ed-search" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setQuery(""); }}>
              <Search className="ed-ico w-3.5 h-3.5" />
              <input id="ed-search" className="input-glass" value={query} placeholder="Einstellung suchen" aria-label="Einstellung suchen" onChange={e => setQuery(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && hits[0]) { pickHit(hits[0].to); e.currentTarget.blur(); } if (e.key === "Escape") { setQuery(""); e.currentTarget.blur(); } }} />
              {query && <button type="button" aria-label="Suche leeren" onClick={() => setQuery("")}><X className="w-3.5 h-3.5" /></button>}
              {query.trim() && (
                <div className="ed-hits">
                  {hits.map(h => <button key={`${h.where}-${h.label}`} type="button" onClick={() => pickHit(h.to)}><strong>{h.label}</strong><small>{h.where}</small></button>)}
                  {!hits.length && <p>Nichts gefunden. Versuch es mit einem anderen Wort.</p>}
                </div>
              )}
            </div>
            <span className="grow" />
            <span className={`ed-status ${save.status}`} role="status">
              {save.status === "saving" ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> <span>Speichert …</span></>
                : save.status === "failed" ? <><em title={save.error ?? undefined}>Nicht gespeichert: {save.error}</em> <button type="button" className="ed-btn" onClick={save.retry}>Erneut versuchen</button></>
                  : <><Check className="w-3.5 h-3.5" /> <span>Gespeichert</span></>}
            </span>
            <button type="button" className="ed-btn icon" disabled={!canUndo} onClick={undo} title="Rückgängig (Strg+Z)" aria-label="Rückgängig"><Undo2 className="w-4 h-4" /></button>
            <button type="button" className="ed-btn icon" disabled={!canRedo} onClick={redo} title="Wiederholen (Strg+Y)" aria-label="Wiederholen"><Undo2 className="w-4 h-4 -scale-x-100" /></button>
          </div>
          <div className="ed-stage-in">
            {!alerts && (
              <div className="stage-box">
                <div className="ed-shots">
                  {quick !== null ? <strong>{QUICK_STEPS[quick]}</strong> : studioScene ? <strong>{studioScene.name}</strong>
                    : <Pills label="Szene" options={SCENES} value={pickedScene as (typeof SCENES)[number]["key"]} onChange={s => { setPickedScene(s); setSelected(null); }} />}
                  {scene === "gameplay" && (
                    <div className="ed-views">
                      <label className="ed-still"><input type="checkbox" checked={draft.studio.view.still} onChange={e => change(d => ({ ...d, studio: { ...d.studio, view: { ...d.studio.view, still: e.target.checked } } }))} /> Dein Bild dahinter</label>
                      {draft.studio.view.still && <button type="button" className="ed-btn icon" title="Neues Standbild holen" aria-label="Neues Standbild holen" onClick={() => void still.load()}><RefreshCw className="w-3.5 h-3.5" /></button>}
                      <Pills label="Ansicht" options={VIEW} value={view} onChange={v => { setView(v); setSelected(null); }} />
                      {view === "event" && <Pills label="Beispielturnier" options={DEMO} value={demo} onChange={setDemo} />}
                    </div>
                  )}
                </div>
                <Stage src={src} scene={scene} draft={draft} change={change} elements={elements} isOn={isOn} editable={!studioScene} selected={quick === null && area === "szenen" ? selected : null}
                  onSelect={quick === null ? select : () => {}} backdrop={still.image} camera={cameraOf(draft, info, studioScene, scene)} />
              </div>
            )}
            <div ref={setAlertStage} className="contents" />
            <p className="ed-hint ed-foot">{still.failed ? "Im Studio ist gerade kein Bild zu sehen, darum gibt es kein Standbild." : dragHint}</p>
          </div>
        </main>

        <aside ref={panel} className="ed-panel" aria-label={title}>
          <h1>{title}</h1>
          {quick !== null
            ? <QuickStart step={quick} onStep={n => { setQuick(n); panel.current?.scrollTo({ top: 0 }); }} onDone={() => go({ area: "szenen", scene: "gameplay" })} draft={draft} change={change} info={info} view={view} parked={parked} theme={theme}
                connected={settings.twitchConnected} saving={save.status !== "saved"} stage={alertStage} />
            : content[area]()}
        </aside>
      </div>
      <Toaster theme="dark" position="bottom-left" />
    </EditorShellContext.Provider>
  );
}
