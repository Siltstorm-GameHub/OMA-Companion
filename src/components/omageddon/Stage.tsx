"use client";
// ============================================
// OMAgeddon — Bühne des Startbildschirms: die gewählte Figur mit ihrer Waffe im ersten Raum des Szenarios, der Gegenspieler schaut zu
// ============================================

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ARENA_H, ARENA_W, bossesOf, HEROES, SCENARIO_IDS, SCENARIOS, type HeroId, type ScenarioDef, type ScenarioId, type WeaponId } from "@/lib/omageddon/data";
import { groundSvg } from "./rooms";
import { heroIcon, spriteIcon, weaponIcon } from "./sprites";
import { HIDDEN, useAllyStage } from "./ui";

const LINE_MS = 8000;

/** `children`: Inhalt am unteren Rand (Name der Figur, am PC auch die Auswahl) */
export function Stage({ scenario, custom, hero, weapon, title, children }: { /** Kampagne aus dem Workshop, geht vor `scenario` */ custom?: ScenarioDef; /** null: Endlos-Modus */ scenario: ScenarioId | null; hero: HeroId; weapon: WeaponId; title: ReactNode; children: ReactNode }) {
  const [line, setLine] = useState(0);
  // Endlos: Omas Wohnzimmer, und alle Gegenspieler reden durcheinander
  const id = scenario ?? SCENARIO_IDS[line % SCENARIO_IDS.length];
  const says = custom ? custom.taunts[line % custom.taunts.length] : scenario ? SCENARIOS[id].taunts[line % SCENARIOS[id].taunts.length] : SCENARIOS[id].endlessLines[Math.floor(line / SCENARIO_IDS.length) % SCENARIOS[id].endlessLines.length];
  // Kapitel 2 ist noch nicht offen: Im Endlos-Modus redet sein Gegenspieler nur als Umriss mit
  const secret = useAllyStage() === "geheim" && !custom && !scenario && id === "haus";
  const room = custom ? custom.waves[0].room : scenario ? SCENARIOS[scenario].waves[0].room : "wohnzimmer";
  const floor = useMemo(() => `data:image/svg+xml,${encodeURIComponent(groundSvg(room, ARENA_W, ARENA_H))}`, [room]);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setLine((n) => n + 1), LINE_MS);
    return () => clearInterval(t);
  }, []);
  // Der Teppich liegt genau in der Mitte des Bodens, deshalb Boden und Figur auf denselben Punkt
  const spot = "absolute left-1/2 top-[50%] -translate-x-1/2 -translate-y-1/2 split:top-[46%]";
  return (
    <div className="relative h-[34dvh] min-h-60 overflow-hidden [@media(max-height:760px)_and_(orientation:portrait)]:min-h-52 split:h-full split:min-h-0">
      <div aria-hidden className="contents">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={floor} alt="" draggable={false} className={`${spot} w-[max(1000px,110vw,95dvh)] max-w-none brightness-75 split:w-[max(1300px,170dvh,75vw)] short:w-[max(760px,75vw)]`} />
        <div className="absolute inset-0 bg-[linear-gradient(#0a0a10cc,#0a0a1000_30%,#0a0a1000_50%,#0a0a10f2_92%)]" />
        <div className="absolute right-3 top-3 flex w-40 flex-col items-end gap-1.5 split:right-6 split:top-6 split:w-56 short:right-3 short:top-3 short:w-36">
          <p className="rounded-control bg-fg px-3 py-1.5 text-left text-xs font-bold leading-snug text-canvas split:text-sm short:text-[0.7rem]">{says}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={spriteIcon(custom ? custom.waves.at(-1)!.boss! : bossesOf(id).at(-1)!)} alt="" draggable={false} className={`h-16 w-auto motion-safe:animate-[oma-wippen_4s_ease-in-out_infinite] split:h-28 short:h-12 ${secret ? HIDDEN : ""}`} />
        </div>
        <div className={`${spot} h-[15dvh] min-h-28 [@media(max-height:760px)_and_(orientation:portrait)]:min-h-22 split:h-[31dvh] short:h-[30dvh] short:min-h-0`}>
          <div className="relative h-full motion-safe:animate-[oma-wippen_2.6s_ease-in-out_infinite]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={heroIcon("normal", hero)} alt="" draggable={false} className="h-full w-auto max-w-none drop-shadow-[0_10px_8px_#000a]" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={weaponIcon(weapon)} alt="" draggable={false} className="absolute left-[92%] top-[30%] h-[24%] w-auto max-w-none -rotate-12 drop-shadow-[0_6px_5px_#000a]" />
          </div>
        </div>
      </div>
      <div className="absolute left-4 top-2 split:left-6 split:top-4 short:left-4 short:top-2">{title}</div>
      <div className="absolute inset-x-3 bottom-0 text-center split:inset-x-6 split:bottom-5 short:inset-x-3 short:bottom-2">
        <h2 className="text-2xl font-extrabold leading-tight [text-shadow:0_2px_6px_#000] short:text-lg">{HEROES[hero].name}</h2>
        {children}
      </div>
    </div>
  );
}
