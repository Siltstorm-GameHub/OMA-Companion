"use client";

import { useEffect, useRef, useState } from "react";
import { LayoutGrid, Tv2, Swords, Trophy, Clapperboard, Radio, Megaphone, Monitor, Link2, Repeat, Info } from "@/components/icons";
import HelpTip from "./HelpTip";
import {
  PAUSE_SLOTS, PAUSE_SLOT_LABELS, PAUSE_WIDGET_KEYS, widgetsInSlot,
  CAMERA_SLOTS, CAMERA_SLOT_LABELS, CAMERA_VARIANTS, cameraWidgetsInSlot, cameraSceneRect,
  type ClipWidgetKey, type ClipWidgets, type PauseSlot, type PauseWidgetKey, type PauseWidgets,
  type CameraScene, type CameraSlot, type CameraVariant,
} from "./sceneLayouts";
import { isGreenscreen, type FrameConfig } from "./frames";
import { GreenscreenSwitch } from "./FrameSettingsPanel";
import { StageBox, useInStudio } from "./EditorShell";

/**
 * Einstellungen der Vollbild-Szenen: Pause (vier feste Plätze) sowie Intro · Clips · Outro (feste
 * Widgets). Nur an/aus und Platz — Größe und Position sind fest, damit alles symmetrisch bleibt.
 */

type Meta = { label: string; hint: string; icon: typeof LayoutGrid };

export const PAUSE_WIDGET_META: Record<PauseWidgetKey, Meta> = {
  main:      { label: "Turnier / Events",     icon: LayoutGrid,   hint: "Tabelle bzw. Turnierbaum – ohne Turnier die nächsten Community-Events" },
  info:      { label: "Live / Event / Spiel", icon: Tv2,          hint: "nur bei Turnier" },
  match:     { label: "Aktuelles Match",      icon: Swords,       hint: "nur bei Turnier" },
  series:    { label: "Reihentabelle",        icon: Trophy,       hint: "nur bei Eventreihen" },
  community: { label: "Community",            icon: Clapperboard, hint: "Clip des Monats, Umfrage, Wanderpokal – nur ohne Turnier" },
  live:      { label: "Gerade live",          icon: Radio,        hint: "Raid-Tipps – nur ohne Turnier" },
};

export const CLIP_WIDGET_META: Record<ClipWidgetKey, Meta> = {
  title:  { label: "Titel",                  icon: Megaphone, hint: "dein Text, im Intro mit Countdown, dazu dein Kanal" },
  player: { label: "Clip-Player & Clip-Info", icon: Monitor,   hint: "Community-Clips mit Titel, Kanal und Spiel darunter" },
  footer: { label: "Fußzeile",               icon: Link2,     hint: "nächstes Event, sonst Link zur App" },
  raid:   { label: "Raid-Tipps",             icon: Radio,     hint: "nur im Outro: wer aus der Community gerade live ist" },
};
const CLIP_WIDGET_ORDER: ClipWidgetKey[] = ["title", "player", "footer", "raid"];

const card = "glass rounded-2xl p-5 mb-4";
const sectionTitle = "text-xs font-semibold text-gray-400 uppercase tracking-wide flex items-center gap-1.5";

/** Echte Vorschau (gespeicherter Stand) als verkleinerte Browserquelle. */
function LivePreview({ src, children }: { src?: string; children?: React.ReactNode }) {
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
    <div ref={ref} className="relative w-full aspect-video overflow-hidden rounded-xl border border-white/[0.08] bg-black/40">
      {src && w > 0 && (
        <iframe src={src} title="Vorschau" tabIndex={-1} className="absolute top-0 left-0 pointer-events-none"
          style={{ width: 1920, height: 1080, border: 0, transform: `scale(${w / 1920})`, transformOrigin: "top left" }} />
      )}
      {children}
    </div>
  );
}

/** Vorschau samt Hinweis; im Programm folgt sie sofort, dort steht sie auf der Bühne. */
function PreviewBlock({ src }: { src?: string }) {
  const studio = useInStudio();
  return (
    <StageBox>
      <LivePreview src={src} />
      {!studio && <p className="text-[11px] text-gray-500 mt-2">Die Vorschau zeigt den gespeicherten Stand und folgt nach wenigen Sekunden.</p>}
    </StageBox>
  );
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={`relative w-10 h-6 rounded-full shrink-0 transition-colors ${checked ? "bg-teal-500/70" : "bg-white/10"}`}>
      <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${checked ? "left-[18px]" : "left-0.5"}`} />
    </button>
  );
}

/* ── Pause ── */

export function PauseWidgetsEditor({ value, onChange, previewSrc, previewControls }: {
  value: PauseWidgets; onChange: (next: PauseWidgets) => void; previewSrc?: string; previewControls?: React.ReactNode;
}) {
  const setSlot = (key: PauseWidgetKey, slot: PauseSlot | null) => {
    const slots = { ...value.slots };
    if (slot) slots[key] = slot; else delete slots[key];
    onChange({ ...value, slots });
  };
  const rotating = PAUSE_SLOTS.some(s => widgetsInSlot(value, s).length > 1);

  const slotBox = (slot: PauseSlot) => {
    const keys = widgetsInSlot(value, slot);
    return (
      <div key={slot} className={`rounded-lg border border-dashed p-2 min-h-[64px] ${keys.length ? "border-teal-400/40 bg-teal-500/[0.07]" : "border-white/10"}`}>
        <p className="text-[10px] uppercase tracking-wide text-gray-500">{PAUSE_SLOT_LABELS[slot]}</p>
        {keys.length === 0
          ? <p className="text-[11px] text-gray-600">frei</p>
          : keys.map(k => <p key={k} className="text-xs text-gray-200 truncate">{PAUSE_WIDGET_META[k].label}</p>)}
        {keys.length > 1 && <p className="flex items-center gap-1 text-[10px] text-teal-300 mt-0.5"><Repeat className="w-3 h-3" /> wechseln sich ab</p>}
      </div>
    );
  };

  return (
    <>
      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className={sectionTitle}>
            Aufbau der Pause
            <HelpTip text="Feste Plätze: In der Mitte steht dein Titel, links und rechts je ein Platz oben und unten. Stehen mehrere Widgets auf einem Platz, wechseln sie sich ab. Widgets ohne Inhalt (z. B. Match ohne Turnier) werden übersprungen." />
          </h2>
          {previewControls}
        </div>
        <div className="grid grid-cols-[1fr_1.3fr_1fr] gap-2 mb-4">
          <div className="space-y-2">{slotBox("lt")}{slotBox("lb")}</div>
          <div className="rounded-lg border border-white/10 p-2 flex flex-col items-center justify-center text-center gap-1">
            <p className="text-xs text-gray-200 font-medium">Titel</p>
            {value.clips && <p className="text-[11px] text-gray-400">+ Community-Clips</p>}
            {value.footer && <p className="text-[10px] text-gray-500 mt-auto">Fußzeile</p>}
          </div>
          <div className="space-y-2">{slotBox("rt")}{slotBox("rb")}</div>
        </div>
        <PreviewBlock src={previewSrc} />
      </div>

      <div className={card}>
        <h2 className={`${sectionTitle} mb-3`}>Widgets</h2>
        <div className="space-y-2">
          {PAUSE_WIDGET_KEYS.map(key => {
            const meta = PAUSE_WIDGET_META[key];
            const current = value.slots[key] ?? null;
            return (
              <div key={key} className={`rounded-xl border border-white/[0.06] p-3 flex flex-col lg:flex-row lg:items-center gap-2 ${current ? "" : "opacity-70"}`}>
                <div className="flex items-start gap-2 lg:w-64 shrink-0">
                  <meta.icon className="w-4 h-4 text-teal-300 mt-0.5 shrink-0" />
                  <span>
                    <span className="block text-sm text-gray-200 font-medium">{meta.label}</span>
                    <span className="block text-[11px] text-gray-500 leading-snug">{meta.hint}</span>
                  </span>
                </div>
                <div className="flex flex-wrap rounded-lg border border-white/[0.08] overflow-hidden text-xs w-fit lg:ml-auto" role="radiogroup" aria-label={`Platz für ${meta.label}`}>
                  {([null, ...PAUSE_SLOTS] as (PauseSlot | null)[]).map(slot => (
                    <button key={slot ?? "off"} type="button" role="radio" aria-checked={current === slot} onClick={() => setSlot(key, slot)}
                      className={`px-2.5 py-1.5 transition-colors ${current === slot ? (slot ? "bg-teal-500/20 text-teal-200" : "bg-white/10 text-gray-200") : "text-gray-400 hover:text-gray-200"}`}>
                      {slot ? PAUSE_SLOT_LABELS[slot] : "Aus"}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 pt-4 border-t border-white/[0.06] space-y-3">
          <label className="flex items-center gap-3 cursor-pointer">
            <Switch checked={value.clips} onChange={v => onChange({ ...value, clips: v })} label="Community-Clips unter dem Titel" />
            <span>
              <span className="block text-sm text-gray-200 font-medium">Community-Clips unter dem Titel</span>
              <span className="block text-[11px] text-gray-500">Hat die Pause sonst nichts zu zeigen, laufen sie automatisch.</span>
            </span>
          </label>
          <label className="flex items-center gap-3 cursor-pointer">
            <Switch checked={value.footer} onChange={v => onChange({ ...value, footer: v })} label="Fußzeile" />
            <span>
              <span className="block text-sm text-gray-200 font-medium">Fußzeile</span>
              <span className="block text-[11px] text-gray-500">Link zur App bzw. mit wem du gerade gemeinsam streamst</span>
            </span>
          </label>
          {rotating && (
            <div>
              <p className="text-sm text-gray-200 font-medium mb-1">Wechsel alle {value.rotateSeconds} Sekunden</p>
              <input type="range" min={6} max={60} step={2} value={value.rotateSeconds}
                onChange={e => onChange({ ...value, rotateSeconds: Number(e.target.value) })} className="w-full max-w-sm accent-teal-500" aria-label="Wechseltakt" />
            </div>
          )}
        </div>
      </div>
    </>
  );
}

/* ── Intro · Clips · Outro ── */

export function ClipWidgetsEditor({ value, onChange, previewSrc }: {
  value: ClipWidgets; onChange: (next: ClipWidgets) => void; previewSrc?: string;
}) {
  const [variant, setVariant] = useState<"intro" | "clips" | "outro">("intro");
  const src = (() => {
    if (!previewSrc) return undefined;
    const u = new URL(previewSrc);
    u.searchParams.set("scene", variant);
    return u.toString();
  })();
  return (
    <div className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h2 className={sectionTitle}>
          Was soll zu sehen sein?
          <HelpTip text="Alle Widgets stehen an festen Plätzen: Titel oben, Clip-Player mittig mit Clip-Info darunter, Fußzeile unten. Im Outro rücken die Raid-Tipps rechts neben den Player." />
        </h2>
        <span className="flex rounded-lg border border-white/[0.08] overflow-hidden text-xs">
          {(["intro", "clips", "outro"] as const).map(v => (
            <button key={v} type="button" onClick={() => setVariant(v)}
              className={`px-2.5 py-1 transition-colors ${variant === v ? "bg-teal-500/20 text-teal-200" : "text-gray-400 hover:text-gray-200"}`}>
              {v === "intro" ? "Intro" : v === "clips" ? "Clips" : "Outro"}
            </button>
          ))}
        </span>
      </div>
      <div className="grid sm:grid-cols-2 gap-2 mb-4">
        {CLIP_WIDGET_ORDER.map(key => {
          const meta = CLIP_WIDGET_META[key];
          return (
            <label key={key} className={`rounded-xl border p-3 flex items-center gap-3 cursor-pointer transition-colors ${value[key] ? "border-teal-500/30 bg-teal-500/[0.06]" : "border-white/[0.06]"}`}>
              <Switch checked={value[key]} onChange={v => onChange({ ...value, [key]: v })} label={meta.label} />
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-sm text-gray-200 font-medium"><meta.icon className="w-3.5 h-3.5 text-teal-300" /> {meta.label}</span>
                <span className="block text-[11px] text-gray-500 leading-snug">{meta.hint}</span>
              </span>
            </label>
          );
        })}
      </div>
      <PreviewBlock src={src} />
    </div>
  );
}

/* ── Kamera ── */

const CAMERA_VARIANT_META: Record<CameraVariant, { label: string; hint: string }> = {
  solo: { label: "Nur Kamera", hint: "Großer Rahmen mittig, darunter Name, Twitch und Socials" },
  info: { label: "Kamera + Infos", hint: "Rechts zwei Plätze für Turnier- bzw. Community-Widgets" },
  chat: { label: "Kamera + Chat", hint: "Rechts dein Twitch-Chat im Rahmen – ohne extra OBS-Quelle. Chats aus der Community: unter Mehr" },
};

/** Kleines Schema einer Variante (Kamera, rechte Spalte, Leiste). */
export function VariantSketch({ variant }: { variant: CameraVariant }) {
  const cam = "absolute rounded-[3px] border-2 border-teal-400/70 bg-teal-400/10";
  const side = "absolute rounded-[3px] border border-dashed border-white/25";
  return (
    <div className="relative w-full aspect-video rounded-lg bg-black/40 border border-white/[0.06] overflow-hidden">
      {variant === "solo"
        ? <><span className={cam} style={{ left: "10%", top: "5%", width: "80%", height: "80%" }} /><span className="absolute left-[10%] right-[10%] bottom-[3%] h-[7%] rounded-sm bg-white/15" /></>
        : <>
            <span className={cam} style={{ left: "3%", top: "5%", width: "66%", height: "66%" }} />
            <span className="absolute left-[3%] w-[66%] top-[78%] h-[9%] rounded-sm bg-white/15" />
            {variant === "info"
              ? <><span className={side} style={{ left: "72%", top: "5%", width: "25%", height: "42%" }} /><span className={side} style={{ left: "72%", top: "52%", width: "25%", height: "42%" }} /></>
              : <span className="absolute rounded-[3px] border border-white/30 bg-white/[0.06]" style={{ left: "72%", top: "5%", width: "25%", height: "89%" }} />}
          </>}
    </div>
  );
}

export function CameraSceneEditor({ value, onChange, frames, onFramesChange, previewSrc, previewControls, twitchConnected }: {
  value: CameraScene; onChange: (next: CameraScene) => void;
  /** Greenscreen steht in der Rahmen-Einstellung (gilt für alle Szenen). */
  frames: FrameConfig; onFramesChange: (next: FrameConfig) => void;
  previewSrc?: string; previewControls?: React.ReactNode; twitchConnected?: boolean;
}) {
  const set = (patch: Partial<CameraScene>) => onChange({ ...value, ...patch });
  const setSlot = (key: PauseWidgetKey, slot: CameraSlot | null) => {
    const slots = { ...value.slots };
    if (slot) slots[key] = slot; else delete slots[key];
    set({ slots });
  };
  const rotating = CAMERA_SLOTS.some(s => cameraWidgetsInSlot(value, s).length > 1);
  const gs = isGreenscreen(frames, "camera");
  // Freigestellt nur in anderen Szenen: In OBS braucht diese Szene dann eine Kamera ohne Freistellung.
  const mixed = !gs && (isGreenscreen(frames, "game") || isGreenscreen(frames, "pause"));
  const free = gs && value.greenscreenLook === "free";
  const rect = cameraSceneRect(value.variant, free);
  const studio = useInStudio();

  return (
    <>
      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className={sectionTitle}>
            Aufbau
            <HelpTip text="Für Momente ohne Spiel – Begrüßung, Just Chatting, Gespräche. Hintergrund ist dein Pausen-Hintergrund, der Rahmen kommt aus deinem Stil. Alles steht an festen Plätzen." />
          </h2>
          {value.variant === "info" && previewControls}
        </div>
        <div className="grid sm:grid-cols-3 gap-2 mb-4" role="radiogroup" aria-label="Aufbau der Kamera-Szene">
          {CAMERA_VARIANTS.map(v => (
            <button key={v} type="button" role="radio" aria-checked={value.variant === v} onClick={() => set({ variant: v })}
              className={`rounded-xl border p-2.5 text-left transition-colors ${value.variant === v ? "border-teal-500/50 bg-teal-500/[0.08]" : "border-white/[0.06] hover:border-white/20"}`}>
              <VariantSketch variant={v} />
              <span className="block text-sm text-gray-200 font-medium mt-2">{CAMERA_VARIANT_META[v].label}</span>
              <span className="block text-[11px] text-gray-500 leading-snug">{CAMERA_VARIANT_META[v].hint}</span>
            </button>
          ))}
        </div>
        <PreviewBlock src={previewSrc} />
      </div>

      <div className={card}>
        <h2 className={`${sectionTitle} mb-3`}>Leiste {free ? "über" : "unter"} der Kamera</h2>
        <div className="grid sm:grid-cols-3 gap-2">
          {([
            ["nameplate", "Logo & Kanal", "OMA-Logo und dein Kanal im Wechsel"],
            ["twitch", "Twitch", twitchConnected !== false ? "Letzter Follower, letzter Sub, Follower-Ziel – im Wechsel" : "braucht den Twitch-Login im Profil"],
            ["socials", "Socials", frames.socials.length ? "deine Social-Leiste" : "Einträge legst du unter „Im Spiel → Kamera & Name“ an"],
          ] as const).map(([key, label, hint]) => (
            <label key={key} className={`rounded-xl border p-3 flex items-center gap-3 cursor-pointer transition-colors ${value[key] ? "border-teal-500/30 bg-teal-500/[0.06]" : "border-white/[0.06]"}`}>
              <Switch checked={value[key]} onChange={v => set({ [key]: v })} label={label} />
              <span className="min-w-0">
                <span className="block text-sm text-gray-200 font-medium">{label}</span>
                <span className="block text-[11px] text-gray-500 leading-snug">{hint}</span>
              </span>
            </label>
          ))}
        </div>
      </div>

      {value.variant === "info" && (
        <div className={card}>
          <h2 className={`${sectionTitle} mb-1`}>
            Widgets rechts
            <HelpTip text="Mit Turnier zeigen sie Tabelle, Live-Info und Match, ohne Turnier nächste Events, Community und wer gerade live ist. Mehrere auf einem Platz wechseln sich ab, leere werden übersprungen." />
          </h2>
          <p className="text-[11px] text-gray-500 mb-3">Dieselben Widgets wie in der Pause.</p>
          <div className="space-y-2">
            {PAUSE_WIDGET_KEYS.map(key => {
              const meta = PAUSE_WIDGET_META[key];
              const current = value.slots[key] ?? null;
              return (
                <div key={key} className={`rounded-xl border border-white/[0.06] p-3 flex flex-col sm:flex-row sm:items-center gap-2 ${current ? "" : "opacity-70"}`}>
                  <div className="flex items-start gap-2 min-w-0">
                    <meta.icon className="w-4 h-4 text-teal-300 mt-0.5 shrink-0" />
                    <span>
                      <span className="block text-sm text-gray-200 font-medium">{meta.label}</span>
                      <span className="block text-[11px] text-gray-500 leading-snug">{meta.hint}</span>
                    </span>
                  </div>
                  <div className="flex rounded-lg border border-white/[0.08] overflow-hidden text-xs w-fit sm:ml-auto shrink-0" role="radiogroup" aria-label={`Platz für ${meta.label}`}>
                    {([null, ...CAMERA_SLOTS] as (CameraSlot | null)[]).map(slot => (
                      <button key={slot ?? "off"} type="button" role="radio" aria-checked={current === slot} onClick={() => setSlot(key, slot)}
                        className={`px-2.5 py-1.5 transition-colors ${current === slot ? (slot ? "bg-teal-500/20 text-teal-200" : "bg-white/10 text-gray-200") : "text-gray-400 hover:text-gray-200"}`}>
                        {slot ? CAMERA_SLOT_LABELS[slot] : "Aus"}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          {rotating && (
            <div className="mt-4 pt-4 border-t border-white/[0.06]">
              <p className="text-sm text-gray-200 font-medium mb-1">Wechsel alle {value.rotateSeconds} Sekunden</p>
              <input type="range" min={6} max={60} step={2} value={value.rotateSeconds}
                onChange={e => set({ rotateSeconds: Number(e.target.value) })} className="w-full max-w-sm accent-teal-500" aria-label="Wechseltakt" />
            </div>
          )}
        </div>
      )}

      <div className={card}>
        <GreenscreenSwitch value={frames} onChange={onFramesChange} scene="camera" />
        {gs && (
          <div className="grid sm:grid-cols-2 gap-2 mt-3" role="radiogroup" aria-label="Darstellung mit Greenscreen">
            {([["framed", "Im Rahmen", "Du stehst im Rahmen vor deinem Hintergrund – und darfst auch herausragen."], ["free", "Frei stehend", "Kein Rahmen: Du stehst unten bündig direkt in der Szene."]] as const).map(([key, label, hint]) => (
              <button key={key} type="button" role="radio" aria-checked={value.greenscreenLook === key} onClick={() => set({ greenscreenLook: key })}
                className={`rounded-xl border p-3 text-left transition-colors ${value.greenscreenLook === key ? "border-teal-500/50 bg-teal-500/[0.08]" : "border-white/[0.06] hover:border-white/20"}`}>
                <span className="block text-sm text-gray-200 font-medium">{label}</span>
                <span className="block text-[11px] text-gray-500 leading-snug">{hint}</span>
              </button>
            ))}
          </div>
        )}
        {!studio && <div className="mt-4 pt-4 border-t border-white/[0.06] flex gap-3 text-xs text-gray-400">
          <Info className="w-4 h-4 text-teal-300 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-sm text-gray-200 font-medium">So legst du die Kamera in OBS {gs ? "darüber" : "darunter"}</p>
            {gs
              ? <p>Kamera-Quelle <b className="text-gray-200">über</b> die Overlay-Quelle ziehen und ihr den Filter „Chroma Key“ (bzw. deine Freistellung) geben. Dann Rechtsklick → Transformieren → Transformation bearbeiten:</p>
              : <p>Kamera-Quelle <b className="text-gray-200">unter</b> die Overlay-Quelle ziehen – das Overlay spart die Fläche aus. Dann Rechtsklick → Transformieren → Transformation bearbeiten:</p>}
            <p className="font-mono text-gray-200">Position {rect.x} × {rect.y} px · Größe {rect.width} × {rect.height} px</p>
            <p>Die Kamera ist hier immer 16:9. Passt deine nicht, schneidest du sie in OBS zu (Alt + Ziehen am Rand).</p>
            {mixed && (
              <p className="text-amber-200/90">
                Im Spiel bzw. in der Pause ist deine Kamera freigestellt, hier nicht: Die Freistellung hängt in OBS an der Kamera-Quelle. Nimm in dieser
                OBS-Szene eine Kamera-Quelle ohne den Filter – z. B. bei NVIDIA Broadcast die normale statt der Broadcast-Kamera, oder eine
                geklonte Quelle (Plugin „Source Clone“) ohne Filter.
              </p>
            )}
          </div>
        </div>}
      </div>
    </>
  );
}
