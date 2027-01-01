"use client";

import { Plus, Trash2 } from "@/components/icons";
import { useInStudio } from "./EditorShell";
import { CAMERA_ASPECTS, CAMERA_STYLES, SOCIAL_PLATFORMS, SOCIALS_MAX, NAME_SUB_MAX, SOCIAL_HANDLE_MAX, GREENSCREEN_SCENES, isGreenscreen, type FrameConfig, type SocialPlatform, type GreenscreenScene } from "./frames";

const chip = (active: boolean) =>
  `text-sm rounded-xl px-3 py-1.5 border transition-all ${
    active ? "bg-teal-500/15 border-teal-500/40 text-teal-200" : "border-white/[0.08] text-gray-300 hover:border-white/20"
  }`;

/** Stil des Kamera-Rahmens — steht unter „Aussehen“, weil er zum Design gehört. */
export function CameraStylePicker({ value, onChange }: { value: FrameConfig["style"]; onChange: (style: FrameConfig["style"]) => void }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {CAMERA_STYLES.map(s => (
        <button key={s.key} type="button" aria-pressed={value === s.key} onClick={() => onChange(s.key)} className={`${chip(value === s.key)} text-left`}>
          <span className="block font-medium">{s.label}</span>
          <span className="block text-[11px] text-gray-500 leading-snug">{s.hint}</span>
        </button>
      ))}
    </div>
  );
}

const SCENE_NAME: Record<GreenscreenScene, string> = { game: "im Spiel", pause: "in der Pause", camera: "in der Kamera-Szene" };

/**
 * Freigestellte Kamera (Greenscreen oder virtuell entfernter Hintergrund) — je Szene. So kann man im
 * Spiel freigestellt erscheinen und in der Kamera-Szene den echten Hintergrund zeigen: In OBS bekommt
 * die Kamera dann nur in der Spiel-Szene den Filter.
 */
export function GreenscreenSwitch({ value, onChange, scene }: { value: FrameConfig; onChange: (next: FrameConfig) => void; scene: GreenscreenScene }) {
  const on = isGreenscreen(value, scene);
  const studio = useInStudio();
  const others = GREENSCREEN_SCENES.filter(s => s !== scene && isGreenscreen(value, s)).map(s => SCENE_NAME[s]);
  return (
    <label className="flex items-start gap-3 cursor-pointer">
      <input type="checkbox" className="accent-teal-500 w-4 h-4 shrink-0 mt-0.5" checked={on}
        onChange={e => onChange({ ...value, greenscreen: { ...value.greenscreen, [scene]: e.target.checked } })} />
      <span>
        <span className="block text-sm text-gray-200 font-medium">Kamera {SCENE_NAME[scene]} freigestellt (Greenscreen oder Hintergrund entfernt)</span>
        <span className="block text-[11px] text-gray-500">
          {studio ? "Folgt der Rahmen deiner Kamera, erkennt das Studio das selbst. " : scene === "camera"
            ? "Dann kommt die Kamera in OBS über das Overlay. "
            : "Statt eines Kastens steht ein leuchtender Boden unter dir, und die Kamera kommt in OBS über das Overlay. "}
          Gilt nur für diese Szene – so kannst du z. B. im Spiel freigestellt und im Talk mit echtem Hintergrund zu sehen sein.
          {others.length > 0 && <> Freigestellt außerdem: {others.join(", ")}.</>}
        </span>
      </span>
    </label>
  );
}

/** Seitenverhältnis des Kamera-Rahmens. */
export function CameraAspectPicker({ value, onChange }: { value: FrameConfig["aspect"]; onChange: (aspect: FrameConfig["aspect"]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {CAMERA_ASPECTS.map(a => (
        <button key={a} type="button" aria-pressed={value === a} onClick={() => onChange(a)} className={chip(value === a)}>
          {a}{a === "9:16" ? " · Hochkant" : a === "1:1" ? " · Quadrat" : ""}
        </button>
      ))}
    </div>
  );
}

/** Zweite Zeile im Namensbanner. */
export function NameSubInput({ value, onChange }: { value: string | null; onChange: (nameSub: string | null) => void }) {
  return (
    <input
      id="frame-name-sub" className="input-glass" maxLength={NAME_SUB_MAX}
      value={value ?? ""} placeholder="leer = dein Twitch-Kanal, z. B. „Heute: Rocket League“"
      onChange={e => onChange(e.target.value || null)}
    />
  );
}

/** Einträge der Social-Leiste. */
export function SocialLinksEditor({ value, onChange }: { value: FrameConfig["socials"]; onChange: (socials: FrameConfig["socials"]) => void }) {
  const setSocial = (i: number, patch: Partial<FrameConfig["socials"][number]>) => onChange(value.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  return (
    <div className="space-y-2">
      {value.map((s, i) => (
        <div key={i} className="flex gap-2">
          <select
            value={s.platform}
            onChange={e => setSocial(i, { platform: e.target.value as SocialPlatform })}
            className="input-glass w-36 shrink-0"
            aria-label="Plattform"
          >
            {SOCIAL_PLATFORMS.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
          </select>
          <input
            className="input-glass flex-1 min-w-0" maxLength={SOCIAL_HANDLE_MAX} value={s.handle}
            placeholder={SOCIAL_PLATFORMS.find(p => p.key === s.platform)?.placeholder}
            onChange={e => setSocial(i, { handle: e.target.value })}
            aria-label="Name oder Link"
          />
          <button
            type="button" onClick={() => onChange(value.filter((_, j) => j !== i))}
            className="px-2.5 rounded-lg border border-white/[0.08] text-gray-500 hover:text-rose-300" aria-label="Eintrag entfernen"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ))}
      {value.length < SOCIALS_MAX && (
        <button
          type="button"
          onClick={() => onChange([...value, { platform: value.length ? "youtube" : "twitch", handle: "" }])}
          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-white/[0.08] text-gray-400 hover:text-teal-300"
        >
          <Plus className="w-3.5 h-3.5" /> Eintrag hinzufügen
        </button>
      )}
    </div>
  );
}

