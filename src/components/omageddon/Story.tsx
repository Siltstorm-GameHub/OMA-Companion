"use client";
// ============================================
// OMAgeddon — Gesprächsszenen der Kampagnen und das Buch zum Nachlesen
// ============================================

import { useEffect, useRef, useState } from "react";
import { BookOpen, ChevronRight, Lock, Play, SkipForward, X } from "lucide-react";
import { ARENA_H, ARENA_W, HERO_IDS, ROOMS, SCENARIOS, type HeroId, type RoomId, type ScenarioId } from "@/lib/omageddon/data";
import { sceneKey, sceneRoom, SPEAKER_NAMES, STORY, type FounderId, type SceneAt, type StoryLine, type StoryScene } from "@/lib/omageddon/story";
import { ALLY_WAVES } from "./ally";
import { RestartPicture } from "./AllyRestart";
import { DEER } from "./founders";
import { friendIcon } from "./friends";
import { guestIcon } from "./guests";
import { groundSvg } from "./rooms";
import { heroIcon, spriteIcon } from "./sprites";
import { Button, Panel, SAFE_SIDES, SHADOW, useAllyStage } from "./ui";

export function portrait({ who, mood = "normal" }: StoryLine): string | null {
  switch (who) {
    case "erzaehler": return null;
    case "mia": return guestIcon("mia");
    case "ally": return ALLY_WAVES;
    case "fernseher": return spriteIcon("helfi");
    case "rabatto": case "barista": case "mixer": return spriteIcon(who);
    default: return heroIcon(mood, who);
  }
}

const FOUNDER_IDS: FounderId[] = ["erle", "kleinholz", "siltstorm"];

function Row({ pictures, sway = false, className = "" }: { pictures: string[]; sway?: boolean; className?: string }) {
  const shadow = useAllyStage() !== "echt";
  return (
    <div className={`flex w-full items-end justify-center ${className}`}>
      {pictures.map((src, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={i} src={src} alt="" draggable={false} className={`h-auto max-h-full min-w-0 flex-1 object-contain object-bottom ${shadow && src === ALLY_WAVES ? SHADOW : "drop-shadow-[0_8px_8px_#000c]"} ${sway ? "motion-safe:animate-[oma-wippen_2.2s_ease-in-out_infinite]" : ""}`} style={{ animationDelay: `${i * -0.37}s` }} />
      ))}
    </div>
  );
}

/** Mehrere auf einem Bild: die Gründer allein am Handy, sonst alle zusammen mit den Gründern vorn. Auf der Kaffeefahrt gibt es nur Oma und die drei, im Haus ist auch ALLY dabei */
function Group({ picture, trip }: { picture: "freunde" | "alle" | "fastalle"; trip: boolean }) {
  if (picture === "freunde") return <Row pictures={FOUNDER_IDS.map((id) => friendIcon(`${id}Phone`))} className="h-[75%] gap-[9%]" />;
  const others = HERO_IDS.filter((id) => (trip ? id === "oma" : !FOUNDER_IDS.some((f) => f === id))).map((id) => heroIcon("level", id));
  return (
    <div className="flex h-full w-full flex-col items-center justify-end">
      <Row pictures={trip ? others : [...others, ALLY_WAVES]} sway className="h-[44%]" />
      <Row pictures={FOUNDER_IDS.filter((id) => picture === "alle" || id !== "kleinholz").map((id) => heroIcon("level", id))} sway className="relative -mt-3 h-[56%] max-w-md" />
    </div>
  );
}

export interface ScenePlace { /** Name der Kampagne */ name: string; room: RoomId; /** Auf Gruppenbildern nur Oma und die Gründer */ trip: boolean }
export const chapterPlace = (id: ScenarioId, at: SceneAt): ScenePlace => ({ name: SCENARIOS[id].name, room: sceneRoom(id, at), trip: id === "kaffeefahrt" });

/** Ein Gespräch, Sprechblase für Sprechblase. `onDone` auch beim Überspringen */
/** Wer gerade spricht, oder das Bild dazu. Füllt die Höhe des Rahmens */
export function SceneFigure({ line, trip }: { line: StoryLine; trip: boolean }) {
  const shadow = useAllyStage() !== "echt", picture = line.picture === "hirsch" ? DEER : portrait(line);
  if (line.picture === "neustart") return <RestartPicture className="h-full" />;
  if (line.picture && line.picture !== "hirsch") return <Group picture={line.picture} trip={trip} />;
  // eslint-disable-next-line @next/next/no-img-element
  return picture && <img key={line.who} src={picture} alt="" draggable={false} className={`h-full w-auto max-w-[70%] object-contain motion-safe:animate-[oma-wippen_2.6s_ease-in-out_infinite] ${shadow && line.who === "ally" ? SHADOW : "drop-shadow-[0_10px_10px_#000c]"}`} />;
}

export function SceneView({ place, scene, onDone, last = "Los geht’s" }: { place: ScenePlace; scene: StoryScene; onDone: () => void; last?: string }) {
  const [n, setN] = useState(0);
  const line = scene.lines[n], end = n === scene.lines.length - 1, { room } = place;
  const shadow = useAllyStage() !== "echt";
  const next = useRef<HTMLDivElement>(null);
  // Leertaste und Eingabe blättern sofort weiter
  useEffect(() => { next.current?.querySelector<HTMLButtonElement>("[data-pad-default]")?.focus(); }, []);
  return (
    <div role="dialog" aria-modal="true" aria-label={scene.title} className="absolute inset-0 z-10 flex flex-col justify-end bg-canvas" style={SAFE_SIDES}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`data:image/svg+xml,${encodeURIComponent(groundSvg(room, ARENA_W, ARENA_H))}`} alt="" draggable={false} className="absolute inset-0 size-full object-cover brightness-75" />
      <div aria-hidden className="absolute inset-0 bg-[linear-gradient(#0a0a10aa,#0a0a1000_35%,#0a0a10e6)]" />
      <div className="absolute inset-x-4 top-[max(1rem,env(safe-area-inset-top))] text-center short:top-2">
        <p className="text-sm font-semibold text-muted">{place.name}, {ROOMS[room].name}</p>
        <h2 className="text-2xl font-extrabold [text-shadow:0_2px_8px_#000] sm:text-3xl short:text-lg">{scene.title}</h2>
      </div>
      <div className="relative mx-auto flex w-full max-w-2xl flex-col pb-[max(1rem,env(safe-area-inset-bottom))] short:pb-2">
        <div className="flex h-[34vh] items-end justify-center short:h-[30vh]" aria-hidden>
          <SceneFigure line={line} trip={place.trip} />
        </div>
        <div className="min-h-36 rounded-card border-2 border-line-strong bg-surface p-4 shadow-card sm:p-5 short:min-h-0 short:p-3" aria-live="polite">
          {SPEAKER_NAMES[line.who] && <p className="mb-1 font-extrabold text-primary">{SPEAKER_NAMES[line.who]}</p>}
          <p className={`text-lg leading-snug short:text-base ${line.who === "erzaehler" ? "italic text-muted" : ""}`}>{shadow && line.shadow ? line.shadow : line.text}</p>
        </div>
        <div ref={next} className="mt-3 flex items-center gap-3 short:mt-2">
          <Button padBack onClick={onDone}><SkipForward size={16} /> Überspringen</Button>
          <p className="grow text-center text-sm tabular-nums text-muted">{n + 1} von {scene.lines.length}</p>
          <Button primary padDefault padInstant onClick={() => (end ? onDone() : setN(n + 1))}>{end ? <><Play size={16} /> {last}</> : <>Weiter <ChevronRight size={18} /></>}</Button>
        </div>
      </div>
    </div>
  );
}

/** Alle Szenen zum Nachlesen; noch nicht erlebte bleiben geheim */
export function StoryBook({ ids, hero, seen, onClose }: { ids: ScenarioId[]; hero: HeroId; seen: string[]; onClose: () => void }) {
  const [open, setOpen] = useState<{ id: ScenarioId; scene: StoryScene } | null>(null);
  if (open) return <SceneView place={chapterPlace(open.id, open.scene.at)} scene={open.scene} onDone={() => setOpen(null)} last="Fertig" />;
  return (
    <Panel title="Die Geschichte" mood="normal" hero={hero} wide>
      <div className="grid gap-5 md:grid-cols-2">
        {ids.map((id) => (
          <section key={id}>
            <h3 className="mb-2 text-lg font-extrabold">{SCENARIOS[id].name}</h3>
            <ul className="space-y-2">
              {STORY[id].map((scene) => {
                const known = seen.includes(sceneKey(id, scene.at)), where = scene.at === "sieg" ? "Nach dem Sieg" : `Vor Welle ${scene.at}`;
                return (
                  <li key={scene.at}>
                    <button type="button" disabled={!known} onClick={() => setOpen({ id, scene })} className="flex min-h-12 w-full items-center gap-3 rounded-control border border-line bg-surface-2 px-3 py-2 text-left enabled:hover:border-primary disabled:text-muted">
                      {known ? <BookOpen size={18} className="shrink-0 text-primary" /> : <Lock size={16} className="shrink-0" />}
                      <span><span className="block font-bold">{known ? scene.title : "Noch nicht erlebt"}</span><span className="block text-xs text-muted">{where}</span></span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <Button padDefault padBack onClick={onClose} className="sticky bottom-3 mt-5 w-full shadow-card"><X size={18} /> Schließen</Button>
    </Panel>
  );
}
