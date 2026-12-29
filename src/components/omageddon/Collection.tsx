"use client";
// ============================================
// OMAgeddon — Sammlung: beleuchtete Regale mit allem, was es gibt, daneben das nächste Ziel und die Aufgaben
// ============================================
// Fehlendes steht als Schatten an seinem Platz. Angetippt zeigt es seine Aufgabe, Freigeschaltetes kommt gleich mit.

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ChevronUp, Lock, Pin, X } from "lucide-react";
import { ITEM_BY_ID, itemStats, WEAPONS, type WeaponId } from "@/lib/omageddon/data";
import { isDone, loadShelf, nextUnlocks, saveShelf, shownUnlocks, unlockCount, unlockName, type Progress, type Unlock } from "@/lib/omageddon/unlocks";
import { LACE } from "./Shop";
import { BOX, glow, NewBadge, PILL, Rays, StageFrame } from "./StageFrame";
import { Button, KIND_LABEL, statText, UnlockPicture, UnlockProgress, useWide } from "./ui";

const SHELVES = [{ kind: "hero", name: "Figuren", light: "#8449ca" }, { kind: "weapon", name: "Waffen", light: "#1f8f81" }, { kind: "item", name: "Gegenstände", light: "#2b6fd6" }] as const;
const WHAT = { hero: "als Figur nehmen", weapon: "als Startwaffe nehmen", item: "im Kodex nachlesen" };
/** So viele Aufgaben stehen da, bevor man die Liste aufklappt */
const SHORT_LIST = 4;
/** So viele Stücke passen am Handy auf ein Brett */
const NARROW_SHELF = 6;
const GOLD = { light: "#c98514", dark: "#5e3a04", edge: "#ffd75e" }, TEAL = { light: "#1f8f81", dark: "#0c3b38", edge: "#9ff0e2" };

/** Was man bekommt. Figuren bleiben bis dahin ein Geheimnis */
const gain = (u: Unlock): string => (u.kind === "weapon" ? WEAPONS[u.id as WeaponId].text : u.kind === "item" ? [ITEM_BY_ID.get(u.id)!.effect, statText(itemStats(u.id, 1))].filter(Boolean).map((t) => `${t}.`).join(" ") : "");

interface Props {
  userId: string; progress: Progress; tester: boolean;
  /** Gerade ausgewählte Figur und Startwaffe */
  chosen: string[];
  goal: string | null; setGoal: (id: string | null) => void;
  /** Freigeschaltetes angetippt */
  onPick: (u: Unlock) => void;
  codex: { count: string; open: () => void };
  onClose: () => void;
}

export function Collection({ userId, progress, tester, chosen, goal, setGoal, onPick, codex, onClose }: Props) {
  const all = shownUnlocks(tester), done = all.filter((u) => isDone(u, progress)), next = nextUnlocks(progress, all.length, tester, goal), wide = useWide();
  /** Was beim letzten Besuch schon im Regal stand. Beim allerersten Mal gilt nichts als neu */
  const [before] = useState(() => loadShelf(localStorage, userId));
  const isNew = (u: Unlock) => before !== null && isDone(u, progress) && !before.includes(u.id);
  const ids = done.map((u) => u.id).join();
  useEffect(() => { saveShelf(localStorage, userId, ids ? ids.split(",") : []); }, [userId, ids]);
  const [open, setOpen] = useState(false);
  /** Angetippter Schatten */
  const [picked, setPicked] = useState<string | null>(null);
  const shadow = next.find((u) => u.id === picked), first = next[0], rest = next.slice(1);
  const tasks = useRef<HTMLDivElement>(null), page = useRef<HTMLDivElement>(null);
  const show = (id: string) => { setPicked(id === picked ? null : id); if (wide) tasks.current?.scrollTo({ top: 0 }); };
  useEffect(() => { if (picked && !wide) page.current?.querySelector("[data-task]")?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [picked, wide]);
  const pin = (u: Unlock) => setGoal(u.id === goal ? null : u.id);

  const pinButton = (u: Unlock) => {
    const pinned = u.id === goal, label = pinned ? `${unlockName(u)} nicht mehr als Ziel anheften` : `${unlockName(u)} als Ziel anheften`;
    return (
      <button type="button" aria-pressed={pinned} aria-label={label} title={label} onClick={() => pin(u)} className={`grid size-11 shrink-0 place-items-center rounded-full border transition short:size-9 ${pinned ? "border-coin bg-coin text-[#2a1a00]" : "border-white/30 bg-black/45 hover:border-coin hover:text-coin"}`}>
        <Pin size={18} fill={pinned ? "currentColor" : "none"} aria-hidden />
      </button>
    );
  };

  const shelf = ({ kind, name, light }: (typeof SHELVES)[number]) => {
    const list = all.filter((u) => u.kind === kind).sort((a, b) => Number(isDone(b, progress)) - Number(isDone(a, progress)));
    const boards = !wide && list.length > NARROW_SHELF ? [list.slice(0, Math.ceil(list.length / 2)), list.slice(Math.ceil(list.length / 2))] : [list];
    return (
      <section key={kind} className="flex grow flex-col gap-2 split:min-h-0 split:basis-0 short:gap-1.5" aria-label={name}>
        {boards.map((board, i) => (
          <div key={i} className="relative isolate flex grow flex-col justify-end rounded-t-2xl split:min-h-0" style={{ background: `radial-gradient(60% 100% at 50% 100%,${light}99,#0000),#0b060e85` }}>
            {i === 0 && <h3 className="absolute z-1 left-3 top-1.5 text-xs font-bold lg:left-4 lg:top-2.5 lg:text-base short:text-[0.7rem]">{name} <span className="font-normal text-muted">{list.filter((u) => isDone(u, progress)).length} von {list.length}</span></h3>}
            <ul className={`flex px-1 split:min-h-0 split:grow ${i === 0 ? "pt-7 lg:pt-9 short:pt-5" : "pt-2.5"}`}>
              {board.map((u) => {
                const free = isDone(u, progress), fresh = isNew(u), mine = free && chosen.includes(u.id), active = u.id === picked, title = unlockName(u);
                return (
                  <li key={u.id} className="flex min-w-0 flex-1">
                    <button type="button" onClick={() => (free ? onPick(u) : show(u.id))} aria-label={free ? `${title} ${WHAT[kind]}${fresh ? ", neu" : ""}` : `${title}, gesperrt: ${u.task}`} aria-current={mine || undefined} aria-expanded={free ? undefined : active} title={title}
                      className="group flex min-h-0 w-full flex-col justify-end">
                      <span className={`relative isolate mx-auto flex min-h-0 w-full max-w-36 grow items-end justify-center rounded-xl px-0.5 ${active ? "bg-primary/15 outline-3 -outline-offset-2 outline-primary" : ""}`}>
                        {fresh && <Rays className="-z-1 size-32 opacity-80 lg:size-64 short:size-24" />}
                        <UnlockPicture u={u} locked={!free} className={`h-11 w-full object-bottom split:h-full split:max-h-[min(100%,8.5rem)] split:min-h-0 transition ${free ? "drop-shadow-[0_5px_4px_#000a] group-hover:-translate-y-1" : "group-hover:opacity-70"} ${fresh ? "motion-safe:animate-[oma-auftritt_.8s_.25s_ease-out_backwards]" : ""}`} />
                        {!free && <Lock size={13} className="absolute right-[12%] top-0 text-white/75 lg:top-1" aria-hidden />}
                        {mine && <span aria-hidden className="absolute right-[8%] top-0 grid size-5 place-items-center rounded-full bg-primary text-primary-ink shadow"><Check size={13} strokeWidth={4} /></span>}
                        {fresh && <NewBadge className="absolute -top-3 right-[4%] rotate-6" />}
                      </span>
                      <span className={`relative grid h-11 w-full shrink-0 place-items-center px-0.5 pb-3.5 text-center text-[0.68rem] font-bold leading-none tracking-tight text-[#2a1a1f] hyphens-auto lg:text-sm lg:leading-none short:h-9 short:text-[0.65rem] ${free ? "" : "text-[#2a1a1f]/65"}`}><span className="max-w-full">{title}</span></span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <span aria-hidden className="absolute inset-x-0 bottom-0 -z-1 h-11 short:h-9" style={{ ...LACE, background: "radial-gradient(circle at 50% 0,#f3e6cf 0 12px,#0000 12.6px) 0 100%/26px 13px repeat-x, linear-gradient(#f3e6cf 0 0) 0 0/100% calc(100% - 12px) no-repeat" }} />
          </div>
        ))}
      </section>
    );
  };

  return (
    <StageFrame page="sammlung" room="wohnzimmer" counts={{ sammlung: `${done.length}/${all.length}`, kodex: codex.count }} onSwitch={codex.open} onBack={onClose} backLabel="Sammlung schließen">
      <div ref={page} className="min-h-0 grow overflow-y-auto -mx-3 px-3 split:mx-0 split:px-0 split:grid split:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] split:gap-7 split:overflow-visible lg:px-3! short:gap-3">
        <div className="relative isolate flex flex-col gap-2 split:min-h-0 lg:gap-3 short:gap-1.5">{SHELVES.map(shelf)}</div>
        <div ref={tasks} className="flex flex-col gap-2.5 pb-3 pt-3 split:min-h-0 split:overflow-y-auto split:pt-0 low:gap-2 short:gap-1.5">
          {shadow && (
            <section data-task className="shrink-0 rounded-2xl border-4 p-3 lg:p-4 short:border-3 short:p-2" style={glow(TEAL, "25% 25%")} aria-live="polite">
              <div className="flex items-center gap-3">
                <span className="grid size-18 shrink-0 place-items-center rounded-full bg-[#fff8ea] short:size-11"><UnlockPicture u={shadow} className="size-3/4 opacity-45 brightness-0" /></span>
                <div className="min-w-0 grow"><p className="text-xs font-extrabold uppercase tracking-wide text-[#9ff0e2]">{KIND_LABEL[shadow.kind]}, noch gesperrt</p><h3 className="text-xl font-extrabold leading-tight lg:text-2xl short:text-base">{unlockName(shadow)}</h3></div>
                <button type="button" onClick={() => setPicked(null)} aria-label="Aufgabe schließen" className="-mr-1 -mt-1 grid size-11 shrink-0 place-items-center self-start rounded-full hover:bg-black/30 short:size-9"><X size={18} aria-hidden /></button>
              </div>
              {gain(shadow) && <p className="mt-2 text-sm font-semibold leading-snug lg:text-base short:mt-1 short:text-xs">{gain(shadow)}</p>}
              <div className="mt-2 rounded-xl bg-black/45 px-3 py-2 short:mt-1.5 short:py-1"><p className="text-sm font-bold short:text-xs">{shadow.task}</p><UnlockProgress u={shadow} p={progress} /></div>
              <Button onClick={() => pin(shadow)} primary pressed={shadow.id === goal} className="mt-3 w-full rounded-full! shadow-[0_4px_0_#0b6b5f] short:mt-2 short:min-h-9! short:text-sm"><Pin size={18} fill={shadow.id === goal ? "currentColor" : "none"} aria-hidden /> {shadow.id === goal ? "Nicht mehr anheften" : "Als Ziel anheften"}</Button>
            </section>
          )}
          {first ? (
            <section className="flex shrink-0 items-center gap-3 rounded-2xl border-4 p-2.5 shadow-[0_0_28px_#ffd04a44] lg:gap-4 lg:p-4 low:p-3 short:border-3 short:p-2" style={glow(GOLD, "30% 30%")}>
              <span className="grid size-18 shrink-0 place-items-center rounded-full bg-[#fff8ea] lg:size-24 low:size-20 short:size-11"><UnlockPicture u={first} className="size-3/4 opacity-45 brightness-0" /></span>
              <div className="min-w-0 grow">
                <p className="text-xs font-extrabold uppercase tracking-wide text-[#ffd75e]">{first.id === goal ? "Dein Ziel" : "Dein nächstes Ziel"}</p>
                <h3 className="text-xl font-extrabold leading-tight lg:text-2xl short:text-base">{unlockName(first)}</h3>
                <p className="text-sm leading-snug short:text-xs">{first.task}</p>
                <UnlockProgress u={first} p={progress} />
              </div>
              {pinButton(first)}
            </section>
          ) : <p className="rounded-2xl border-4 p-4 text-lg font-extrabold" style={glow(GOLD, "30% 30%")}>Du hast alles freigeschaltet!</p>}
          {rest.length > 0 && (
            <section className="shrink-0">
              <h3 className="mb-1.5 text-sm font-bold lg:text-base">Danach</h3>
              <ul className="grid gap-2 short:gap-1.5">
                {(open ? rest : rest.slice(0, SHORT_LIST)).map((u) => (
                  <li key={u.id} className={`flex items-center gap-3 px-3 py-2 short:gap-2 short:px-2 short:py-1 ${BOX}`}>
                    <UnlockPicture u={u} locked className="size-11 shrink-0 short:size-8" />
                    <div className="min-w-0 grow">
                      <p className="flex flex-wrap justify-between gap-x-2 text-sm font-bold lg:text-base low:text-[0.95rem] short:text-xs">{unlockName(u)}<span className="whitespace-nowrap text-[0.8rem] tabular-nums text-coin lg:text-sm">{unlockCount(u, progress)}</span></p>
                      <div className="my-1 h-2 overflow-hidden rounded-full bg-white/20" aria-hidden><div className="h-full rounded-full bg-coin" style={{ width: `${(Math.min(u.goal, u.value(progress)) / u.goal) * 100}%` }} /></div>
                      <p className="text-xs text-muted lg:text-sm">{u.task}</p>
                    </div>
                    {pinButton(u)}
                  </li>
                ))}
              </ul>
              {rest.length > SHORT_LIST && <Button onClick={() => setOpen(!open)} className={`mx-auto mt-2.5 flex! text-sm ${PILL}`}>{open ? <>Weniger zeigen <ChevronUp size={17} aria-hidden /></> : <>Alle {next.length} Aufgaben <ChevronDown size={17} aria-hidden /></>}</Button>}
            </section>
          )}
          <p className="shrink-0 text-xs leading-snug text-muted lg:text-sm low:text-xs">Tipp eine Figur oder Waffe an, um damit zu spielen. Ein Schatten zeigt dir seine Aufgabe. Alles hier bringt Abwechslung, aber keine besseren Werte.</p>
        </div>
      </div>
    </StageFrame>
  );
}
