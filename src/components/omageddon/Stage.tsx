"use client";
// ============================================
// OMAgeddon — Titelbild des Startbildschirms: der erste Raum des Szenarios, davor die gewählte Figur mit ihrer Waffe, der Gegenspieler schaut zu
// ============================================

import { useEffect, useMemo, useState } from "react";
import { ARENA_H, ARENA_W, bossesOf, SCENARIO_IDS, SCENARIOS, type HeroId, type RoomId, type ScenarioDef, type ScenarioId, type WeaponId } from "@/lib/omageddon/data";
import { groundSvg } from "./rooms";
import { heroIcon, spriteIcon, weaponIcon } from "./sprites";
import { HIDDEN, useAllyStage } from "./ui";

const LINE_MS = 8000;

interface Scene { /** Kampagne aus der Werkstatt, geht vor `scenario` */ custom?: ScenarioDef; /** null: Endlos-Modus */ scenario: ScenarioId | null }

/** Der Boden eines Raums, hinter dem ganzen Bildschirm */
export function RoomFloor({ room, className }: { room: RoomId; className: string }) {
  const floor = useMemo(() => `data:image/svg+xml,${encodeURIComponent(groundSvg(room, ARENA_W, ARENA_H))}`, [room]);
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={floor} alt="" draggable={false} className={`absolute left-1/2 max-w-none -translate-x-1/2 -translate-y-1/2 ${className}`} />;
}

/** Titelbild: der erste Raum, in der Mitte warm beleuchtet. Endlos: Omas Wohnzimmer */
export function Backdrop({ scenario, custom }: Scene) {
  const room = custom ? custom.waves[0].room : scenario ? SCENARIOS[scenario].waves[0].room : "wohnzimmer";
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden bg-[#1c0f18]">
      <RoomFloor room={room} className="top-[30%] w-[1300px] split:top-[47%] split:w-[max(1500px,138vw)] short:w-[max(1000px,130vw)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_24%,#ffb45a59,#0000_40%),radial-gradient(ellipse_at_50%_24%,#1c0f1833_10%,#1c0f18eb_72%)] split:bg-[radial-gradient(ellipse_at_50%_42%,#ffb45a59,#0000_38%),radial-gradient(ellipse_at_50%_42%,#1c0f1826_12%,#1c0f18e6_75%)]" />
    </div>
  );
}

/** Die Figur mit ihrer Waffe, rechts daneben der Gegenspieler mit seinen Sprüchen */
export function Duo({ scenario, custom, hero, weapon }: Scene & { hero: HeroId; weapon: WeaponId }) {
  const [line, setLine] = useState(0);
  // Endlos: Alle Gegenspieler reden durcheinander
  const id = scenario ?? SCENARIO_IDS[line % SCENARIO_IDS.length];
  const says = custom ? custom.taunts[line % custom.taunts.length] : scenario ? SCENARIOS[id].taunts[line % SCENARIOS[id].taunts.length] : SCENARIOS[id].endlessLines[Math.floor(line / SCENARIO_IDS.length) % SCENARIOS[id].endlessLines.length];
  // Kapitel 2 ist noch nicht offen: Im Endlos-Modus redet sein Gegenspieler nur als Umriss mit
  const secret = useAllyStage() === "geheim" && !custom && !scenario && id === "haus";
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setLine((n) => n + 1), LINE_MS);
    return () => clearInterval(t);
  }, []);
  return (
    <div aria-hidden className="relative flex w-full justify-center">
      <div className="relative motion-safe:animate-[oma-wippen_2.6s_ease-in-out_infinite]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={heroIcon("normal", hero)} alt="" draggable={false} className="h-24 w-auto max-w-none drop-shadow-[0_12px_10px_#000b] tight:h-20 lg:h-[27dvh] low:h-[23dvh] short:h-[24dvh]" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={weaponIcon(weapon)} alt="" draggable={false} className="absolute left-[92%] top-[30%] h-[24%] w-auto max-w-none -rotate-12 drop-shadow-[0_6px_5px_#000a]" />
      </div>
      <div className="absolute bottom-0 right-0 flex w-[30%] flex-col items-end gap-1 lg:w-[31%] short:w-[33%]">
        {/* Im Hochformat ist neben der Figur kein Platz für Sprüche */}
        <p className="hidden rounded-2xl bg-[#fff8ea] px-2.5 py-1 text-left text-[0.65rem] font-bold leading-tight text-[#2a1a1f] shadow-[0_3px_0_#0004] split:block lg:max-w-52 lg:px-3.5 lg:py-2 lg:text-sm low:text-xs">{says}</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={spriteIcon(custom ? custom.waves.at(-1)!.boss! : bossesOf(id).at(-1)!)} alt="" draggable={false} className={`mr-2 h-14 w-auto drop-shadow-[0_6px_6px_#000a] motion-safe:animate-[oma-wippen_4s_ease-in-out_infinite] split:mr-0 split:h-[13dvh] ${secret ? HIDDEN : ""}`} />
      </div>
    </div>
  );
}
