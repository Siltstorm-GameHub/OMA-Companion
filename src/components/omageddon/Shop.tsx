"use client";
// ============================================
// OMAgeddon — Laden am Küchentisch
// ============================================
// Oben die Küche mit dem Kaffeekränzchen, das den Lauf kommentiert, darunter der gedeckte Tisch mit vier Angeboten, dazu
// die eigene Tasche. Drei Fassungen: Handy hoch (2 × 2 Angebote), Handy quer (flach, eine Reihe) und ab 1024 px mit Tasche rechts.
// Küche und Tischdecke sind gedämpft, damit die farbigen Karten leuchten wie beim Levelaufstieg.
// Alles soll ohne Scrollen ins Bild passen: Neben dem Tisch liegt die Tasche, sobald die Breite reicht, und auf niedrigen
// Handys rücken die Karten zusammen (tight). Die Leiste unten (Münzen, neu auftischen, verschmelzen, weiter) steht immer fest.

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronDown, Coins, Gift, Info, Lock, LockOpen, Play, RefreshCw, Sparkles, Undo2 } from "lucide-react";
import { ENEMIES, ITEM_BY_ID, itemStats, MAX_TIER, MAX_WEAPONS, RARITIES, ROOMS, setOf, SETS, STAT_INFO, WEAPONS, type Rarity, type SetDef, type StatKey } from "@/lib/omageddon/data";
import { Cmd, type Offer, type OmageddonEngine } from "@/lib/omageddon/engine";
import { SPEAKER_NAMES } from "@/lib/omageddon/story";
import { guests, tableTalk, type Talk } from "@/lib/omageddon/table-talk";
import { veil } from "@/lib/omageddon/ally-stage";
import { guestName, GUESTS, guestTalk, visitResult } from "@/lib/omageddon/guests";
import { guestIcon } from "./guests";
import { itemIcon } from "./items";
import { kitchen, TABLE } from "./kitchen";
import { heroIcon, spriteIcon, weaponIcon } from "./sprites";
import { Button, PAD, useAllyStage, signed, StatIcon, StatLines, waveTitle, WeaponPicture } from "./ui";

/** So lange nach dem Kauf legt ein zweiter Tipp nichts zurück (Doppeltipp) */
const DOUBLE_TAP_MS = 600;
type Send = (cmd: number) => void;

const Pic = ({ src, className, alt = "" }: { src: string; className: string; alt?: string }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img src={src} alt={alt} draggable={false} className={className} />
);

// ── Küche ──

function Kitchen({ g, talk, extras, menu }: { g: OmageddonEngine; talk: Talk; extras: string[]; menu: ReactNode }) {
  // Die Uhr rückt mit jeder Welle näher an drei, dann kommt das Kaffeekränzchen
  const minutes = Math.min(60, Math.round((g.wave / g.scenario.waves.length) * 60));
  const guest = g.visit?.id, stage = useAllyStage();
  // Der Sonntagsgast zeigt sich erst nach seinem Neustart so, wie er jetzt ist
  const early = guest === "helfi" && stage !== "echt";
  // Der Kater liegt auf einem Angebot, alle anderen sitzen groß vorn am Tisch
  const seated = !!guest && guest !== "kater";
  const [wide, calm] = useMemo(() => [true, false].map((x) => kitchen(x, minutes, guest, stage === "echt")), [minutes, guest, stage]);
  return (
    <div className="relative isolate shrink-0 overflow-hidden bg-[#2a4441] lg:min-h-34 lg:shrink lg:basis-[21cqw] low:min-h-27">
      <picture>
        <source media="(min-width: 1024px) and (min-height: 501px)" srcSet={wide} />
        <Pic src={calm} className="absolute inset-0 -z-10 size-full object-cover object-top" />
      </picture>
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_30%_70%,#ffb45a4d,#0000_60%),linear-gradient(#120a1880,#120a18a6)]" />
      <div className="grid h-full grid-cols-[auto_1fr] items-end gap-x-2.5 px-3 pt-2 lg:flex lg:gap-[1.8cqw] lg:px-[2cqw] lg:pt-0 short:flex short:items-center short:pt-1">
        <div className={`flex shrink-0 self-end ${seated ? "hidden lg:flex short:hidden" : ""}`}>
          {guests(g, talk.hero).map((h) => {
            const speaks = !guest && h === talk.hero;
            return <Pic key={h} src={heroIcon(speaks && talk.happy ? "level" : "normal", h)} className={`w-auto drop-shadow-[0_6px_8px_#0b0d1699] lg:-mb-1 lg:block ${seated ? "lg:-mr-[1.6cqw] lg:h-[min(8.2cqw,8rem)]" : "h-15 lg:h-[min(9.6cqw,10rem)] short:h-12"} ${h === talk.hero ? "lg:-translate-y-2" : "hidden short:hidden"}`} />;
          })}
        </div>
        <div className={`min-w-0 self-center pr-13 lg:shrink-0 lg:pr-0 short:shrink-0 ${seated ? "max-lg:col-span-2" : ""}`}>
          <h2 className="text-[1.9rem] font-extrabold leading-none text-[#ffe3b8] [-webkit-text-stroke:6px_#4a2412] [paint-order:stroke_fill] [text-shadow:0_4px_0_#4a2412,0_8px_14px_#000] lg:text-[clamp(2rem,4.4cqw,4rem)] short:text-xl">Küchentisch</h2>
          <p className="mt-1.5 text-sm font-bold leading-tight [text-shadow:0_1px_3px_#000] lg:mt-2.5 lg:text-[max(1.35cqw,0.875rem)] short:mt-1 short:text-xs">{waveTitle(g)}</p>
          {extras.length > 0 && <p className="max-w-[24rem] text-xs font-bold leading-tight text-[#ffd98a] [text-shadow:0_1px_3px_#000] tight:hidden lg:mt-0.5 lg:max-w-[27cqw] lg:text-[max(1.15cqw,0.8rem)] short:hidden">{extras.join(", ")}</p>}
        </div>
        <p aria-live="polite" className={`z-1 my-2 min-w-0 rounded-2xl bg-[#fff8ea] px-3 py-1.5 text-[0.8rem] font-semibold leading-snug text-[#2a1a1f] shadow-[0_3px_0_#0004] max-lg:col-span-2 tight:my-1.5 tight:py-1 tight:text-xs lg:my-0 lg:max-w-[25cqw] lg:self-center lg:px-4 lg:py-2.5 lg:text-[max(1.2cqw,0.8rem)] short:my-1 short:mr-13 short:line-clamp-3 short:grow short:py-1 short:text-xs ${seated ? "max-lg:mr-26" : ""}`}>
          <b className="mr-1.5 text-[#a02c44] lg:mr-0 lg:block">{guest ? guestName(guest, stage) : HERO_NAME(talk)}</b>{guest ? guestTalk(g, stage) : veil(talk.text, stage)}
        </p>
        {guest && <Pic src={early ? spriteIcon("helfi") : guestIcon(guest)} className={`w-auto drop-shadow-[0_8px_12px_#0b0d16bb] ${early && stage === "geheim" ? "opacity-75 brightness-0" : ""} ${seated ? "max-lg:absolute max-lg:-bottom-1 max-lg:right-2 max-lg:h-24 lg:-mb-1 lg:ml-auto lg:mr-[3cqw] lg:h-[min(16cqw,86%)] lg:self-end short:static short:order-first short:h-12 short:self-end" : "hidden short:order-first short:block short:h-12 short:self-end"}`} />}
      </div>
      <div className="absolute right-3 top-2 lg:top-3 short:top-1.5">{menu}</div>
    </div>
  );
}
// Am Tisch sagen alle „Oma“ zur Altmeisterin
const HERO_NAME = (t: Talk): string => SPEAKER_NAMES[t.hero];

// ── Tisch ──

const CLOTH: CSSProperties = {
  background: "radial-gradient(circle at 40% 0,#ffb45a33,#0000 60%), linear-gradient(#1a0a1455,#1a0a14b3), repeating-linear-gradient(90deg,#0000 0 34px,#c14b5c55 34px 68px), repeating-linear-gradient(0deg,#0000 0 34px,#c14b5c55 34px 68px), #5a1828",
};
interface CardLook { light: string; dark: string; edge: string }
const WEAPON_LOOK: CardLook = { light: "#1f8f81", dark: "#0c3b38", edge: "#9ff0e2" };
const SOLD_LOOK: CardLook = { light: "#3b3440", dark: "#221c28", edge: "#ffffff33" };
/** Je seltener der Gegenstand, desto kräftiger die Karte */
export const ITEM_LOOK: Record<Rarity, CardLook> = {
  1: { light: "#596a8a", dark: "#252d40", edge: "#cfdaf0" },
  2: { light: "#2b6fd6", dark: "#123470", edge: "#a9cfff" },
  3: { light: "#8449ca", dark: "#38196a", edge: "#ffd75e" },
};
const RARITY_BORDER: Record<Rarity, string> = { 1: "border-transparent", 2: "border-[#6f9bf0]", 3: "border-[#b48cf0]" };
export const LACE: CSSProperties = { background: "radial-gradient(circle at 50% 0,#f3e6cf 0 12px,#0000 12.6px) 0 8px/26px 14px repeat-x, linear-gradient(#f3e6cf 0 0) 0 0/100% 9px no-repeat", filter: "drop-shadow(0 3px 0 #0003)" };

/** Eine Zeile der Karte: groß die Zahl, dahinter wofür. Ohne `good` neutral (Waffendaten). */
function Fact({ value, label, good, more }: { value: string; label: string; good?: boolean; more?: ReactNode }) {
  return (
    <li className="flex flex-wrap items-baseline justify-center gap-x-1.5 leading-tight tight:justify-start short:justify-start">
      <b className={`whitespace-nowrap text-base font-extrabold tabular-nums xl:text-xl tight:text-sm short:text-sm ${good === undefined ? "" : good ? "text-[#8ff5cf]" : "text-[#ffb3bd]"}`}>{value}</b>
      <span className="min-w-0 text-xs font-semibold lg:text-sm">{label}</span>{more}
    </li>
  );
}

/** „+4 % Volltreffer“ */
const bonusText = (s: SetDef): string => (Object.entries(s.bonus) as [StatKey, number][]).map(([k, v]) => `+${v}${STAT_INFO[k].unit.replace(" ", "\u00a0")} ${STAT_INFO[k].label}`).join(", ");
/** Lohnt es sich, das Set zu zeigen? Ohne Freischaltungen gibt es von manchen nur ein Teil */
const isPossible = (g: OmageddonEngine, s: SetDef): boolean => s.items.filter((id) => g.owns(id) || g.sells(id)).length > 1;

/** Zu welchem Set ein Angebot gehört: Punkte zeigen die Teile, ausgeklappt steht dabei, was der Kauf dafür bringt */
function SetLine({ g, id, open }: { g: OmageddonEngine; id: string; open: boolean }) {
  const set = setOf(id);
  if (!set || !isPossible(g, set)) return null;
  const old = g.owns(id), n = g.setCount(set) + (old ? 0 : 1);
  return (
    <span className={`mx-auto mt-1.5 block w-fit max-w-full rounded-xl px-2.5 py-0.5 text-xs leading-snug tight:mx-0 tight:mt-1 short:mx-0 short:mt-1 short:text-[0.68rem] ${!old && n > 1 ? "bg-black/55 text-[#ffd98a] ring-1 ring-coin/70" : "bg-black/35"}`}>
      <span className="flex items-center justify-center gap-1.5 font-bold">
        <span className="min-w-0 truncate">{set.name}</span>
        <span className="flex shrink-0 gap-1" role="img" aria-label={`${n} von 3 Teilen`}>{[1, 2, 3].map((x) => <span key={x} className={`size-2 rounded-full border border-coin ${x <= n ? "bg-coin" : ""}`} />)}</span>
      </span>
      {open && <span className="mb-0.5 mt-0.5 block">2 Teile: {bonusText(set)}<br />3 Teile: {set.effect}</span>}
    </span>
  );
}

/** Angriffsabstand: 36 Ticks werden zu „0,6 s“ */
const seconds = (ticks: number): string => `${(ticks / 60).toFixed(1).replace(".", ",")}\u00a0s`;

function OfferCard({ o, i, g, send, makeRoom }: { o: Offer; i: number; g: OmageddonEngine; send: Send; makeRoom: () => void }) {
  const boughtAt = useRef(0);
  const [open, setOpen] = useState(false);
  const item = o.type === "item" ? ITEM_BY_ID.get(o.id)! : null;
  const name = o.type === "weapon" ? WEAPONS[o.id].name : item!.name;
  const rarity = o.type === "item" ? o.rarity : 1;
  /** Vorteile zuerst */
  const changes = o.type === "item" ? (Object.entries(itemStats(o.id, rarity)) as [StatKey, number][]).sort((a, b) => Number(b[1] > 0) - Number(a[1] > 0)) : [];
  const full = g.weapons.length >= MAX_WEAPONS;
  const match = o.type === "weapon" && !o.sold && o.tier < MAX_TIER && g.weapons.some((w) => w.id === o.id && w.tier === o.tier);
  const noRoom = o.type === "weapon" && !o.sold && full && !match;
  const back = g.canReturn(i);
  const cat = g.visit?.id === "kater" && g.visit.spot === i && !o.sold;
  const look = o.sold ? SOLD_LOOK : o.type === "weapon" ? WEAPON_LOOK : ITEM_LOOK[rarity];
  const glow = o.sold ? null : o.locked ? "#ffc02e" : match || o.gift ? "#2dd4bf" : null;
  const act = () => {
    if (!o.sold) { boughtAt.current = performance.now(); send(Cmd.Buy + i); }
    else if (performance.now() - boughtAt.current > DOUBLE_TAP_MS) send(Cmd.Return + i);
  };
  return (
    <article className={`relative flex min-w-0 flex-col rounded-2xl border-4 p-2 text-center text-white lg:p-3 lg:pt-2 tight:border-3 tight:p-1.5 short:border-3 short:p-1.5 ${o.sold ? "" : "shadow-[0_6px_0_#0007]"}`}
      style={{ borderColor: glow ?? look.edge, background: `radial-gradient(circle at 50% 22%,${look.light},${look.dark} 80%)`, ...(glow && { boxShadow: `0 6px 0 #0007, 0 0 26px ${glow}99` }) }}>
      {cat && <Pic src={guestIcon("kater")} alt="Der Kater liegt auf diesem Angebot" className="absolute -top-14 right-0.5 z-1 w-20 drop-shadow-[0_4px_4px_#0006] lg:right-1 lg:top-7 lg:w-28 low:w-25 short:-top-11 short:right-0.5 short:w-15" />}
      {!o.sold && (o.locked || o.gift) && <span className={`absolute -top-3 right-1 z-2 rotate-4 rounded-full px-2.5 text-xs font-extrabold leading-5 shadow-[0_3px_0_#0005] ${o.locked ? "bg-coin text-[#2a1a00]" : "bg-primary text-[#04231f]"}`}>{o.locked ? "Reserviert" : "Geschenk"}</span>}
      <div className="tight:grid tight:grid-cols-[auto_1fr] tight:items-center tight:gap-x-2 tight:text-left short:grid short:grid-cols-[auto_1fr] short:items-center short:gap-x-2 short:text-left">
        <p className="truncate text-[0.68rem] font-extrabold uppercase leading-4 tracking-wider lg:text-xs tight:col-start-2 tight:self-end tight:text-[0.6rem] tight:tracking-normal short:col-start-2 short:self-end short:text-[0.6rem] short:tracking-normal" style={{ color: o.sold ? "#cfc6d6" : look.edge }}>{o.sold ? "Eingepackt" : o.type === "weapon" ? `Waffe, Stufe ${o.tier}` : RARITIES[rarity].name}</p>
        <div className={`mx-auto my-1.5 grid size-14 place-items-center rounded-full bg-[#fff8ea] lg:my-2 lg:size-24 low:size-19 tight:row-span-2 tight:row-start-1 tight:my-0 tight:size-11 short:row-span-2 short:row-start-1 short:my-0 short:size-10 ${cat ? "lg:-translate-x-9 short:translate-x-0" : ""} ${o.sold ? "opacity-60" : ""}`} style={{ boxShadow: `inset 0 0 0 3px ${look.edge}, 0 3px 0 #0005` }}>
          <Pic src={o.sold ? TABLE.crumbs : o.type === "weapon" ? weaponIcon(o.id, o.tier) : itemIcon(o.id)} className={o.type === "weapon" && !o.sold ? "max-h-[56%] max-w-[66%]" : "size-[68%] object-contain"} />
        </div>
        <h3 className="text-[0.95rem] font-extrabold leading-tight [overflow-wrap:anywhere] hyphens-auto lg:text-xl low:text-lg tight:self-start tight:text-[0.82rem] short:self-start short:text-[0.8rem]">{name}</h3>
      </div>
        {o.sold ? <p className="mb-2 grow pt-1.5 text-xs text-white/80 tight:text-left short:text-left">{o.gift ? "Dein Geschenk ist eingepackt." : `Eingepackt für ${o.price} Münzen.`}</p> : (
          <div className="relative mb-2 grow pt-1 text-xs leading-snug lg:text-sm tight:mb-1.5 tight:text-left short:mb-1.5 short:text-left short:text-[0.7rem]">
            {/* Die ganze Beschreibung ist antippbar */}
            <button type="button" aria-expanded={open} aria-label={`${name}: ${open ? "weniger" : "mehr"} anzeigen`} onClick={() => setOpen(!open)} className="absolute -inset-x-1 inset-y-0 rounded-control hover:bg-white/10" />
            <div className="pointer-events-none relative">
              <ul className="space-y-0.5 tight:space-y-0 short:space-y-0">
                {item ? changes.map(([k, v]) => (
                  <Fact key={k} value={signed(v, STAT_INFO[k].unit)} label={STAT_INFO[k].label} good={v > 0}
                    more={open && <span className="w-full text-xs text-white/75">{g.stats[k]} → {k === "maxHp" ? Math.max(1, g.stats[k] + v) : g.stats[k] + v}{STAT_INFO[k].unit}</span>} />
                )) : o.type === "weapon" && (
                  <>
                    <Fact value={String(WEAPONS[o.id].damage[o.tier - 1])} label="Schaden" />
                    <Fact value={seconds(WEAPONS[o.id].cooldown[o.tier - 1])} label="je Angriff" />
                  </>
                )}
              </ul>
              {match && <p className="mt-1 font-bold text-[#8ff5cf]">Zu zweit wird sie Stufe {o.type === "weapon" && o.tier + 1}</p>}
              {noRoom && <p className="mt-1 font-bold text-[#ffb3bd]">Kein Platz frei, kostet {o.price}</p>}
              {(!item || item.effect) && <p className="mt-1 text-balance text-white/90">
                <Info size={14} className="mr-1 inline align-[-2px] text-coin" aria-hidden />
                <span>{item ? (open ? item.effect : item.brief) : o.type === "weapon" && (open ? <>{WEAPONS[o.id].text}{noRoom && " Verkaufe oder verschmelze erst eine Waffe, dann passt sie."}{match && full && " Sie verschmilzt beim Kauf sofort."}</> : "Mehr zur Waffe")}</span>
              </p>}
              {item && <SetLine g={g} id={o.id} open={open} />}
            </div>
          </div>
        )}
        <div className="flex gap-1.5">
          {noRoom ? <Button onClick={makeRoom} padDefault label={`Platz schaffen für ${name}`} className="min-w-0 grow rounded-full! border-2! border-[#ffb3bd]! bg-black/35! px-1! text-sm! leading-tight text-[#ffb3bd]!">Platz schaffen</Button> : <Button onClick={act} disabled={o.sold ? !back : !g.canBuy(i)} primary={!o.sold} padDefault={!o.sold} label={o.sold ? (back ? `${name} zurücklegen${o.gift ? "" : `, du bekommst ${o.price} Münzen zurück`}` : `${name} ist gekauft`) : o.gift ? `${name} als Geschenk nehmen` : `${name} kaufen für ${o.price} Münzen`}
            className={`min-w-0 grow rounded-full! px-2! tight:min-h-10! ${o.sold ? "border-white/35! bg-transparent! text-sm" : "text-lg shadow-[0_3px_0_#0b6b5f] disabled:bg-black/40! disabled:text-white/70! disabled:opacity-100! disabled:shadow-none short:text-base"}`}>
            {o.sold ? (back ? <><Undo2 size={16} className="shrink-0" /> Zurücklegen</> : "Gekauft") : o.gift ? <><Gift size={16} className="shrink-0" /> Gratis</> : <><Coins size={16} /> {o.full && <s className="font-semibold opacity-75">{o.full}</s>}{o.price}</>}
          </Button>}
          {!o.sold && (
            <Button onClick={() => send(Cmd.Lock + i)} pressed={o.locked} label={`${name} für den nächsten Laden reservieren`} className={`w-11 shrink-0 rounded-full! px-0! tight:min-h-10! ${o.locked ? "border-coin! bg-coin! text-[#2a1a00]!" : "border-white/25! bg-black/40!"}`}>
              {o.locked ? <Lock size={16} /> : <LockOpen size={16} />}
            </Button>
          )}
        </div>
    </article>
  );
}

/** Karte mit dem Angebot des Gastes: annehmen, bei manchen vorher etwas aussuchen, danach steht hier das Ergebnis */
function VisitBoard({ g, send }: { g: OmageddonEngine; send: Send }) {
  const [picking, setPicking] = useState(false);
  const v = g.visit!, def = GUESTS[v.id], stage = useAllyStage();
  const list = def.pick === "weapon" ? g.weapons : def.pick === "item" ? g.items : [];
  const can = def.pick ? list.some((_, i) => g.canVisit(i)) : g.canVisit();
  const price = def.pick ? 0 : g.visitPrice(), pays = def.pick ? 0 : g.visitPays();
  const gone = v.id === "kater" && !g.offers[v.spot];
  const hint = def.pick === "item" && !can ? "Du hast gerade nichts, was Frau Krause haben will." : v.id === "mia" && !can ? "Dafür reichen deine Münzen nicht." : def.rule;
  const open = picking && !v.done && can;
  return (
    <section aria-label={`Angebot: ${guestName(v.id, stage)}`} className="relative mb-4 rounded-2xl border-4 border-[#ffd9a0] bg-[radial-gradient(circle_at_30%_20%,#8a5426,#3a2010_85%)] p-2.5 text-[#fdf8ea] shadow-[0_6px_0_#0007] lg:mb-4.5 lg:py-3 lg:pl-5 lg:pr-3.5 low:mb-3 low:py-1.5 short:mb-3 short:border-3 short:px-3 short:py-1.5">
      <div className="flex items-center gap-2.5 sm:gap-4">
        <div className="flex min-w-0 grow items-center gap-2.5" aria-live="polite">
          {v.done && v.item && <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#fff8ea]"><Pic src={itemIcon(v.item.id)} className="size-9" /></span>}
          <div className="leading-snug">
            <p className="font-extrabold lg:text-lg short:text-sm">{v.done ? visitResult(g) : gone ? "Der Kater ist satt und schläft woanders weiter." : def.offer}</p>
            {!v.done && !gone && <p className="text-[0.8rem] text-[#f3e0c8] lg:text-sm short:text-xs">{open ? "Das lässt sich nicht zurücknehmen." : hint}</p>}
          </div>
        </div>
        {!v.done && !gone && (
          <Button onClick={() => { if (def.pick) setPicking(!open); else send(Cmd.Guest); }} disabled={!can} padBack={open} className="max-w-[45%] shrink-0 rounded-full! border-coin! bg-coin! max-sm:px-3! max-sm:text-sm text-[#2a1a00]! disabled:border-transparent! disabled:bg-black/40! disabled:text-white/70! disabled:opacity-100!">
            {open ? "Doch nicht" : def.button}{price > 0 && <> für <Coins size={16} /> {price}</>}{pays > 0 && <>: <Coins size={16} /> +{pays}</>}
          </Button>
        )}
      </div>
      {open && (
        <ul className="mt-2.5 grid max-h-72 grid-cols-2 gap-2 overflow-y-auto md:grid-cols-3 lg:absolute lg:-inset-x-1 lg:top-full lg:z-3 lg:mt-1 lg:rounded-2xl lg:border-4 lg:border-[#ffd9a0] lg:bg-[#3a2010] lg:p-2.5 lg:shadow-card short:static short:mt-2.5 short:grid-cols-3 short:border-0 short:p-0 short:shadow-none">
          {list.map((x, i) => {
            const w = def.pick === "weapon" ? g.weapons[i] : null, it = w ? null : g.items[i];
            const name = w ? WEAPONS[w.id].name : ITEM_BY_ID.get(it!.id)!.name;
            const cost = g.visitPrice(i), gain = g.visitPays(i);
            const top = w ? w.tier === MAX_TIER : it!.rarity === 3;
            const note = w ? (v.id === "mia" && !top ? `Stufe ${w.tier} → ${w.tier + 1}` : `Stufe ${w.tier}`) : `${RARITIES[it!.rarity].name}${it!.count > 1 ? `, ${it!.count} Stück` : ""}`;
            return (
              <li key={i}>
                <button type="button" disabled={!g.canVisit(i)} onClick={() => { send(Cmd.Guest + i); setPicking(false); }}
                  className="flex min-h-14 w-full items-center gap-2 rounded-control bg-[#fff8ea] px-2 py-1 text-left text-xs leading-tight text-[#2a1a1f] hover:bg-white disabled:bg-[#b9b3a6] lg:text-sm">
                  <span className="grid size-10 shrink-0 place-items-center">{w ? <WeaponPicture id={w.id} tier={w.tier} className="h-auto max-h-9 max-w-full" /> : <Pic src={itemIcon(it!.id)} className="size-10" />}</span>
                  <span className="min-w-0 grow"><b className="block hyphens-auto [overflow-wrap:anywhere]">{name}</b>{note}
                    {v.id !== "krause" && !(v.id === "mia" && top) && <span className="flex items-center gap-1 font-extrabold"><Coins size={13} /> {gain > 0 ? `+${gain}` : cost}</span>}
                    {v.id !== "rudi" && top && <span className="block">Besser geht es nicht</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

const PROP = "absolute hidden brightness-85 @min-[80rem]:block short:hidden";
const SHADOW = "relative w-full drop-shadow-[0_7px_3px_#2a081277]";

function Table({ g, send, makeRoom }: { g: OmageddonEngine; send: Send; makeRoom: () => void }) {
  // Am Handy braucht der Kater über seiner Reihe Platz
  const spot = g.visit?.id === "kater" ? g.visit.spot : -1, catRow = spot >= 0 && !g.offers[spot].sold ? Math.floor(spot / 2) : -1;
  return (
    <div className="relative flex shrink-0 grow flex-col justify-center px-2.5 pb-3 pt-8 lg:px-5 lg:pb-5 @min-[80rem]:px-42 low:pb-4 low:pt-9 tight:pb-3 tight:pt-6 short:px-2.5 short:pb-2.5 short:pt-6">
      <div className="absolute inset-x-0 top-0 h-6" style={LACE} aria-hidden />
      <div aria-hidden>
        <div className={`${PROP} left-1 top-9 w-39`}><Pic src={TABLE.doily} className="absolute -bottom-4 w-full" /><Pic src={TABLE.pot} className={SHADOW} /></div>
        <div className={`${PROP} bottom-6 left-5 w-30`}><Pic src={TABLE.cookies} className={SHADOW} /></div>
        <div className={`${PROP} right-1 top-10 w-40`}><Pic src={TABLE.doily} className="absolute -bottom-4 w-full" /><Pic src={TABLE.cake} className={SHADOW} /></div>
        <div className={`${PROP} bottom-6 right-6 w-28`}><Pic src={TABLE.cup} className={SHADOW} /></div>
      </div>
      {g.visit && <VisitBoard g={g} send={send} />}
      <div className={`mx-auto grid w-full max-w-2xl grid-cols-2 gap-x-2.5 lg:max-w-[76rem] lg:grid-cols-4 lg:gap-3.5 lg:pt-0 short:max-w-none short:grid-cols-4 short:gap-2 ${catRow === 1 ? "gap-y-15" : "gap-y-3.5 tight:gap-y-2.5"} ${catRow === 0 ? "pt-11" : ""} ${catRow >= 0 ? "short:pt-6" : ""}`}>
        {g.offers.map((o, i) => <OfferCard key={`${g.wave}-${i}`} o={o} i={i} g={g} send={send} makeRoom={makeRoom} />)}
      </div>
    </div>
  );
}

// ── Tasche ──

/** Werteliste; antippen erklärt den Wert */
function StatList({ g, titled }: { g: OmageddonEngine; /** Überschrift auch auf schmalen Bildschirmen */ titled?: boolean }) {
  const [open, setOpen] = useState<StatKey | null>(null);
  return (
    <>
      <h3 className={`mb-1.5 low:mb-1 low:text-sm font-bold ${titled ? "" : "hidden lg:block"}`}>Deine Werte</h3>
      <div className="grid grid-cols-2 gap-x-4 text-sm side:gap-x-2 side:text-[0.8rem] short:grid-cols-1">
        {(Object.keys(STAT_INFO) as StatKey[]).map((k) => (
          <button key={k} type="button" aria-pressed={open === k} onClick={() => setOpen(open === k ? null : k)} className={`flex min-h-8 items-center justify-between gap-2 rounded px-1 text-left low:min-h-6.5 low:pointer-coarse:min-h-8 ${open === k ? "bg-primary-soft" : "hover:bg-surface-3"}`}>
            <span className="flex min-w-0 items-center gap-1.5 text-muted"><StatIcon stat={k} />{STAT_INFO[k].label}</span><span className={`whitespace-nowrap font-bold ${g.stats[k] < 0 ? "text-danger" : ""}`}>{g.stats[k]}{STAT_INFO[k].unit}</span>
          </button>
        ))}
      </div>
      <p className={`mt-1 min-h-10 px-1 text-sm text-muted lg:text-[0.8rem] ${open ? "" : "low:hidden"}`} aria-live="polite">{open ? <><b className="text-fg">{STAT_INFO[open].label}:</b> {STAT_INFO[open].help}</> : "Tipp einen Wert an, um zu sehen, was er bewirkt."}</p>
    </>
  );
}

/** Angefangene Sets; antippen zeigt die Teile und was sie zusammen bringen */
function Sets({ g }: { g: OmageddonEngine }) {
  const [picked, setPicked] = useState<string | null>(null);
  const started = SETS.filter((s) => g.setCount(s) > 0 && isPossible(g, s)).sort((a, b) => g.setCount(b) - g.setCount(a));
  const set = started.find((s) => s.id === picked);
  if (!started.length) return null;
  const n = set ? g.setCount(set) : 0;
  return (
    <div className="mt-3 low:mt-2">
      <h3 className="mb-1.5 font-bold low:mb-1 low:text-sm">Deine Sets</h3>
      <div className="flex flex-wrap gap-2 lg:gap-1.5">
        {started.map((s) => {
          const have = g.setCount(s);
          return (
            <button key={s.id} type="button" aria-expanded={set === s} onClick={() => setPicked(set === s ? null : s.id)}
              className={`inline-flex min-h-11 items-center gap-2 rounded-control border-2 px-3 text-sm font-bold lg:min-h-8 low:min-h-7 lg:gap-1.5 lg:px-2 lg:text-xs lg:pointer-coarse:min-h-11 ${have === 3 ? "border-coin text-coin" : have === 2 ? "border-primary" : "border-line-strong text-muted"} ${set === s ? "bg-surface-3" : ""}`}>
              {s.name} <span className="whitespace-nowrap font-normal">{have} von 3</span>
            </button>
          );
        })}
      </div>
      {set && (
        <div className="mt-2 rounded-control bg-canvas p-3 text-sm" aria-live="polite">
          <ul className="flex flex-wrap gap-x-4 gap-y-2">
            {set.items.map((id) => {
              const own = g.owns(id);
              return (
                <li key={id} className="flex items-center gap-2">
                  <span className={`grid size-9 shrink-0 place-items-center rounded-full bg-[#fff8ea] ${own ? "" : "opacity-45 grayscale"}`}><Pic src={itemIcon(id)} className="size-7" /></span>
                  <span className="leading-tight">{ITEM_BY_ID.get(id)!.name}<span className="block text-xs text-muted">{own ? "hast du" : g.sells(id) ? "fehlt noch" : "noch nicht freigeschaltet"}</span></span>
                </li>
              );
            })}
          </ul>
          <p className={`mt-2 ${n > 1 ? "font-semibold" : "text-muted"}`}>Mit 2 Teilen: {bonusText(set)}{n > 1 && " (aktiv)"}</p>
          <p className={n > 2 ? "font-semibold text-coin" : "text-muted"}>Mit 3 Teilen: {set.effect}{n > 2 && " (aktiv)"}</p>
        </div>
      )}
    </div>
  );
}

/** Erstes Paar zum Verschmelzen, das stärkste zuerst */
function mergePair(g: OmageddonEngine): number | null {
  const slots = g.weapons.map((_, i) => i).filter((i) => g.canMerge(i));
  return slots.length ? slots.reduce((best, i) => (g.weapons[i].tier > g.weapons[best].tier ? i : best)) : null;
}
const TIER_BADGE = ["bg-[#dccfb8] text-[#4a383d]", "bg-primary text-primary-ink", "bg-[#5f2bb0] text-[#ffe58a]"];
const GOLD = "rounded-full! border-2! border-[#8a5a00]! bg-coin! text-[#2a1a00]! hover:brightness-110";

/** Zuletzt verschmolzen: `n` startet das Aufblitzen auch beim zweiten Mal */
interface Merged { uid: number; name: string; tier: number; n: number }

/** Goldene Leiste neben „Welle starten“. Nach dem Verschmelzen bleibt ihr Platz belegt, damit kein zweiter Tipp die Welle startet. */
function MergeBar({ g, merge, merged }: { g: OmageddonEngine; merge: (slot: number) => void; merged: Merged | null }) {
  const slot = mergePair(g);
  if (slot === null) {
    return merged && (
      <p role="status" className="flex min-h-13 min-w-0 flex-1 items-center justify-center gap-2 rounded-full border-2 border-coin/50 bg-coin-soft px-2 text-center text-sm font-bold leading-tight text-coin short:min-h-11 short:text-xs">
        <Sparkles size={18} className="shrink-0" aria-hidden /> {merged.name}: jetzt Stufe {merged.tier}!
      </p>
    );
  }
  const w = g.weapons[slot], def = WEAPONS[w.id];
  const pic = (tier: number, size: string) => <WeaponPicture id={w.id} tier={tier} className={`h-auto max-w-full ${size}`} />;
  return (
    <Button padKey={PAD.LB} onClick={() => merge(slot)} label={`Zwei ${def.name} zu Stufe ${w.tier + 1} verschmelzen`} className={`min-h-13 min-w-0 flex-1 px-2! py-1! shadow-card short:min-h-11 ${GOLD}`}>
      <span className="hidden shrink-0 items-center gap-1 rounded-control bg-[#fff8ea] xl:flex px-1.5 py-1" aria-hidden>
        <span className="grid h-8 w-9 place-items-center">{pic(w.tier, "max-h-7")}</span>+<span className="grid h-8 w-9 place-items-center">{pic(w.tier, "max-h-7")}</span>
      </span>
      <span className="min-w-0 text-left leading-tight">
        <span className="block text-base font-extrabold lg:text-lg short:text-sm">Verschmelzen</span>
        <span className="block text-xs font-bold short:text-[0.68rem]">zu Stufe {w.tier + 1}, Schaden {def.damage[w.tier - 1]} → {def.damage[w.tier]}</span>
      </span>
    </Button>
  );
}

/** Angetippte Waffe: Werte, verschmelzen, verkaufen */
function WeaponCard({ g, slot, merge, sell }: { g: OmageddonEngine; slot: number; merge: (slot: number) => void; sell: (slot: number) => void }) {
  const w = g.weapons[slot], def = WEAPONS[w.id], last = g.weapons.length < 2, bar = g.weapons[mergePair(g) ?? slot];
  return (
    <div className="mt-3 rounded-2xl border-3 p-3 text-white short:mt-2 short:p-2" style={{ borderColor: WEAPON_LOOK.edge, background: `radial-gradient(circle at 30% 20%,${WEAPON_LOOK.light},${WEAPON_LOOK.dark} 85%)` }} aria-live="polite">
      <div className="flex items-center gap-3">
        <span className="grid size-16 shrink-0 place-items-center rounded-full bg-[#fff8ea] shadow-[0_3px_0_#0004] short:hidden"><WeaponPicture id={w.id} tier={w.tier} className="h-auto max-h-9 max-w-10" /></span>
        <div className="min-w-0 grow">
          <p className="flex flex-wrap items-center gap-x-2 font-extrabold leading-tight">{def.name}<span className={`whitespace-nowrap rounded-full px-2 text-xs font-bold leading-[1.6] ${TIER_BADGE[w.tier - 1]}`}>Stufe {w.tier}</span></p>
          <p className="mt-0.5 text-sm leading-snug short:text-xs">{def.text}</p>
        </div>
      </div>
      <p className="mt-2 flex flex-wrap gap-x-5 text-sm"><span><b className="text-base font-extrabold">{def.damage[w.tier - 1]}</b> Schaden</span><span><b className="text-base font-extrabold">{seconds(def.cooldown[w.tier - 1])}</b> je Angriff</span></p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {/* Das Paar aus der goldenen Leiste nicht doppelt anbieten */}
        {g.canMerge(slot) && (bar.id !== w.id || bar.tier !== w.tier) && <Button onClick={() => merge(slot)} className={`grow ${GOLD}`}><Sparkles size={16} className="shrink-0" /> Verschmelzen</Button>}
        {last ? <p className="text-sm font-semibold text-white/80">Deine letzte Waffe kannst du nicht verkaufen.</p> : (
          <Button onClick={() => sell(slot)} className="grow rounded-full! border-white/35! bg-black/35!">Verkaufen für <Coins size={16} className="shrink-0" /> {g.sellPrice(w)}</Button>
        )}
      </div>
    </div>
  );
}

interface WeaponsProps { g: OmageddonEngine; picked: number | null; setPicked: (uid: number | null) => void; merge: (slot: number) => void; sell: (slot: number) => void; merged: Merged | null }
function Weapons({ g, picked, setPicked, merge, sell, merged }: WeaponsProps) {
  const pick = g.weapons.findIndex((w) => w.uid === picked);
  /** Liegt gerade die passende zweite auf dem Tisch? */
  const wanted = (i: number) => g.weapons[i].tier < MAX_TIER && g.offers.some((o) => o.type === "weapon" && !o.sold && o.id === g.weapons[i].id && o.tier === g.weapons[i].tier);
  return (
    <section className="min-w-0">
      <h3 className="mb-1.5 low:mb-1 low:text-sm hidden font-bold side:block short:text-sm">Deine Waffen <span className="font-normal text-muted">{g.weapons.length} von {MAX_WEAPONS}</span></h3>
      <div className="grid grid-cols-6 gap-1.5 sm:gap-2.5 side:grid-cols-3 short:gap-1.5">
        {Array.from({ length: MAX_WEAPONS }, (_, i) => {
          const w = g.weapons[i];
          if (!w) return <div key={`frei-${i}`} className="grid h-15 place-items-center rounded-control border-2 border-dashed lg:h-20 lg:rounded-card low:h-16 short:h-13 border-line text-xs text-subtle">frei</div>;
          const pair = g.canMerge(i), flash = merged?.uid === w.uid;
          return (
            <button key={flash ? `${w.uid}-${merged.n}` : w.uid} type="button" data-weapon={w.uid} onClick={() => setPicked(pick === i ? null : w.uid)} aria-expanded={pick === i} aria-label={`${WEAPONS[w.id].name}, Stufe ${w.tier}${pair ? ", lässt sich verschmelzen" : ""}`}
              className={`relative grid h-15 place-items-center rounded-control bg-[#fff8ea] px-1 pb-5 pt-1 lg:h-20 lg:rounded-card lg:px-1.5 low:h-16 short:h-13 short:pb-4 transition hover:brightness-105 ${pair ? "ring-4 ring-coin" : wanted(i) ? "ring-3 ring-primary" : ""} ${pick === i ? "outline-3 outline-offset-4 outline-fg" : ""} ${flash ? "omageddon-merged" : ""}`}>
              <WeaponPicture id={w.id} tier={w.tier} className="h-auto max-h-8 max-w-full lg:max-h-11 low:max-h-9 short:max-h-7" />
              <span className={`absolute inset-x-0 bottom-0 rounded-b-control text-center text-xs font-extrabold leading-[1.5] lg:rounded-b-card short:text-[0.65rem] ${TIER_BADGE[w.tier - 1]}`}>Stufe {w.tier}</span>
            </button>
          );
        })}
      </div>
      {pick >= 0 ? <WeaponCard g={g} slot={pick} merge={merge} sell={sell} /> : g.topTier < 2 && <p className="mt-2 hidden text-sm text-muted lg:block low:text-xs">Zwei gleiche Waffen kannst du zu einer stärkeren verschmelzen.</p>}
    </section>
  );
}

/** Eingepackte Gegenstände und ihre Sets */
function Items({ g, titled }: { g: OmageddonEngine; titled?: boolean }) {
  const [item, setItem] = useState<string | null>(null);
  const shown = g.items.find((x) => x.id + x.rarity === item);
  return (
    <>
      <h3 className={`mb-1.5 low:mb-1 low:text-sm font-bold ${titled ? "" : "hidden lg:block"}`}>Deine Gegenstände</h3>
      <div className="flex flex-wrap gap-2 lg:gap-1.5">
        {g.items.map(({ id, rarity, count }) => (
          <button key={id + rarity} type="button" aria-pressed={item === id + rarity} aria-label={`${ITEM_BY_ID.get(id)!.name}${rarity > 1 ? `, ${RARITIES[rarity].name}` : ""}${count > 1 ? `, ${count} Stück` : ""}`} title={ITEM_BY_ID.get(id)!.name} onClick={() => setItem(item === id + rarity ? null : id + rarity)} className={`relative grid size-11 place-items-center rounded-full low:size-8.5 low:pointer-coarse:size-11 border-2 bg-[#fff8ea] ${item === id + rarity ? "border-coin" : RARITY_BORDER[rarity]}`}>
            <Pic src={itemIcon(id)} className="size-[82%]" />
            {count > 1 && <span className="absolute -bottom-1 -right-1 rounded-full bg-coin px-1.5 text-xs font-extrabold text-[#2a1a00]">{count}</span>}
          </button>
        ))}
      </div>
      {shown && <div className="mt-2 text-sm"><p className="font-bold">{ITEM_BY_ID.get(shown.id)!.name}{shown.rarity > 1 && ` (${RARITIES[shown.rarity].name})`}</p><StatLines stats={itemStats(shown.id, shown.rarity)} />{ITEM_BY_ID.get(shown.id)!.effect && <p className="font-semibold text-coin">{ITEM_BY_ID.get(shown.id)!.effect}</p>}</div>}
      <Sets g={g} />
    </>
  );
}

/** Ausrüstung zum Nachsehen in der Pause: ohne Kaufen, Verkaufen und Verschmelzen */
export function Loadout({ g }: { g: OmageddonEngine }) {
  return (
    <div className="space-y-3">
      <section>
        <h3 className="mb-1.5 low:mb-1 low:text-sm font-bold">Deine Waffen <span className="font-normal text-muted">{g.weapons.length} von {MAX_WEAPONS}</span></h3>
        <ul className="grid grid-cols-2 gap-1.5 lg:grid-cols-3">
          {g.weapons.map((w) => (
            <li key={w.uid} className="flex min-w-0 items-center gap-2 rounded-control bg-surface-2 p-1.5 text-xs leading-tight">
              <span className="grid h-10 w-11 shrink-0 place-items-center rounded-control bg-[#fff8ea] px-1"><WeaponPicture id={w.id} tier={w.tier} className="h-auto max-h-8 max-w-full" /></span>
              <span className="min-w-0"><b className="block hyphens-auto [overflow-wrap:anywhere]">{WEAPONS[w.id].name}</b><span className="text-muted">Stufe {w.tier}, {WEAPONS[w.id].damage[w.tier - 1]} Schaden</span></span>
            </li>
          ))}
        </ul>
      </section>
      {g.items.length > 0 && <section><Items g={g} titled /></section>}
      <section><StatList g={g} titled /></section>
    </div>
  );
}

/** Waffen, Gegenstände und Werte. Auf schmalen Bildschirmen klappen Gegenstände und Werte erst auf Tipp auf. */
function Bag({ g, children }: { g: OmageddonEngine; children: ReactNode }) {
  const [tab, setTab] = useState<"items" | "stats" | null>(null);
  const toggle = (id: "items" | "stats", name: string) => (
    <button type="button" aria-expanded={tab === id} onClick={() => setTab(tab === id ? null : id)} className={`flex min-h-11 grow items-center justify-between gap-1 rounded-full border bg-black/45 px-4 text-sm font-bold short:px-3 short:text-xs ${tab === id ? "border-primary" : "border-white/30"}`}>
      {name} <ChevronDown size={18} className={`shrink-0 ${tab === id ? "rotate-180" : ""}`} />
    </button>
  );
  const any = g.items.length > 0;
  return (
    <>
      {children}
      <div className="flex gap-2 lg:hidden short:flex-wrap">{any && toggle("items", `Gegenstände (${g.items.reduce((n, x) => n + x.count, 0)})`)}{toggle("stats", "Werte")}</div>
      {any && <section className={`${tab === "items" ? "" : "hidden"} lg:block`}><Items g={g} /></section>}
      <section className={`${tab === "stats" ? "" : "hidden"} lg:block`}><StatList g={g} /></section>
    </>
  );
}

export function Shop({ g, send, menu }: { g: OmageddonEngine; send: Send; menu: ReactNode }) {
  // Einmal beim Hinsetzen: Der Spruch soll nicht bei jedem Kauf wechseln
  const [talk] = useState(() => tableTalk(g)), stage = useAllyStage();
  const { leftover, pension, interest, boss, escaped } = g.waveReport;
  const next = g.waveDef(g.wave + 1);
  const extras = [boss > 0 && `Prämie: +${boss} und ein Geschenk`, escaped && "Endgegner entwischt: keine Prämie", pension > 0 && `Rente: +${pension}`, leftover > 0 && `Liegen geblieben: +${leftover}`, interest > 0 && `Zinsen: +${interest}`].filter((s) => s !== false);
  const [picked, setPicked] = useState<number | null>(null);
  const [merged, setMerged] = useState<Merged | null>(null);
  /** Zählt „Platz schaffen“ mit: Danach springt der Laden zu den Waffen */
  const [room, setRoom] = useState(0);
  const bag = useRef<HTMLDivElement>(null);
  const merge = (slot: number) => {
    const w = g.weapons[slot];
    if (!w || !g.canMerge(slot)) return;
    send(Cmd.Merge + slot);
    setMerged({ uid: w.uid, name: WEAPONS[w.id].name, tier: w.tier, n: (merged?.n ?? 0) + 1 });
    setPicked(null);
  };
  // Am liebsten verschmelzen, sonst die Waffe, die am wenigsten wert ist
  const makeRoom = () => {
    const slot = mergePair(g) ?? g.weapons.reduce((best, w, i) => (g.sellPrice(w) < g.sellPrice(g.weapons[best]) ? i : best), 0);
    setPicked(g.weapons[slot].uid);
    setRoom(room + 1);
  };
  useEffect(() => {
    const tile = room > 0 && bag.current?.querySelector<HTMLElement>("[data-weapon][aria-expanded=true]");
    if (!tile) return;
    tile.focus({ preventScroll: true });
    tile.closest("section")?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [room]);
  return (
    <div role="dialog" aria-modal="true" aria-label={`Küchentisch nach Welle ${g.wave}`} className="absolute inset-0 bg-[#1c0f18]" style={{ paddingLeft: "env(safe-area-inset-left)", paddingRight: "env(safe-area-inset-right)" }}>
      <div className="flex size-full flex-col overflow-hidden" style={CLOTH}>
        <div className="flex min-h-0 grow flex-col overflow-y-auto side:flex-row side:overflow-hidden">
          {/* Am Handy sind Küche, Tisch und Tasche direkte Kinder der Spalte, damit die Küche Höhe abgeben kann */}
          <div className="contents side:@container side:flex side:min-w-0 side:flex-1 side:flex-col side:overflow-y-auto">
            <Kitchen g={g} talk={talk} extras={extras} menu={menu} />
            <Table g={g} send={send} makeRoom={makeRoom} />
          </div>
          <div ref={bag} className="flex shrink-0 flex-col gap-3 bg-black/45 p-2.5 side:overflow-y-auto side:bg-[#170c14]/85 lg:w-76 lg:gap-4 lg:p-4 xl:w-92 low:gap-2 low:px-3 low:py-2 side:short:w-44 short:gap-2 short:p-2">
            <Bag g={g}><Weapons g={g} picked={picked} setPicked={setPicked} merge={merge} sell={(slot) => { send(Cmd.Sell + slot); setPicked(null); }} merged={merged} /></Bag>
            {extras.length > 0 && <p className="hidden text-xs text-muted tight:block short:block">{extras.join(", ")}</p>}
            {next.room !== g.waveDef(g.wave).room && (g.visit || !talk.aboutRoom) && <p className="text-sm text-muted low:text-xs short:text-xs">Weiter geht es {ROOMS[next.room].where}. {ROOMS[next.room].hint}</p>}
          </div>
        </div>
        {/* Bleibt immer im Bild: Münzen, neu auftischen, verschmelzen und weiter */}
        <div className="flex shrink-0 flex-col gap-2 bg-[#170c14]/85 p-2.5 lg:flex-row lg:gap-3 lg:px-5 lg:py-3 low:py-2.5 short:flex-row short:gap-2 short:p-1.5" style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}>
          <div className="flex items-stretch gap-2 lg:gap-3">
            <p className="flex min-w-24 items-center justify-center gap-2 rounded-full bg-black/60 px-3 text-2xl font-extrabold tabular-nums text-coin lg:min-w-34 lg:text-3xl short:min-w-0 short:px-2 short:text-xl"><Pic src={TABLE.purse} className="w-8 lg:w-11 short:w-7" /><span className="sr-only">Münzen:</span><span aria-live="polite">{g.coins}</span></p>
            <Button padKey={PAD.Y} onClick={() => send(Cmd.Reroll)} disabled={g.coins < g.rerollPrice} label={`Neu auftischen${g.rerollPrice ? ` für ${g.rerollPrice} Münzen` : ", gratis"}`} className="grow rounded-full! border-2! border-coin/70! bg-black/60! px-3! hover:border-coin! lg:text-lg short:px-2.5! short:text-sm">
              <RefreshCw size={18} className="shrink-0" /> <span className="whitespace-nowrap short:whitespace-normal short:leading-tight">Neu auftischen</span>
              <span className="flex items-center gap-1 whitespace-nowrap text-coin">{g.rerollPrice ? <><Coins size={16} /> {g.rerollPrice}</> : "gratis"}</span>
            </Button>
          </div>
          <div className="flex min-w-0 grow gap-2 lg:gap-3">
            <MergeBar g={g} merge={merge} merged={merged} />
            <Button primary padDefault padKey={PAD.X} onClick={() => send(Cmd.NextWave)} className="min-h-13 min-w-0 flex-1 rounded-full! px-2! py-1! text-lg font-extrabold shadow-[0_4px_0_#0b6b5f] lg:text-xl short:min-h-11 short:text-sm">
              <Play size={20} fill="currentColor" className="shrink-0" /> <span className="min-w-0 leading-tight">Welle {g.wave + 1} starten{next.boss && <span className="block text-xs font-bold">{veil(ENEMIES[next.boss].name, stage)}</span>}</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
