"use client";

import { LayoutGrid, Tv2, Swords, Trophy, Clapperboard, Radio, Megaphone, Monitor, Link2 } from "@/components/icons";
import { type ClipWidgetKey, type PauseWidgetKey, type CameraVariant } from "./sceneLayouts";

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

