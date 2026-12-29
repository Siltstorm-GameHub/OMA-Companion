"use client";
// ============================================
// OMAgeddon — Kodex: Gegner, Figuren, Ausrüstung und Spielwissen, erklärt von jemandem, den noch niemand kennt
// ============================================
// Breite Bildschirme: links die Übersicht, rechts der gewählte Eintrag auf der Bühne. Schmale: erst die Übersicht, dann der Eintrag allein.
// Inhalte und was davon bekannt ist: lib/omageddon/codex.ts. Wer erklärt: lib/omageddon/ally-stage.ts.

import { useEffect, useRef, useState, type ReactNode, type TouchEvent } from "react";
import {
  Armchair, Backpack, Blocks, CalendarDays, ChevronLeft, ChevronRight, Coins, Combine, Crosshair, Crown, Footprints, Gem, Gauge, Heart, HelpCircle, Infinity as InfinityIcon, Layers, LayoutGrid, Lightbulb, Lock, MapPin, PiggyBank, Skull, Swords, Undo2, Users, type LucideIcon,
} from "lucide-react";
import { NO_NAME } from "@/lib/omageddon/ally-stage";
import { codex, CODEX_INTRO, CODEX_PARTS, isUnread, loadRead, profile, PROFILE_MAX, saveRead, type CodexEntry, type CodexPart } from "@/lib/omageddon/codex";
import { HEROES, itemStats, RARITIES, SCENARIO_IDS, SCENARIOS, setOf, SETS, STAT_INFO, WEAPONS, type EnemyKind, type HeroId, type Rarity, type RoomId, type StatKey, type WeaponId } from "@/lib/omageddon/data";
import { UNLOCKS, type Progress } from "@/lib/omageddon/unlocks";
import { ALLY_WAVES } from "./ally";
import { itemIcon } from "./items";
import { ITEM_LOOK } from "./Shop";
import { heroIcon, spriteIcon, weaponIcon } from "./sprites";
import { BOX, FACT, glow, NewBadge, PILL, Rays, SPEECH, StageFrame, TITLE, type CardLook } from "./StageFrame";
import { Button, GROUP_CARD, HIDDEN, signed, StatIcon, statText, UnlockProgress, useAllyStage, useHeroTexts, useWide } from "./ui";

const TOPIC_ICON: Record<string, LucideIcon> = {
  laufen: Crosshair, muenzen: Coins, wochenlauf: CalendarDays, kurven: Undo2, tisch: Armchair, verschmelzen: Combine, liegen: PiggyBank, seltenheit: Gem,
  sets: Layers, raeume: Blocks, gast: Users, endgegner: Skull, stufen: Gauge, anfuehrer: Crown, endlos: InfinityIcon,
};

/** Bild eines Eintrags; Unbekanntes und Gesperrtes nur als Umriss */
export function CodexPicture({ e, className }: { e: Pick<CodexEntry, "part" | "id" | "known" | "gear">; className: string }) {
  if (e.part === "wissen") {
    const Icon = e.known ? TOPIC_ICON[e.id] ?? HelpCircle : HelpCircle;
    return <span className={`grid place-items-center ${className}`}><Icon className={`size-3/5 ${e.known ? "" : "text-white/45"}`} aria-hidden /></span>;
  }
  if (e.gear === "set") {
    return (
      <span className={`flex items-center justify-center -space-x-[12%] ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {SETS.find((s) => s.id === e.id)!.items.map((id) => <img key={id} src={itemIcon(id)} alt="" draggable={false} className="w-[42%] object-contain" />)}
      </span>
    );
  }
  const src = e.gear === "waffe" ? weaponIcon(e.id as WeaponId) : e.gear ? itemIcon(e.id) : e.part === "gegner" ? spriteIcon(e.id as EnemyKind) : heroIcon("normal", e.id as HeroId);
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" draggable={false} className={`object-contain ${e.known ? "" : HIDDEN} ${className}`} />;
}

/** Wer hier erklärt: bis Kapitel 2 nur ein Umriss, dann der alte ALLY, nach dem Community-Ziel der echte */
function Explainer({ children, name, className = "" }: { children: ReactNode; /** Name davor */ name?: boolean; className?: string }) {
  const stage = useAllyStage(), secret = stage === "geheim";
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className="relative shrink-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={stage === "echt" ? ALLY_WAVES : spriteIcon("helfi")} alt="" draggable={false} className={`h-12 w-auto motion-safe:animate-[oma-wippen_4s_ease-in-out_infinite] short:h-9 ${secret ? HIDDEN : ""}`} />
        {secret && <span aria-hidden className="absolute inset-0 grid place-items-center text-xl font-extrabold text-canvas">?</span>}
      </div>
      <p className={SPEECH}>{name ? <b className="mr-1 text-[#0f766e]">{secret ? NO_NAME : "ALLY"}:</b> : <span className="sr-only">{secret ? NO_NAME : "ALLY"}: </span>}{children}</p>
    </div>
  );
}

const CARDS = "grid w-full gap-2 lg:gap-3 short:gap-1.5";
const GLOW_CARD = "flex min-w-0 flex-col items-center rounded-2xl border-3 px-1 py-2 text-center text-white lg:border-4 lg:py-3 low:py-2 short:py-1.5";
const TAG = "max-w-full text-[0.62rem] font-extrabold uppercase leading-4 sm:text-xs sm:tracking-wider short:text-[0.6rem] short:tracking-normal";

const PROFILE_LOOK: Record<string, { Icon: LucideIcon; look: CardLook }> = { Leben: { Icon: Heart, look: GROUP_CARD.protect }, Tempo: { Icon: Footprints, look: GROUP_CARD.use }, Schaden: { Icon: Swords, look: GROUP_CARD.attack } };
/** Leben, Tempo und Schaden im Vergleich zu den anderen */
function Profile({ kind }: { kind: EnemyKind }) {
  return (
    <dl className={`${CARDS} grid-cols-3`}>
      {profile(kind).map(({ label, value }) => {
        const { Icon, look } = PROFILE_LOOK[label];
        return (
          <div key={label} className={`${GLOW_CARD} gap-1`} style={glow(look)}>
            <dt className="flex flex-col items-center gap-0.5 font-bold leading-tight lg:text-lg short:flex-row short:gap-1.5 short:text-sm"><Icon className="size-7 drop-shadow-[0_3px_0_#0006] lg:size-9 low:size-7 short:size-5" fill="#ffffff33" aria-hidden />{label}</dt>
            <dd className="flex gap-1 rounded-full bg-black/45 px-2 py-1.5"><span className="sr-only">{value} von {PROFILE_MAX}</span>{Array.from({ length: PROFILE_MAX }, (_, i) => <span key={i} aria-hidden className={`size-2.5 rounded-full short:size-2 ${i < value ? "bg-coin" : "bg-white/25"}`} />)}</dd>
          </div>
        );
      })}
    </dl>
  );
}

/** Zahl groß, darunter wofür sie steht */
const Value = ({ value, label, small }: { value: string; label: string; small?: boolean }) => (
  <span className="mt-1 text-xs font-semibold leading-tight lg:text-sm"><b className={`block font-extrabold leading-tight tabular-nums [text-shadow:0_2px_0_#0006] ${small ? "text-base lg:text-xl low:text-lg" : "text-2xl lg:text-3xl low:text-2xl short:text-lg"} ${value.startsWith("+") ? "text-[#8ff5cf]" : value.startsWith("-") ? "text-[#ffb3bd]" : ""}`}>{value}</b>{label}</span>
);

const TIERS = [0, 1, 2] as const, RARITY_IDS = Object.keys(RARITIES).map(Number) as Rarity[];
const TIER_LOOK: CardLook[] = [ITEM_LOOK[1], { light: "#1f8f81", dark: "#0c3b38", edge: "#9ff0e2" }, ITEM_LOOK[3]];
const ROUND = "grid shrink-0 place-items-center rounded-full bg-[#fff8ea]";
function GearFacts({ e, all, onPick }: { e: CodexEntry; all: CodexEntry[]; onPick: (key: string) => void }) {
  if (e.gear === "waffe") {
    const w = WEAPONS[e.id as WeaponId];
    const more: [string, readonly number[] | undefined][] = [["Treffer hintereinander", w.pierce], ["Größe der Explosion", w.radius], ["kleine Knäuel", w.split]];
    return (
      <ul className={`${CARDS} grid-cols-3`}>
        {TIERS.map((t) => (
          <li key={t} className={GLOW_CARD} style={glow(TIER_LOOK[t])}>
            <b className={TAG} style={{ color: TIER_LOOK[t].edge }}>Stufe {t + 1}</b>
            <Value value={`${w.damage[t]}`} label="Schaden" />
            <Value small value={`${(w.cooldown[t] / 60).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}\u00a0s`} label="je Angriff" />
            {more.map(([label, v]) => v && <Value key={label} small value={`${v[t]}`} label={label} />)}
          </li>
        ))}
      </ul>
    );
  }
  if (e.gear === "gegenstand") {
    const set = setOf(e.id), to = set && all.find((x) => x.gear === "set" && x.id === set.id);
    return (
      <>
        <ul className={`${CARDS} grid-cols-3`}>
          {RARITY_IDS.map((r) => (
            <li key={r} className={GLOW_CARD} style={glow(ITEM_LOOK[r])}>
              <b className={TAG} style={{ color: ITEM_LOOK[r].edge }}>{RARITIES[r].name}</b>
              {(Object.entries(itemStats(e.id, r)) as [StatKey, number][]).map(([k, v]) => <Value key={k} value={signed(v, STAT_INFO[k].unit)} label={STAT_INFO[k].label} />)}
            </li>
          ))}
        </ul>
        {set && to && (
          <button type="button" onClick={() => onPick(to.key)} className={`flex w-full items-center gap-3 border border-transparent p-2.5 text-left text-sm hover:border-primary lg:px-4 short:p-2 short:text-xs ${BOX}`}>
            <span aria-hidden className="flex shrink-0 -space-x-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {set.items.map((id) => <span key={id} className={`${ROUND} size-10 lg:size-12 low:size-10 short:size-8 ${id === e.id ? "z-1 ring-3 ring-primary" : "ring-2 ring-black/40"}`}><img src={itemIcon(id)} alt="" draggable={false} className="size-3/4 object-contain" /></span>)}
            </span>
            <span className="min-w-0 grow leading-snug"><b className="block text-coin">Set „{set.name}“</b>Alle drei: {set.effect}</span>
            <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden />
          </button>
        )}
      </>
    );
  }
  const set = SETS.find((s) => s.id === e.id)!;
  return (
    <>
      <ul className={`${CARDS} grid-cols-2`}>
        {([["Zwei Teile", statText(set.bonus), 2], ["Alle drei", set.effect, 3]] as const).map(([name, text, r]) => <li key={name} className={`${GLOW_CARD} px-3! lg:px-5!`} style={glow(ITEM_LOOK[r])}><b className={TAG} style={{ color: ITEM_LOOK[r].edge }}>{name}</b><span className="mt-1 text-sm font-semibold leading-snug lg:text-base short:text-xs">{text}</span></li>)}
      </ul>
      <ul className={`${CARDS} grid-cols-3`}>
        {set.items.map((id) => {
          const to = all.find((x) => x.gear === "gegenstand" && x.id === id)!;
          return <li key={id}><button type="button" onClick={() => onPick(to.key)} className={`relative flex size-full flex-col items-center gap-1 p-2 text-center text-xs font-bold leading-tight lg:text-sm ${to.known ? CREAM : DARK}`}><CodexPicture e={to} className="size-13 short:size-9" />{to.name}{!to.known && <Locked />}</button></li>;
        })}
      </ul>
    </>
  );
}

const CREAM = "rounded-xl bg-[#e3dacb] text-[#2a1a1f] hover:bg-[#fff8ea]", DARK = "rounded-xl bg-black/50 text-white/70 hover:bg-black/70";
const Locked = () => <Lock size={12} className="absolute right-1.5 top-1.5 text-white/75" aria-label="Noch gesperrt" />;
const kindOf = (e: CodexEntry): { Icon: LucideIcon; text: string } => e.part === "gegner" ? { Icon: Skull, text: e.boss ? "Endgegner" : "Gegner" } : e.part === "figuren" ? { Icon: Users, text: "Figur" }
  : e.gear === "waffe" ? { Icon: Swords, text: "Waffe" } : e.gear === "gegenstand" ? { Icon: Backpack, text: "Gegenstand" } : e.gear === "set" ? { Icon: Layers, text: "Set aus drei Gegenständen" } : { Icon: Lightbulb, text: "Spielwissen" };

/** Der gewählte Eintrag: groß im Licht, darunter Werte und Tipps */
function Detail({ e, all, fresh, progress, onPick }: { e: CodexEntry; all: CodexEntry[]; fresh: boolean; progress: Progress; onPick: (key: string) => void }) {
  const lock = e.known && !e.task ? undefined : UNLOCKS.find((u) => u.id === e.id && (e.part === "figuren" || !!e.gear));
  const stats = e.known && e.part === "figuren" ? (Object.entries(HEROES[e.id as HeroId].stats) as [StatKey, number][]) : [];
  const kind = kindOf(e), wanted = e.known && e.boss, foe = e.known && e.part === "gegner";
  const icon = "shrink-0 text-coin";
  return (
    <article className="relative isolate flex w-full max-w-3xl flex-col items-center gap-2.5 text-center lg:gap-3.5 low:gap-2.5 short:gap-2" aria-live="polite">
      <div className="relative -z-1 grid place-items-center">
        <Rays color={wanted ? "#ff6a4a" : "#ffd04a"} className="size-[44rem] opacity-25 short:size-[26rem]" />
        {wanted ? (
          <div className="relative -rotate-2 rounded-2xl border-4 border-coin bg-[radial-gradient(circle_at_50%_40%,#c22a3a,#4a0a16_80%)] px-10 pb-1 pt-2 shadow-[0_7px_0_#0006] short:px-6 short:pt-1">
            <p className="pl-[0.26em] text-xl font-extrabold leading-tight tracking-[0.26em] text-coin lg:text-2xl short:text-sm">GESUCHT</p>
            <CodexPicture e={e} className="mx-auto size-34 rotate-2 drop-shadow-[0_10px_8px_#000b] lg:size-48 low:size-36 short:size-16" />
          </div>
        ) : <CodexPicture e={e} className={`relative size-32 text-coin lg:size-52 low:size-36 short:size-18 ${e.known ? "drop-shadow-[0_12px_9px_#000b]" : ""}`} />}
      </div>
      <h3 className={`relative max-w-full text-[2rem] leading-[1.05] text-balance hyphens-auto [overflow-wrap:anywhere] lg:text-5xl low:text-[2.5rem] short:text-2xl ${TITLE}`}>{e.name}</h3>
      <ul className="relative flex flex-wrap justify-center gap-1.5">
        {fresh && <li className="self-center"><NewBadge /></li>}
        {!foe && <li className={FACT}>{e.known ? <kind.Icon size={15} className={icon} aria-hidden /> : <Lock size={14} className={icon} aria-hidden />}{e.known ? kind.text : e.gear ? "Noch gesperrt" : "Noch unbekannt"}</li>}
        {foe && <li className={FACT}><Skull size={15} className={icon} aria-hidden /><span>{e.beaten ? <><b className="tabular-nums">{e.beaten.toLocaleString("de-DE")}</b> besiegt</> : "Schon getroffen"}</span></li>}
        {e.known && e.gear === "waffe" && <li className={FACT}><Crosshair size={15} className={icon} aria-hidden /><span>Reichweite <b>{WEAPONS[e.id as WeaponId].range}</b></span></li>}
        {e.found && <li className={FACT}><MapPin size={15} className={icon} aria-hidden /><span><span className="sr-only">Kommt vor: </span>{e.found.replace(/^./, (c) => c.toUpperCase())}</span></li>}
        {stats.map(([k, v]) => <li key={k} className={FACT}><StatIcon stat={k} size={15} /><span><b className={v > 0 ? "text-[#8ff5cf]" : "text-[#ffb3bd]"}>{signed(v, STAT_INFO[k].unit)}</b> {STAT_INFO[k].label}</span></li>)}
      </ul>
      {e.text && e.gear !== "set" && <p className="relative max-w-xl text-balance text-[0.95rem] font-semibold leading-snug [text-shadow:0_1px_4px_#000] lg:text-lg low:text-base short:text-sm">{e.text}</p>}
      {e.task && <p className="relative text-sm font-semibold"><b>Noch nicht spielbar:</b> {e.task}</p>}
      {lock && <div className={`relative w-full max-w-md px-4 pb-3 pt-1.5 ${BOX}`}><UnlockProgress u={lock} p={progress} /></div>}
      {foe && <Profile kind={e.id as EnemyKind} />}
      {e.known && e.gear && <GearFacts e={e} all={all} onPick={onPick} />}
      {e.tip && <p className={`flex w-full gap-2.5 px-3 py-2 text-left text-sm lg:px-4 lg:py-3 lg:text-base low:py-2 low:text-[0.95rem] short:py-1.5 short:text-xs ${BOX}`}><Lightbulb size={20} className={icon} aria-hidden /><span><b className="text-coin">Tipp:</b> {e.tip}</span></p>}
      {e.note && <Explainer className="self-start text-left">„{e.note}“</Explainer>}
    </article>
  );
}

function groups(list: CodexEntry[], part: CodexPart, isNew: (e: CodexEntry) => boolean): { name: string; list: CodexEntry[] }[] {
  // Neues steht vorn, Gesperrtes und Unbekanntes hinten
  const rank = (e: CodexEntry) => (isNew(e) ? 0 : e.known ? 1 : 2), sorted = list.slice().sort((a, b) => rank(a) - rank(b));
  const gear = (kind: string) => sorted.filter((e) => e.gear === kind);
  return [
    ...(part === "ausruestung" ? [{ name: "Waffen", list: gear("waffe") }, { name: "Gegenstände", list: gear("gegenstand") }, { name: "Sets", list: gear("set") }]
      : [{ name: CODEX_PARTS.find((p) => p.id === part)!.name, list: sorted.filter((e) => !e.boss) }, { name: "Endgegner", list: sorted.filter((e) => e.boss) }]),
  ].filter((g) => g.list.length > 0);
}

/** Bühnenbild: bekannte Gegner stehen dort, wo sie zuerst auftauchen, alles andere in Omas Wohnzimmer */
const roomOf = (e: CodexEntry | undefined): RoomId => (e?.part === "gegner" && e.known && SCENARIO_IDS.flatMap((id) => SCENARIOS[id].waves).find((w) => w.boss === e.id || w.mix[e.id as EnemyKind])?.room) || "wohnzimmer";
const PART_ICON: Record<CodexPart, LucideIcon> = { gegner: Skull, figuren: Users, ausruestung: Swords, wissen: Lightbulb };
const SWIPE = 60;

interface Props {
  userId: string; progress: Progress;
  /** Einträge aus dem Lauf gerade eben, sie sind auf jeden Fall neu */
  fromRun?: string[];
  /** Gleich diesen Eintrag zeigen */
  start?: string;
  /** Wechsel zur Sammlung, nur vom Startbildschirm aus */
  collection?: { count: string; open: () => void };
  onClose: () => void;
}
export function Codex({ userId, progress, fromRun = [], start, collection, onClose }: Props) {
  const stage = useAllyStage(), all = codex(progress, stage, useHeroTexts()), known = all.filter((e) => e.known), wide = useWide();
  const [read] = useState(() => loadRead(localStorage, userId));
  const isNew = (e: CodexEntry) => e.known && (fromRun.includes(e.key) || isUnread(e, read));
  const [part, setPart] = useState<CodexPart>(() => (all.find((e) => e.key === start) ?? all.find(isNew))?.part ?? "gegner");
  /** Auf breiten Bildschirmen steht ohne Wahl der erste Eintrag da, auf schmalen die Übersicht */
  const [picked, setPicked] = useState<string | null>(start ?? null);
  const list = useRef<HTMLDivElement>(null), detail = useRef<HTMLDivElement>(null), back = useRef<HTMLDivElement>(null), touch = useRef<{ x: number; y: number } | null>(null);
  const leave = (go: () => void) => { saveRead(localStorage, userId, [...new Set([...(read ?? []), ...known.map((e) => e.key)])]); go(); };
  const shown = groups(all.filter((e) => e.part === part), part, isNew), flat = shown.flatMap((g) => g.list);
  const at = Math.max(0, flat.findIndex((e) => e.key === picked)), current = flat[at], alone = !wide && picked !== null;
  const tile = (key: string) => list.current?.querySelector<HTMLElement>(`[data-key="${key}"]`);
  useEffect(() => {
    detail.current?.scrollTo(0, 0);
    if (alone && !detail.current?.parentElement?.contains(document.activeElement)) back.current?.querySelector("button")?.focus();
  }, [picked, alone]);
  useEffect(() => { if (start) list.current?.querySelector(`[data-key="${start}"]`)?.scrollIntoView({ block: "center" }); }, [start]);
  /** Zurück zur Übersicht, dorthin, wo man war */
  const toList = () => {
    const key = picked;
    setPicked(null);
    requestAnimationFrame(() => { const el = key ? tile(key) : null; el?.scrollIntoView({ block: "center" }); el?.focus({ preventScroll: true }); });
  };
  /** Verweis zwischen Gegenstand und Set: Die Übersicht läuft mit */
  const follow = (key: string) => { setPicked(key); if (wide) requestAnimationFrame(() => tile(key)?.scrollIntoView({ block: "nearest" })); };
  const turn = (by: number) => { const to = flat[at + by]; if (to) setPicked(to.key); };
  /** Schmale Bildschirme: zur Seite wischen blättert */
  const swiped = (ev: TouchEvent) => {
    const from = touch.current, to = ev.changedTouches[0];
    touch.current = null;
    if (!alone || !from) return;
    const dx = to.clientX - from.x;
    if (Math.abs(dx) > SWIPE && Math.abs(dx) > 2 * Math.abs(to.clientY - from.y)) turn(dx < 0 ? 1 : -1);
  };
  // Direkt aus der Sammlung geöffnet: Zurück führt gleich wieder dorthin
  const inside = alone && picked !== start;
  return (
    <StageFrame page="kodex" room={roomOf(wide || alone ? current : undefined)} bare={alone} counts={{ kodex: `${known.length}/${all.length}`, sammlung: collection?.count }} onSwitch={collection && (() => leave(collection.open))}
      onBack={inside ? toList : () => leave(onClose)} backLabel={inside ? "Zurück zur Übersicht" : "Kodex schließen"}>
      <div className="flex min-h-0 grow flex-col split:grid split:grid-cols-[minmax(0,0.82fr)_minmax(0,1fr)] split:gap-6 lg:px-3 xl:gap-8 short:gap-3">
        <div className={`flex min-h-0 min-w-0 grow flex-col gap-2.5 short:gap-2 ${alone ? "hidden" : ""}`}>
          <div role="group" aria-label="Teil des Kodex" className="grid shrink-0 grid-cols-4 gap-1 rounded-2xl bg-black/55 p-1 split:rounded-full">
            {CODEX_PARTS.map((p) => {
              const mine = all.filter((e) => e.part === p.id), active = p.id === part, Icon = PART_ICON[p.id];
              return (
                <button key={p.id} type="button" aria-pressed={active} data-pad-default={active ? "" : undefined} onClick={() => { setPart(p.id); setPicked(null); list.current?.scrollTo(0, 0); }}
                  className={`relative flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-bold leading-tight transition sm:text-sm split:min-h-11 split:flex-row split:gap-1.5 split:rounded-full short:min-h-9 short:text-xs ${active ? "bg-primary text-primary-ink" : "text-muted hover:bg-white/10 hover:text-fg"}`}>
                  <Icon size={17} className="shrink-0 short:hidden" aria-hidden />{p.name}
                  {mine.some(isNew) && <span className="absolute -top-1 right-1 size-3.5 rounded-full border-2 border-[#1c0f18] bg-coin"><span className="sr-only">Neue Einträge</span></span>}
                </button>
              );
            })}
          </div>
          <div ref={list} className="min-h-0 grow overflow-y-auto -mx-3 px-3 pb-3 split:mx-0 split:rounded-2xl split:bg-black/45 split:p-4 short:p-2.5!">
            <Explainer name>{CODEX_INTRO[stage][part]}</Explainer>
            {shown.map((g) => (
              <section key={g.name} className="mt-3 short:mt-2">
                <h3 className="mb-2 text-sm font-bold lg:text-base short:mb-1">{g.name} <span className="font-normal text-muted">{g.list.filter((e) => e.known).length} von {g.list.length}</span></h3>
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(4.9rem,1fr))] gap-2.5 lg:grid-cols-[repeat(auto-fill,minmax(5.2rem,1fr))] lg:gap-3 short:gap-2">
                  {g.list.map((e) => {
                    const active = wide && e === current;
                    return (
                      <li key={e.key}>
                        <button type="button" data-key={e.key} aria-pressed={wide ? active : undefined} onClick={() => setPicked(e.key)}
                          className={`relative flex size-full flex-col items-center gap-1 px-1 py-1.5 text-[0.7rem] font-bold leading-tight tracking-tight transition lg:text-xs ${e.known ? CREAM : DARK} ${active ? `ring-3 ring-primary shadow-[0_0_20px_#2dd4bf88] ${e.known ? "bg-[#fff8ea]" : ""}` : e.known && e.boss ? "ring-3 ring-coin" : ""}`}>
                          <CodexPicture e={e} className={`size-13 shrink-0 short:size-10 ${e.part === "wissen" ? "text-[#0f766e]" : ""}`} />
                          <span className="grid max-w-full grow place-items-center hyphens-auto [overflow-wrap:anywhere]">{e.name}</span>
                          {!e.known && <Locked />}
                          {isNew(e) && <NewBadge className="absolute -right-1.5 -top-2 rotate-6" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </div>
        {(wide || alone) && (
          <div className="flex min-h-0 min-w-0 grow flex-col gap-2">
            {/* Reicht bis unter die Kopfzeile und blendet dort aus, damit die Strahlen keine Kante bekommen */}
            <div ref={detail} onTouchStart={(ev) => { touch.current = { x: ev.touches[0].clientX, y: ev.touches[0].clientY }; }} onTouchEnd={swiped}
              className="-mt-20 flex min-h-0 grow flex-col overflow-y-auto overflow-x-hidden pt-20 [mask-image:linear-gradient(#0000_1rem,#000_5.5rem)] -mx-3 px-3 split:mx-0 split:px-0 short:-mt-14 short:pt-15 short:[mask-image:linear-gradient(#0000_1rem,#000_4rem)]">
              <div className="m-auto flex w-full justify-center px-1 pb-3 pt-2"><Detail key={current.key} e={current} all={all} fresh={isNew(current)} progress={progress} onPick={follow} /></div>
            </div>
            {alone && (
              <div ref={back} className="relative flex shrink-0 gap-2">
                <Button onClick={() => turn(-1)} disabled={at === 0} label="Voriger Eintrag" className={`${PILL} min-h-12! w-16`}><ChevronLeft size={22} /></Button>
                <Button onClick={toList} className={`${PILL} min-h-12! grow`}><LayoutGrid size={18} /> Übersicht</Button>
                <Button onClick={() => turn(1)} disabled={at === flat.length - 1} label="Nächster Eintrag" className={`${PILL} min-h-12! w-16`}><ChevronRight size={22} /></Button>
              </div>
            )}
          </div>
        )}
      </div>
    </StageFrame>
  );
}
