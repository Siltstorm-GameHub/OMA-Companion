"use client";
// OMAgeddon-Werkstatt — die Strecke: alle Räume mit ihren Szenen und Wellen in der Reihenfolge, in der sie im Spiel kommen

import { useEffect, useRef, type ReactNode } from "react";
import { MessageSquareText, Pencil, Plus, Settings2, Trophy } from "lucide-react";
import { isBossWave, SCENE_SLOTS, sceneSpot, usedSections, type Campaign, type Problem, type Spot } from "@/lib/omageddon/campaign";
import { ENEMIES, ROOMS } from "@/lib/omageddon/data";
import type { SceneAt } from "@/lib/omageddon/story";
import { spriteIcon } from "../sprites";
import { RoomImage } from "./shell";

export function Route({ c, spot, problems, go }: { c: Campaign; spot: Spot; problems: Problem[]; go: (s: Spot) => void }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const row = box.current, on = row?.querySelector<HTMLElement>("[aria-current]");
    if (!row || !on) return;
    const a = on.getBoundingClientRect(), b = row.getBoundingClientRect();
    row.scrollBy({ left: a.left + a.width / 2 - b.left - b.width / 2, behavior: "smooth" });
  }, [spot]);
  const stop = (id: Spot, name: string, label: string, look: string, inside: ReactNode) => {
    const on = spot === id, missing = problems.some((p) => p.spot === id);
    return (
      <button key={id} type="button" onClick={() => go(id)} aria-current={on ? "true" : undefined} aria-label={`${name}${missing ? ", hier fehlt noch etwas" : ""}`} title={name} className="group flex shrink-0 flex-col items-center gap-1 rounded-xl outline-none">
        <span className={`relative grid size-11.5 place-items-center rounded-xl text-lg font-extrabold transition group-hover:brightness-110 group-focus-visible:ring-3 group-focus-visible:ring-white short:size-9 short:text-base ${look} ${on ? "outline-3 outline-offset-1 outline-primary" : ""}`}>
          {inside}
          {missing && <span aria-hidden className="absolute -right-1.5 -top-1.5 grid size-4.5 place-items-center rounded-full bg-coin text-xs font-extrabold text-[#2a1a00] shadow">!</span>}
        </span>
        <span className={`whitespace-nowrap text-xs font-bold leading-none short:sr-only ${on ? "text-primary-fg" : ""}`}>{label}</span>
      </button>
    );
  };
  const CREAM = "bg-[#eadfce] text-[#2a1a1f]", EMPTY = "border-2 border-dashed border-white/50 bg-black/60";
  const scene = (at: SceneAt) => {
    const s = c.scenes[SCENE_SLOTS.indexOf(at)], written = s.lines.length > 0, where = at === "sieg" ? "Szene nach dem Sieg" : at === 1 ? "Szene zum Start" : `Szene vor Welle ${at}`;
    return stop(sceneSpot(at), `${where}: ${written ? s.title || "noch ohne Titel" : "noch leer"}`, at === "sieg" ? "Sieg" : "Szene", at === "sieg" ? "border-2 border-coin bg-black/60 text-coin" : written ? CREAM : EMPTY,
      at === "sieg" ? <Trophy size={21} aria-hidden /> : written ? <MessageSquareText size={21} className="text-[#0f766e]" aria-hidden /> : <Plus size={21} aria-hidden />);
  };
  return (
    // Innenabstand, damit Rahmen und Punkte nicht abgeschnitten werden
    <nav ref={box} aria-label="Ablauf der Kampagne" className="-mx-3 -my-1 flex shrink-0 gap-2 overflow-x-auto px-3 py-1 [scrollbar-width:none]">
      <div className="flex shrink-0 items-end rounded-2xl bg-black/55 px-2 py-1.5 lg:hidden short:hidden">{stop("daten", "Grunddaten", "Daten", "border border-white/30 bg-black/50", <Settings2 size={20} aria-hidden />)}</div>
      {usedSections(c.length).map(([from, to], s) => {
        const waves = Array.from({ length: to - from + 1 }, (_, k) => from + k), stops = waves.length + waves.filter((n) => SCENE_SLOTS.includes(n)).length, room = ROOMS[c.rooms[s]].name, on = spot === `r${s}`;
        return (
          <section key={from} aria-label={`${room}, Welle ${from} bis ${to}`} className="relative isolate shrink-0 overflow-hidden rounded-2xl border-2 border-[#cfdaf0] px-2 pb-1.5 lg:shrink" style={{ flexGrow: stops }}>
            <RoomImage room={c.rooms[s]} className="-z-10 brightness-75" />
            <button type="button" onClick={() => go(`r${s}`)} aria-current={on ? "true" : undefined} aria-label={`Raum ändern: ${room}`} className={`flex min-h-8 w-full items-center gap-1.5 text-left text-xs font-bold outline-none [text-shadow:0_1px_3px_#000] hover:text-primary-fg focus-visible:underline short:min-h-7 ${on ? "text-primary-fg" : ""}`}>{room} <Pencil size={11} aria-hidden /></button>
            <div className="flex justify-between gap-2 px-0.5 pt-0.5">
              {waves.flatMap((n) => {
                const boss = isBossWave(n) ? c.bosses[n / 5 - 1] : null;
                const wave = stop(`w${n}`, `Welle ${n}${boss ? `, Endgegner ${ENEMIES[boss].name}` : ""}`, boss ? `Welle ${n}` : "Welle", boss ? "bg-[#a3202a] ring-[2.5px] ring-coin" : CREAM,
                  // eslint-disable-next-line @next/next/no-img-element
                  boss ? <img src={spriteIcon(boss)} alt="" className="h-[84%] w-[84%] object-contain" /> : n);
                return SCENE_SLOTS.includes(n) ? [scene(n), wave] : [wave];
              })}
            </div>
          </section>
        );
      })}
      <div className="flex shrink-0 items-end rounded-2xl bg-black/55 px-2 py-1.5">{scene("sieg")}</div>
    </nav>
  );
}
