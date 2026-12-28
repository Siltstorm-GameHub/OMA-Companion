"use client";
// OMAgeddon — Übersicht der Kampagnen (im Code: Szenarien), geöffnet über „Wechseln“ auf dem Startbildschirm

import { Lock, X } from "lucide-react";
import { ARENA_H, ARENA_W, bossesOf, ENEMIES, MAX_DANGER, SCENARIOS, type HeroId, type ScenarioId } from "@/lib/omageddon/data";
import { isScenarioOpen, scenarioTask, wonDangerIn, type Progress } from "@/lib/omageddon/unlocks";
import { groundSvg } from "./rooms";
import { spriteIcon } from "./sprites";
import { Button, Panel } from "./ui";

interface Props {
  ids: ScenarioId[]; active: ScenarioId; hero: HeroId; progress: Progress; tester: boolean;
  bests: Partial<Record<ScenarioId, number>>; onPick: (id: ScenarioId) => void; onClose: () => void;
}

export function ScenarioPicker({ ids, active, hero, progress, tester, bests, onPick, onClose }: Props) {
  return (
    <Panel title="Kampagne wählen" mood="normal" hero={hero} wide>
      <ul className="grid gap-3 md:grid-cols-2">
        {ids.map((id, i) => {
          const s = SCENARIOS[id], open = isScenarioOpen(id, progress, tester), boss = bossesOf(id).at(-1)!, best = bests[id] ?? 0;
          return (
            <li key={id}>
              <button type="button" aria-pressed={id === active} disabled={!open} onClick={() => onPick(id)}
                className={`flex h-full w-full flex-col overflow-hidden rounded-card border-2 text-left transition ${id === active ? "border-primary bg-primary-soft" : "border-line bg-surface-2 enabled:hover:border-line-strong"}`}>
                <span className="relative block h-28 w-full overflow-hidden short:h-20">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`data:image/svg+xml,${encodeURIComponent(groundSvg(s.waves[0].room, ARENA_W, ARENA_H))}`} alt="" draggable={false} className={`absolute inset-0 size-full object-cover ${open ? "brightness-75" : "brightness-50 grayscale"}`} />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={spriteIcon(boss)} alt="" draggable={false} className={`absolute bottom-2 left-1/2 h-20 w-auto -translate-x-1/2 short:h-14 ${open ? "" : "brightness-0"}`} />
                </span>
                <span className="flex grow flex-col gap-1 p-3">
                  <span className="flex flex-wrap items-center gap-2 text-lg font-extrabold leading-tight">
                    {!open && <Lock size={16} className="text-muted" aria-hidden />}<span><span className="block text-xs font-bold text-primary">Kapitel {i + 1}</span>{s.name}</span>
                    {s.status === "vorschau" && !progress.community.includes(`scenario:${id}`) && <span className="rounded-control bg-coin-soft px-2 py-0.5 text-xs font-bold text-coin">Vorschau, nur für Admins</span>}
                  </span>
                  <span className="text-sm text-muted">{s.story}</span>
                  <span className="mt-auto pt-1 text-sm font-semibold">
                    {open
                      ? <>Endgegner: {ENEMIES[boss].name}. {wonDangerIn(progress, id) > 0 ? `Gewonnen bis Stufe ${wonDangerIn(progress, id)} von ${MAX_DANGER}. ` : "Noch nicht gewonnen. "}{best > 0 && `Bestwert: ${best.toLocaleString("de-DE")}`}</>
                      : <>Gesperrt: {scenarioTask(id)}</>}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-sm text-muted">Jede Kampagne hat eigene Stufen. Deine Figuren, Waffen und Gegenstände gelten überall.</p>
      <Button padDefault padBack onClick={onClose} className="sticky bottom-3 mt-4 w-full shadow-card"><X size={18} /> Schließen</Button>
    </Panel>
  );
}
