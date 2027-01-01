"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Swords, Moon, Clapperboard, RotateCcw, Heart, Camera, Gamepad2, LayoutGrid } from "@/components/icons";
import LayoutEditor from "./LayoutEditor";
import { SaveStatusBar, type SaveStatus } from "./useOverlayAutoSave";
import FrameSettingsPanel, { CameraObsHint } from "./FrameSettingsPanel";
import { DEFAULT_FRAME_POSITIONS, DEFAULT_PAUSE_FRAME_POSITIONS, emptyFrameLayout, frameElementSize, isGreenscreen, type FrameConfig, type FrameElementKey } from "./frames";
import PresetPicker from "./PresetPicker";
import HelpTip from "./HelpTip";
import { matchingPreset, type LayoutPreset } from "./layoutPresets";
import { EVENT_EDITOR_OPTIONS, PROFILE_EDITOR_OPTIONS, TWITCH_EDITOR_OPTIONS, FRAME_EDITOR_OPTIONS, GAME_FRAME_OPTIONS } from "./editorOptions";
import { PauseWidgetsEditor, ClipWidgetsEditor, CameraSceneEditor } from "./SceneWidgetsEditor";
import { TWITCH_ELEMENT_SIZE, DEFAULT_TWITCH_POSITIONS, defaultTwitchLayout, type TwitchElementKey } from "./twitchTypes";
import { DEFAULT_EVENT_POSITIONS, DEFAULT_PROFILE_POSITIONS, defaultStreamerEventLayout, defaultProfileLayout } from "./layout";
import { defaultPauseLayout, defaultClipLayout, defaultCameraScene, type PauseWidgets, type ClipWidgets, type CameraScene } from "./sceneLayouts";
import {
  ELEMENT_SIZE, PROFILE_ELEMENT_SIZE, STACKABLE_ELEMENTS, PROFILE_STACKABLE,
  type ElementKey, type ProfileElementKey, type OverlayLayout,
} from "./types";

export type LayoutTab = "event" | "profile" | "pause" | "camera" | "clips" | "twitch" | "frames";

export type OverlayLayouts = {
  event: OverlayLayout<ElementKey>;
  profile: OverlayLayout<ProfileElementKey>;
  /** Feste Widget-Plätze der Pause bzw. der Clip-Szenen (keine freie Anordnung). */
  pause: PauseWidgets;
  clips: ClipWidgets;
  /** Kamera-Szene: Variante, Widgets rechts, Leiste (feste Plätze). */
  camera: CameraScene;
  twitch: OverlayLayout<TwitchElementKey>;
  /** Rahmen-Ebene (Kamera-Rahmen, Namensbanner, Socials) der Spiel- bzw. Pausen-Szene. */
  frames: OverlayLayout<FrameElementKey>;
  pauseFrames: OverlayLayout<FrameElementKey>;
};
/** Ein gespeichertes Layout (die Rahmen-Ebene hat zwei, die sich einen Reiter teilen). */
type LayoutKey = keyof OverlayLayouts;

/** Szenen des Streams — je Szene steht alles an einem Ort (Kacheln, Kamera, Texte, Clips). */
export type SceneKey = "game" | "pause" | "camera" | "clips";
const SCENES: { key: SceneKey; label: string; icon: typeof Swords }[] = [
  { key: "game",  label: "Im Spiel",              icon: Gamepad2 },
  { key: "pause", label: "Pause",                 icon: Moon },
  { key: "camera", label: "Kamera",                icon: Camera },
  { key: "clips", label: "Intro · Clips · Outro", icon: Clapperboard },
];
/** Was innerhalb einer Szene bearbeitet wird. */
type ScenePart = "tiles" | "twitch" | "frames";
const PARTS: Record<SceneKey, { key: ScenePart; label: string; icon: typeof Swords }[]> = {
  game: [{ key: "tiles", label: "Kacheln", icon: LayoutGrid }, { key: "twitch", label: "Twitch-Kacheln", icon: Heart }, { key: "frames", label: "Kamera & Name", icon: Camera }],
  pause: [{ key: "tiles", label: "Widgets", icon: LayoutGrid }, { key: "frames", label: "Kamera & Name", icon: Camera }],
  camera: [],
  clips: [],
};

const HELP: Record<LayoutTab, string> = {
  event: "So sieht dein Overlay aus, wenn du bei einem OMA-Turnier mitspielst und live bist (oder dich dort als Streamer angemeldet hast).",
  profile: "So sieht dein Overlay aus, wenn gerade kein Turnier läuft.",
  pause: "Vollbild für Pausen – du wechselst in der Live-Steuerung hinein. Du wählst nur, welche Widgets wo stehen; die Anordnung ist fest.",
  camera: "Vollbild mit großer Kamera – für Momente ohne Spiel. Du wählst den Aufbau und was zu sehen ist; die Anordnung ist fest.",
  clips: "Vollbild mit Community-Clips – für Start, Pause und Ende deines Streams. Du schaltest nur ein, was zu sehen ist; die Anordnung ist fest.",
  twitch: "Letzter Follower, Letzter Sub und Follower-Ziel – liegen über dem Spiel, ob mit oder ohne Turnier. Sichtbar, wenn du dich im Profil mit Twitch angemeldet hast (Vorschau mit Beispieldaten).",
  frames: "Kamera-Rahmen, Namensbanner und Social-Leiste. Der Rahmen ist innen durchsichtig: Deine Kamera liegt in OBS darunter. Den Rahmen-Stil wählst du unter Aussehen.",
};

const NO_STACK: readonly never[] = [];
const LAYOUT_KEYS: LayoutKey[] = ["event", "profile", "pause", "camera", "clips", "twitch", "frames", "pauseFrames"];
/** Feldnamen der Speicher-API je Layout. */
const API_FIELD: Record<LayoutKey, string> = { event: "event", profile: "profile", pause: "pauseLayout", clips: "clipLayout", camera: "cameraScene", twitch: "twitchLayout", frames: "frameLayout", pauseFrames: "pauseFrameLayout" };
/** Kurz warten, bis das Ziehen/Klicken vorbei ist — dann automatisch speichern. */
const AUTOSAVE_MS = 700;

const snapshotOf = (l: OverlayLayouts) => Object.fromEntries(LAYOUT_KEYS.map(k => [k, JSON.stringify(l[k])])) as Record<LayoutKey, string>;

/**
 * Position, Größe und Sichtbarkeit aller Bausteine aller Szenen — gemeinsam genutzt von den
 * Overlay-Einstellungen und der Live-Steuerung. Speichert automatisch und nur das jeweils
 * geänderte Layout (so überschreibt eine zweite, ältere offene Seite nicht die übrigen);
 * offene OBS-Quellen übernehmen die Änderung binnen ~2s.
 */
export default function OverlayLayoutsEditor({
  layouts, onLayoutsChange: setLayouts, initialMode = "event", overlayUrl, frames, onFramesChange, otherStatus = "saved", sceneExtras,
}: {
  /** Alle Layouts — liegen bei der Seite, weil „Wie anordnen?“ unter Aussehen sie ebenfalls setzt. */
  layouts: OverlayLayouts; onLayoutsChange: React.Dispatch<React.SetStateAction<OverlayLayouts>>;
  /** Ansicht „Im Spiel“ beim Öffnen: mit Turnier oder normal. */
  initialMode?: "event" | "profile";
  /** Fester Overlay-Link — für die Live-Vorschau im Editor. */ overlayUrl?: string;
  /** Einstellungen der Rahmen-Ebene (Kamera-Format, Namensbanner, Socials) — liegen bei der Seite, weil
   *  der Rahmen-Stil unter „Aussehen“ steht. */
  frames: FrameConfig; onFramesChange: (next: FrameConfig) => void;
  /** Speicherstand der übrigen Einstellungen im Bereich (Rahmen, Texte, Clips) — eine gemeinsame Statuszeile. */
  otherStatus?: SaveStatus;
  /** Weitere Einstellungen einer Szene, die oben in ihr stehen (Pausentext, Clip-Auswahl …). */
  sceneExtras?: Partial<Record<SceneKey, React.ReactNode>>;
}) {
  const [scene, setScene] = useState<SceneKey>("game");
  const [part, setPart] = useState<ScenePart>("tiles");
  const [gameMode, setGameMode] = useState<"event" | "profile">(initialMode);
  const setFrames = onFramesChange;
  // Welches Layout gerade bearbeitet wird — ergibt sich aus Szene, Teil und Ansicht.
  const activePart = PARTS[scene].some(p => p.key === part) ? part : "tiles";
  const tab: LayoutTab = scene === "clips" ? "clips" : scene === "camera" ? "camera"
    : activePart === "frames" ? "frames"
      : activePart === "twitch" ? "twitch"
        : scene === "pause" ? "pause" : gameMode;
  const frameScene: "game" | "pause" = scene === "pause" ? "pause" : "game";
  // Vorschau-Varianten: Beispielturnier als Liga oder K.-o., Pausen-Szene mit/ohne Turnier.
  const [demo, setDemo] = useState<"liga" | "ko">("liga");
  const [pauseMode, setPauseMode] = useState<"profile" | "event">("profile");
  // Stand beim Öffnen gilt als gespeichert; jede Änderung danach wird automatisch gesendet.
  const [saved, setSaved] = useState(() => snapshotOf(layouts));
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const current = snapshotOf(layouts);
  const changed = LAYOUT_KEYS.filter(k => current[k] !== saved[k]);
  const changedKey = changed.join(",");
  // Noch nicht gesendete Änderungen — werden beim Verlassen der Seite sofort gespeichert.
  const pendingRef = useRef<Record<string, unknown> | null>(null);

  useEffect(() => {
    if (!changedKey) { pendingRef.current = null; return; }
    const keys = changedKey.split(",") as LayoutKey[];
    const body = Object.fromEntries(keys.map(k => [API_FIELD[k], layouts[k]]));
    const snapshot = Object.fromEntries(keys.map(k => [k, JSON.stringify(layouts[k])]));
    pendingRef.current = body;
    const t = setTimeout(async () => {
      setSaving(true);
      try {
        const res = await fetch("/api/profile/overlay", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) { setFailed(true); toast.error(data.error ?? "Layout konnte nicht gespeichert werden"); return; }
        if (pendingRef.current === body) pendingRef.current = null;
        setFailed(false);
        setSaved(s => ({ ...s, ...snapshot }));
      } catch {
        setFailed(true);
      } finally {
        setSaving(false);
      }
    }, AUTOSAVE_MS);
    return () => clearTimeout(t);
  }, [changedKey, layouts]);

  // Seite verlassen, bevor die Wartezeit um ist: trotzdem speichern.
  useEffect(() => {
    const flush = () => {
      if (!pendingRef.current) return;
      fetch("/api/profile/overlay", {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(pendingRef.current), keepalive: true,
      }).catch(() => {});
      pendingRef.current = null;
    };
    window.addEventListener("pagehide", flush);
    return () => { window.removeEventListener("pagehide", flush); flush(); };
  }, []);

  const set = <T extends LayoutKey>(key: T) => (value: OverlayLayouts[T]) => setLayouts(l => ({ ...l, [key]: value }));


  // URL der echten Overlay-Vorschau je Reiter (zeigt den gespeicherten Stand, also nach dem
  // automatischen Speichern mit wenigen Sekunden Verzögerung).
  const previewSrc = (() => {
    if (!overlayUrl) return undefined;
    const u = new URL(overlayUrl);
    if (tab === "event") { u.searchParams.set("preview", "event"); u.searchParams.set("demo", demo); }
    if (tab === "profile") u.searchParams.set("preview", "profile");
    if (tab === "pause") { u.searchParams.set("scene", "pause"); u.searchParams.set("preview", pauseMode); u.searchParams.set("demo", demo); }
    if (tab === "camera") { u.searchParams.set("scene", "camera"); u.searchParams.set("preview", pauseMode); u.searchParams.set("demo", demo); }
    if (tab === "clips") { u.searchParams.set("scene", "clips"); u.searchParams.set("preview", "profile"); }
    if (tab === "twitch") { u.searchParams.set("scene", "gameplay"); u.searchParams.set("preview", "profile"); }
    if (tab === "frames") { u.searchParams.set("scene", frameScene === "pause" ? "pause" : "gameplay"); u.searchParams.set("preview", "profile"); }
    return u.toString();
  })();

  const toggle = (options: { key: string; label: string }[], value: string, onChange: (v: string) => void) => (
    <span className="flex rounded-lg border border-white/[0.08] overflow-hidden text-xs">
      {options.map(o => (
        <button
          key={o.key}
          type="button"
          onClick={() => onChange(o.key)}
          className={`px-2.5 py-1 transition-colors ${value === o.key ? "bg-teal-500/20 text-teal-200" : "text-gray-400 hover:text-gray-200"}`}
        >
          {o.label}
        </button>
      ))}
    </span>
  );
  const previewControls = tab === "event"
    ? <span className="flex items-center gap-2 text-xs text-gray-500">Beispiel: {toggle([{ key: "liga", label: "Liga" }, { key: "ko", label: "K.-o." }], demo, v => setDemo(v as "liga" | "ko"))}</span>
    : tab === "pause" || tab === "camera"
      ? <span className="flex items-center gap-2 text-xs text-gray-500">Ansicht: {toggle([{ key: "profile", label: "Normal" }, { key: "event", label: "Turnier" }], pauseMode, v => setPauseMode(v as "profile" | "event"))}</span>
      : null;
  const preview = previewSrc ? { src: previewSrc, controls: previewControls } : undefined;

  function reset() {
    const defaults: OverlayLayouts = {
      event: defaultStreamerEventLayout(), profile: defaultProfileLayout(), pause: defaultPauseLayout(), clips: defaultClipLayout(), camera: defaultCameraScene(), twitch: defaultTwitchLayout(),
      frames: emptyFrameLayout(), pauseFrames: emptyFrameLayout(),
    };
    const key: LayoutKey = tab === "frames" ? (frameScene === "pause" ? "pauseFrames" : "frames") : tab;
    setLayouts(l => ({ ...l, [key]: defaults[key] }));
  }

  const tabClass = (active: boolean) =>
    `flex items-center justify-center gap-1.5 text-sm px-3 py-2 rounded-xl border font-medium transition-all ${
      active ? "bg-teal-500/15 border-teal-500/40 text-teal-300" : "border-white/[0.08] text-gray-500 hover:text-gray-300 hover:border-white/20"
    }`;

  const parts = PARTS[scene];

  return (
    <div>
      {/* ── Szene wählen ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4" role="tablist" aria-label="Szene">
        {SCENES.map(s => (
          <button key={s.key} role="tab" aria-selected={scene === s.key} className={tabClass(scene === s.key)} onClick={() => setScene(s.key)}>
            <s.icon className="w-4 h-4 shrink-0" /> {s.label}
          </button>
        ))}
      </div>

      {scene === "game" && (
        <p className="text-xs text-gray-500 mb-4 px-1">
          Eine fertige Anordnung wählst du unter <span className="text-gray-300">Aussehen → Wie anordnen?</span> – hier stellst du jede Kachel einzeln ein.
        </p>
      )}

      {sceneExtras?.[scene]}

      {/* ── Was in der Szene bearbeiten? ── */}
      {(parts.length > 0 || tab === "event" || tab === "profile") && (
        <div className="flex flex-wrap items-center gap-2 mb-2 px-1">
          {parts.length > 0 && toggle(parts.map(p => ({ key: p.key, label: p.label })), activePart, v => setPart(v as ScenePart))}
          {(tab === "event" || tab === "profile") && (
            <span className="flex items-center gap-2 text-xs text-gray-500 ml-auto">
              Ansicht: {toggle([{ key: "profile", label: "Normal" }, { key: "event", label: "Turnier" }], gameMode, v => setGameMode(v as "event" | "profile"))}
            </span>
          )}
        </div>
      )}
      <p className="text-xs text-gray-500 mb-4 px-1">{HELP[tab]}</p>

      {tab === "event" && (
        <LayoutEditor options={EVENT_EDITOR_OPTIONS} stackable={STACKABLE_ELEMENTS} elementSize={ELEMENT_SIZE}
          defaultPositions={DEFAULT_EVENT_POSITIONS} value={layouts.event} onChange={set("event")} preview={preview} />
      )}
      {tab === "profile" && (
        <LayoutEditor options={PROFILE_EDITOR_OPTIONS} stackable={PROFILE_STACKABLE} elementSize={PROFILE_ELEMENT_SIZE}
          defaultPositions={DEFAULT_PROFILE_POSITIONS} value={layouts.profile} onChange={set("profile")} preview={preview} />
      )}
      {tab === "pause" && <PauseWidgetsEditor value={layouts.pause} onChange={set("pause")} previewSrc={previewSrc} previewControls={previewControls} />}
      {tab === "camera" && (
        <CameraSceneEditor value={layouts.camera} onChange={set("camera")} frames={frames} onFramesChange={setFrames}
          previewSrc={previewSrc} previewControls={previewControls} />
      )}
      {tab === "clips" && <ClipWidgetsEditor value={layouts.clips} onChange={set("clips")} previewSrc={previewSrc} />}
      {tab === "twitch" && (
        <LayoutEditor options={TWITCH_EDITOR_OPTIONS} stackable={NO_STACK} elementSize={TWITCH_ELEMENT_SIZE}
          defaultPositions={DEFAULT_TWITCH_POSITIONS} value={layouts.twitch} onChange={set("twitch")} stacking={false} preview={preview} />
      )}
      {tab === "frames" && (() => {
        const key = frameScene === "pause" ? "pauseFrames" as const : "frames" as const;
        return (
          <>
            <FrameSettingsPanel value={frames} onChange={setFrames} scene={frameScene} />
            <p className="mb-3 px-1 text-xs text-gray-500">
              Position und Größe gelten nur für {frameScene === "pause" ? "die Pause" : "das Spiel"} – Freistellen ebenfalls, Format, Name und Socials für beide.
            </p>
            <CameraObsHint layout={layouts[key]} aspect={frames.aspect} scene={frameScene} greenscreen={isGreenscreen(frames, frameScene)} />
            <LayoutEditor key={key} options={frameScene === "pause" ? FRAME_EDITOR_OPTIONS : GAME_FRAME_OPTIONS} stackable={NO_STACK} elementSize={frameElementSize(frames.aspect)}
              defaultPositions={frameScene === "pause" ? DEFAULT_PAUSE_FRAME_POSITIONS : DEFAULT_FRAME_POSITIONS} value={layouts[key]} onChange={set(key)}
              stacking={false} allowEmpty preview={preview} />
          </>
        );
      })()}

      <SaveStatusBar status={saving || otherStatus === "saving" ? "saving" : failed || otherStatus === "failed" ? "failed" : changed.length > 0 ? "saving" : "saved"}>
        <button
          onClick={reset}
          className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg border border-white/[0.08] text-gray-400 hover:text-gray-200 transition-all"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Diese Ansicht auf Standard
        </button>
      </SaveStatusBar>
    </div>
  );
}

/** „Wie anordnen?“ — eine fertige Anordnung für das Spiel (normal und mit Turnier) mit einem Klick. */
export function LayoutPresetCard({ layouts, onLayoutsChange: setLayouts }: {
  layouts: OverlayLayouts; onLayoutsChange: React.Dispatch<React.SetStateAction<OverlayLayouts>>;
}) {
  function applyPreset(preset: LayoutPreset) {
    const before = layouts;
    setLayouts(l => ({ ...l, event: preset.event, profile: preset.profile }));
    toast.success(`Anordnung „${preset.label}“ übernommen`, {
      action: { label: "Rückgängig", onClick: () => setLayouts(l => ({ ...l, event: before.event, profile: before.profile })) },
    });
  }
  return (
    <div className="glass rounded-2xl p-5">
      <h2 className="flex items-center gap-1.5 text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">
        Wie anordnen?
        <HelpTip text="Wo die Kacheln im Spiel stehen – normal und mit Turnier. Jede Kachel einzeln stellst du unter Szenen ein." />
      </h2>
      <p className="text-xs text-gray-500 mb-3">Unabhängig vom Stil: Wähle, was zu deinem Spiel und Bild passt.</p>
      <PresetPicker active={matchingPreset(layouts.event, layouts.profile)} onPick={applyPreset} />
    </div>
  );
}
