"use client";

import { Check, Wand2 } from "@/components/icons";
import { AUTO_PAUSE_BACKGROUND, PAUSE_BACKGROUNDS, getPauseBackground, pauseThumbnail, resolvePauseBackground, type PauseBackground } from "./pauseBackgrounds";
import type { ThemePresetKey } from "./theme";

/** Hintergrund von Pause, Intro, Clips, Outro und Kamera-Szene; „Passend zum Stil“ folgt der Vorlage. */
export default function BackgroundPicker({ value, onChange, preset }: { value: string; onChange: (key: string) => void; preset: ThemePresetKey }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
      <BackgroundTile
        bg={getPauseBackground(resolvePauseBackground(AUTO_PAUSE_BACKGROUND, preset))}
        label="Passend zum Stil" hint="wechselt mit deinem Stil und bei Events mit"
        active={value === AUTO_PAUSE_BACKGROUND} onPick={() => onChange(AUTO_PAUSE_BACKGROUND)}
        badge
      />
      {PAUSE_BACKGROUNDS.map(bg => <BackgroundTile key={bg.key} bg={bg} active={value === bg.key} onPick={() => onChange(bg.key)} />)}
    </div>
  );
}

function BackgroundTile({
  bg, active, onPick, label, hint, badge = false,
}: { bg: PauseBackground; active: boolean; onPick: () => void; label?: string; hint?: string; badge?: boolean }) {
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={active}
      className={`relative aspect-video rounded-xl overflow-hidden text-left transition-all ${
        active ? "ring-2 ring-teal-400 ring-offset-2 ring-offset-black/60" : "ring-1 ring-white/10 hover:ring-white/30"
      }`}
      style={{
        backgroundImage: bg.image ? `${bg.overlay}, url(${pauseThumbnail(bg)})` : `${bg.overlay}, repeating-conic-gradient(#2a2a32 0% 25%, #1c1c22 0% 50%) 50% / 16px 16px`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      {badge && (
        <span className="absolute top-1.5 left-1.5 flex items-center gap-1 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-teal-200">
          <Wand2 className="w-3 h-3" /> Automatisch
        </span>
      )}
      <span className="absolute inset-x-0 bottom-0 px-2 py-1.5 bg-gradient-to-t from-black/85 to-transparent">
        <span className="block text-xs font-semibold text-white">{label ?? bg.label}</span>
        <span className="block text-[10px] text-gray-300">{hint ?? bg.hint}</span>
      </span>
      {active && <Check className="absolute top-1.5 right-1.5 w-4 h-4 text-teal-300" />}
    </button>
  );
}
