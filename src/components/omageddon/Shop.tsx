"use client";
// ============================================
// OMAgeddon — Laden am Küchentisch
// ============================================
// Oben die Küche mit dem Kaffeekränzchen, das den Lauf kommentiert, darunter der gedeckte Tisch mit vier Angeboten und
// die eigene Tasche. Drei Fassungen: Handy hoch (2 × 2 Angebote), Handy quer (flach, eine Reihe) und ab 1024 px mit Tafel.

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
import { Button, PAD, SAFE_SIDES, useAllyStage, signed, StatLines, waveTitle, WeaponPicture } from "./ui";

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
  const seated = guest && guest !== "kater";
  const [wide, calm] = useMemo(() => [true, false].map((x) => kitchen(x, minutes, guest, stage === "echt")), [minutes, guest, stage]);
  const title = waveTitle(g);
  return (
    <div className="relative h-46 overflow-hidden bg-[#2a4441] lg:h-[clamp(16cqw,34vh,22.5cqw)] short:h-14">
      <picture>
        <source media="(min-width: 1024px) and (min-height: 501px)" srcSet={wide} />
        <Pic src={calm} className="absolute inset-0 size-full object-cover object-top" />
      </picture>
      <div className={`absolute inset-x-0 -bottom-2 flex lg:-bottom-3 short:left-40 short:right-auto short:-bottom-1 ${seated ? "pl-1 lg:-bottom-1 lg:pl-[25cqw] short:hidden" : "justify-center gap-1.5 lg:gap-[1.3cqw]"}`}>
        {guests(g, talk.hero).map((h) => {
          const speaks = !guest && h === talk.hero;
          return <Pic key={h} src={heroIcon(speaks && talk.happy ? "level" : "normal", h)} className={`${seated ? "-mr-2 h-14 lg:-mr-[0.3cqw] lg:h-[10.4cqw]" : "h-19 lg:h-[11.8cqw]"} w-auto drop-shadow-[0_6px_8px_#0b0d1699] short:h-14 ${speaks ? "-translate-y-2 short:translate-y-0" : "short:hidden"}`} />;
        })}
      </div>
      {guest && <Pic src={early ? spriteIcon("helfi") : guestIcon(guest)} className={`absolute ${early && stage === "geheim" ? "opacity-75 brightness-0" : ""} drop-shadow-[0_8px_12px_#0b0d16bb] short:-bottom-1 short:left-40 short:right-auto short:h-14 ${seated ? "-bottom-0.5 right-0.5 h-27 lg:bottom-0 lg:right-[2.5cqw] lg:h-[86%]" : "hidden short:block"}`} />}
      <h2 className="absolute inset-x-0 top-0 flex h-12 items-center border-b-4 border-[#a8662c] bg-[#22302f]/95 px-3 text-lg font-extrabold text-[#fdf8ea] lg:left-[4cqw] lg:right-auto lg:top-[3.7cqw] lg:block lg:h-auto lg:w-[19cqw] lg:-rotate-1 lg:border-0 lg:bg-transparent lg:p-0 lg:font-[Segoe_Print,Bradley_Hand,Chalkboard_SE,cursive] lg:text-[1.75cqw] lg:leading-tight short:left-0 short:top-0 short:h-14 short:w-40 short:rotate-0 short:border-0 short:px-3 short:font-sans short:text-base short:flex">
        {title}
      </h2>
      {extras.length > 0 && <p className="absolute left-[4cqw] top-[7.2cqw] hidden -rotate-1 font-[Segoe_Print,Bradley_Hand,Chalkboard_SE,cursive] text-[max(1.15cqw,12px)] leading-[1.45] text-[#ffe08a] lg:block short:hidden">{extras.map((e) => <span key={e} className="block">{e}</span>)}</p>}
      <p aria-live="polite" className={`absolute left-3 top-14 z-1 rounded-control bg-[#fff8ea] px-3 py-1.5 text-[0.8rem] font-semibold leading-snug text-[#2a1a1f] lg:left-auto lg:w-[20cqw] ${seated ? "right-33 lg:right-[26cqw] lg:top-[1.6cqw]" : "right-3 lg:bottom-2 lg:right-[4cqw] lg:top-auto"} lg:rounded-card lg:px-4 lg:py-2.5 lg:text-[max(1.2cqw,12.5px)] short:inset-y-1.5 short:left-56 short:right-16 short:w-auto short:flex short:items-center short:gap-1.5 short:rounded-control short:px-3 short:py-0 short:text-[0.8rem]`}>
        <b className={`mr-1.5 text-[#a02c44] lg:mr-0 lg:block short:shrink-0 ${seated ? "block short:inline" : ""}`}>{guest ? guestName(guest, stage) : HERO_NAME(talk)}</b>{guest ? guestTalk(g, stage) : veil(talk.text, stage)}
      </p>
      <div className="absolute right-1.5 top-0.5 lg:right-3 lg:top-3 short:top-1.5">{menu}</div>
    </div>
  );
}
// Am Tisch sagen alle „Oma“ zur Altmeisterin
const HERO_NAME = (t: Talk): string => SPEAKER_NAMES[t.hero];

// ── Tisch ──

const CLOTH: CSSProperties = {
  background: "linear-gradient(#0000 60%,#0004), repeating-linear-gradient(90deg,#0000 0 34px,#c14b5c66 34px 68px), repeating-linear-gradient(0deg,#0000 0 34px,#c14b5c66 34px 68px), #7a2135",
};
/** Je seltener der Gegenstand, desto feiner das Geschirr */
const PLATES: Record<Rarity, CSSProperties> = {
  1: { background: "radial-gradient(closest-side,#fff 0 62%,#d9e1f2 64% 70%,#fff 72% 88%,#8fb4ef 90% 95%,#fff 96%)" },
  2: { background: "radial-gradient(closest-side,#fff 0 62%,#cfdcf5 64% 67%,#fff 69%,#fff0 70%),repeating-conic-gradient(#1d4fa8 0 9deg,#fff 9deg 18deg)", boxShadow: "inset 0 0 0 3px #1d4fa8,0 4px 0 #0005" },
  3: { background: "radial-gradient(closest-side,#fffdf2 0 62%,#c98a12 64% 67%,#5f2bb0 69% 84%,#ffd75e 86% 95%,#a56a08 97%)", boxShadow: "0 0 18px 3px #ffd75e99,0 4px 0 #0005" },
};
const RARITY_BADGE: Record<Rarity, string> = { 1: "", 2: "bg-[#1d4fa8] text-white", 3: "bg-[#5f2bb0] text-[#ffe58a]" };
const RARITY_BORDER: Record<Rarity, string> = { 1: "border-transparent", 2: "border-[#6f9bf0]", 3: "border-[#b48cf0]" };
const LACE: CSSProperties = { background: "radial-gradient(circle at 50% 0,#f3e6cf 0 12px,#0000 12.6px) 0 8px/26px 14px repeat-x, linear-gradient(#f3e6cf 0 0) 0 0/100% 9px no-repeat", filter: "drop-shadow(0 3px 0 #0003)" };

/** Eine Zeile der Karte: links groß die Zahl, rechts wofür. Ohne `good` neutral (Waffendaten). */
function Fact({ value, label, good, more }: { value: string; label: string; good?: boolean; more?: ReactNode }) {
  return (
    <li className="contents">
      <b className={`whitespace-nowrap text-right text-base font-extrabold leading-tight tabular-nums lg:text-xl short:text-sm ${good === undefined ? "" : good ? "text-[#0b6b52]" : "text-[#b3203a]"}`}>{value}</b>
      <span className="min-w-0 self-center font-semibold leading-tight max-[350px]:text-[0.68rem]">{label}{more}</span>
    </li>
  );
}
const FACTS = "grid grid-cols-[auto_1fr] gap-x-1.5 gap-y-0.5 lg:gap-x-2";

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
    <span className={`mt-1.5 block rounded px-1.5 py-1 leading-snug ${!old && n > 1 ? "bg-[#ffe3a1]" : "bg-[#f1e5cf]"}`}>
      <span className="flex items-center justify-between gap-1.5 font-bold">
        <span className="min-w-0 truncate">{set.name}</span>
        <span className="flex shrink-0 gap-1" role="img" aria-label={`${n} von 3 Teilen`}>{[1, 2, 3].map((x) => <span key={x} className={`size-2 rounded-full border border-[#8a5a00] ${x <= n ? "bg-[#8a5a00]" : ""}`} />)}</span>
      </span>
      {open && <span className="mt-0.5 block">2 Teile: {bonusText(set)}<br />3 Teile: {set.effect}</span>}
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
  const ring = o.sold ? "" : o.locked ? "ring-3 ring-coin" : match || o.gift ? "ring-3 ring-primary" : "";
  const act = () => {
    if (!o.sold) { boughtAt.current = performance.now(); send(Cmd.Buy + i); }
    else if (performance.now() - boughtAt.current > DOUBLE_TAP_MS) send(Cmd.Return + i);
  };
  return (
    <article className="relative flex min-w-0 flex-col items-center">
      {cat && <Pic src={guestIcon("kater")} alt="Der Kater liegt auf diesem Angebot" className="absolute -top-15.5 right-0.5 z-1 w-20 drop-shadow-[0_4px_4px_#0006] lg:-right-2.5 lg:-top-[17px] lg:z-2 lg:w-34 short:-top-11.5 short:right-0.5 short:w-15" />}
      <div className={`absolute -top-2 left-0.5 z-1 grid size-15 place-items-center rounded-full shadow-[0_4px_0_#0005] lg:relative lg:left-auto lg:top-auto lg:size-32 short:absolute short:-top-2 short:size-12 ${cat ? "lg:-translate-x-10 short:translate-x-0" : ""}`} style={PLATES[o.sold ? 1 : rarity]}>
        <Pic src={o.sold ? TABLE.crumbs : o.type === "weapon" ? weaponIcon(o.id, o.tier) : itemIcon(o.id)} className={o.type === "weapon" && !o.sold ? "max-h-[56%] max-w-[64%]" : "size-[68%] object-contain"} />
      </div>
      {o.locked && !o.sold && <span className="absolute -top-2.5 right-1 z-2 -rotate-4 rounded bg-coin px-2 text-xs font-extrabold text-[#2a1a00] shadow-[0_3px_0_#0004] lg:right-3 lg:top-23 lg:py-0.5 lg:text-sm short:-top-2.5 short:right-1 short:py-0 short:text-xs">Reserviert</span>}
      {o.gift && !o.locked && !o.sold && <span className="absolute -top-2.5 right-1 z-2 -rotate-4 rounded bg-primary px-2 text-xs font-extrabold text-[#04231f] shadow-[0_3px_0_#0004] lg:right-3 lg:top-23 lg:py-0.5 lg:text-sm short:-top-2.5 short:right-1 short:py-0 short:text-xs">Geschenk</span>}
      <div className={`flex w-full grow flex-col rounded-card p-2 text-[#2a1a1f] shadow-[0_4px_0_#0004] lg:-mt-8 lg:p-3 lg:pt-9 short:mt-0 short:p-2 ${ring} ${o.sold ? "bg-[#e9dcc6]" : "bg-[#fff8ea]"}`}>
        <h3 className="flex min-h-11 flex-col items-start justify-center gap-0.5 pl-14 text-sm font-extrabold max-[350px]:text-xs leading-tight [overflow-wrap:anywhere] hyphens-auto lg:min-h-0 lg:items-center lg:pl-0 lg:text-center lg:text-[1.05rem] short:min-h-9 short:items-start short:pl-12 short:text-left short:text-[0.8rem]">{name}{rarity > 1 && <span className={`whitespace-nowrap rounded-full px-2 text-[0.68rem] font-bold leading-[1.5] max-[350px]:-ml-1 max-[350px]:px-1.5 max-[350px]:text-[0.6rem] lg:text-xs lg:leading-[1.6] ${RARITY_BADGE[rarity]}`}>{RARITIES[rarity].name}</span>}{o.type === "weapon" && !o.sold && <span className="whitespace-nowrap text-[0.7rem] font-bold text-[#6d5a55] lg:text-xs">Stufe {o.tier}</span>}</h3>
        {o.sold ? <p className="mb-2 grow pt-1.5 text-xs">{o.gift ? "Dein Geschenk ist eingepackt." : `Eingepackt für ${o.price} Münzen.`}</p> : (
          <div className="relative mb-2 grow pt-1.5 text-xs leading-snug lg:text-sm short:pt-1 short:text-[0.7rem]">
            {/* Die ganze Beschreibung ist antippbar */}
            <button type="button" aria-expanded={open} aria-label={`${name}: ${open ? "weniger" : "mehr"} anzeigen`} onClick={() => setOpen(!open)} className="absolute -inset-x-1 inset-y-0 rounded-control hover:bg-[#2a1a1f0d]" />
            <div className="pointer-events-none relative">
              <ul className={FACTS}>
                {item ? changes.map(([k, v]) => (
                  <Fact key={k} value={signed(v, STAT_INFO[k].unit)} label={STAT_INFO[k].label} good={v > 0}
                    more={open && <span className="block font-normal text-[#6d5a55]">{g.stats[k]} → {k === "maxHp" ? Math.max(1, g.stats[k] + v) : g.stats[k] + v}{STAT_INFO[k].unit}</span>} />
                )) : o.type === "weapon" && (
                  <>
                    <Fact value={String(WEAPONS[o.id].damage[o.tier - 1])} label="Schaden" />
                    <Fact value={seconds(WEAPONS[o.id].cooldown[o.tier - 1])} label="je Angriff" />
                  </>
                )}
              </ul>
              {match && <p className="mt-1.5 font-bold text-[#0b6b52]">Zu zweit wird sie Stufe {o.type === "weapon" && o.tier + 1}</p>}
              {noRoom && <p className="mt-1.5 font-bold text-[#b3203a]">Kein Platz frei, kostet {o.price}</p>}
              {(!item || item.effect) && <p className="mt-1.5 flex items-start gap-1 border-t border-[#dccfb8] pt-1.5 text-[#4a383d]">
                <Info size={14} className="mt-px shrink-0 text-[#8a5a00]" aria-hidden />
                <span className="min-w-0">{item ? (open ? item.effect : item.brief) : o.type === "weapon" && (open ? <>{WEAPONS[o.id].text}{noRoom && " Verkaufe oder verschmelze erst eine Waffe, dann passt sie."}{match && full && " Sie verschmilzt beim Kauf sofort."}</> : "Mehr zur Waffe")}</span>
              </p>}
              {item && <SetLine g={g} id={o.id} open={open} />}
            </div>
          </div>
        )}
        <div className="flex gap-1.5">
          {noRoom ? <Button onClick={makeRoom} padDefault label={`Platz schaffen für ${name}`} className="min-w-0 grow border-2! border-[#b3203a]! bg-transparent! px-1! text-sm! leading-tight text-[#b3203a]!">Platz schaffen</Button> : <Button onClick={act} disabled={o.sold ? !back : !g.canBuy(i)} primary={!o.sold} padDefault={!o.sold} label={o.sold ? (back ? `${name} zurücklegen${o.gift ? "" : `, du bekommst ${o.price} Münzen zurück`}` : `${name} ist gekauft`) : o.gift ? `${name} als Geschenk nehmen` : `${name} kaufen für ${o.price} Münzen`}
            className={`min-w-0 grow px-2! ${o.sold ? "border-2! border-[#cbb9a3]! bg-transparent! text-sm text-[#2a1a1f]!" : "disabled:bg-[#dccfb8]! disabled:text-[#5f4d48]! disabled:opacity-100!"}`}>
            {o.sold ? (back ? <><Undo2 size={16} className="shrink-0" /> Zurücklegen</> : "Gekauft") : o.gift ? <><Gift size={16} className="shrink-0" /> Gratis</> : <><Coins size={16} /> {o.full && <s className="font-semibold opacity-75">{o.full}</s>}{o.price}</>}
          </Button>}
          {!o.sold && (
            <Button onClick={() => send(Cmd.Lock + i)} pressed={o.locked} label={`${name} für den nächsten Laden reservieren`} className={`w-11 shrink-0 border-2! px-0! ${o.locked ? "border-[#b87708]! bg-coin! text-[#2a1a00]!" : "border-[#cbb9a3]! bg-transparent! text-[#6d5a55]!"}`}>
              {o.locked ? <Lock size={16} /> : <LockOpen size={16} />}
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}

/** Tafel mit dem Angebot des Gastes: annehmen, bei manchen vorher etwas aussuchen, danach steht hier das Ergebnis */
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
    <section aria-label={`Angebot: ${guestName(v.id, stage)}`} className="relative mb-4 rounded-card border-4 border-[#a8662c] bg-[#22302f] p-2.5 text-[#fdf8ea] shadow-[0_5px_0_#0005] lg:mb-4.5 lg:py-3 lg:pl-5 lg:pr-3.5 short:mb-3 short:border-3 short:px-3 short:py-1.5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        <div className="flex min-w-0 grow items-center gap-2.5" aria-live="polite">
          {v.done && v.item && <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#fff8ea]"><Pic src={itemIcon(v.item.id)} className="size-9" /></span>}
          <div className="leading-snug">
            <p className="font-extrabold lg:text-lg short:text-sm">{v.done ? visitResult(g) : gone ? "Der Kater ist satt und schläft woanders weiter." : def.offer}</p>
            {!v.done && !gone && <p className="text-[0.8rem] text-[#d9e4dc] lg:text-sm short:text-xs">{open ? "Das lässt sich nicht zurücknehmen." : hint}</p>}
          </div>
        </div>
        {!v.done && !gone && (
          <Button onClick={() => { if (def.pick) setPicking(!open); else send(Cmd.Guest); }} disabled={!can} padBack={open} className="shrink-0 bg-coin! text-[#2a1a00]! disabled:bg-[#4a5654]! disabled:text-[#d9e4dc]! disabled:opacity-100!">
            {open ? "Doch nicht" : def.button}{price > 0 && <> für <Coins size={16} /> {price}</>}{pays > 0 && <>: <Coins size={16} /> +{pays}</>}
          </Button>
        )}
      </div>
      {open && (
        <ul className="mt-2.5 grid max-h-72 grid-cols-2 gap-2 overflow-y-auto md:grid-cols-3 short:grid-cols-3">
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

const PROP = "absolute hidden min-[69rem]:block short:hidden";
const SHADOW = "relative w-full drop-shadow-[0_7px_3px_#2a081277]";

function Table({ g, send, makeRoom }: { g: OmageddonEngine; send: Send; makeRoom: () => void }) {
  // Am Handy braucht der Kater über seiner Reihe Platz
  const spot = g.visit?.id === "kater" ? g.visit.spot : -1, catRow = spot >= 0 && !g.offers[spot].sold ? Math.floor(spot / 2) : -1;
  return (
    <div className="relative px-2.5 pb-3 pt-8 lg:px-5 lg:pb-5 min-[69rem]:px-42 short:px-2.5 short:pb-2.5 short:pt-6" style={CLOTH}>
      <div className="absolute inset-x-0 top-0 h-6" style={LACE} aria-hidden />
      <div aria-hidden>
        <div className={`${PROP} left-1 top-9 w-39`}><Pic src={TABLE.doily} className="absolute -bottom-4 w-full" /><Pic src={TABLE.pot} className={SHADOW} /></div>
        <div className={`${PROP} bottom-6 left-5 w-30`}><Pic src={TABLE.cookies} className={SHADOW} /></div>
        <div className={`${PROP} right-1 top-10 w-40`}><Pic src={TABLE.doily} className="absolute -bottom-4 w-full" /><Pic src={TABLE.cake} className={SHADOW} /></div>
        <div className={`${PROP} bottom-6 right-6 w-28`}><Pic src={TABLE.cup} className={SHADOW} /></div>
      </div>
      {g.visit && <VisitBoard g={g} send={send} />}
      <div className={`grid grid-cols-2 gap-x-2.5 lg:grid-cols-4 lg:gap-3.5 lg:pt-0 short:grid-cols-4 short:gap-2 ${catRow === 1 ? "gap-y-17" : "gap-y-4"} ${catRow === 0 ? "pt-13" : ""} ${catRow >= 0 ? "short:pt-9" : ""}`}>
        {g.offers.map((o, i) => <OfferCard key={`${g.wave}-${i}`} o={o} i={i} g={g} send={send} makeRoom={makeRoom} />)}
      </div>
    </div>
  );
}

// ── Tasche ──

/** Werteliste; antippen erklärt den Wert. Auf schmalen Bildschirmen zum Aufklappen. */
function StatList({ g }: { g: OmageddonEngine }) {
  const [shown, setShown] = useState(false);
  const [open, setOpen] = useState<StatKey | null>(null);
  return (
    <section>
      <h3 className="mb-2 hidden font-bold lg:block">Deine Werte</h3>
      <button type="button" aria-expanded={shown} onClick={() => setShown(!shown)} className="flex min-h-11 w-full items-center justify-between rounded-control border border-line-strong px-3 text-sm font-bold lg:hidden">
        Deine Werte <ChevronDown size={18} className={shown ? "rotate-180" : ""} />
      </button>
      <div className={`${shown ? "mt-2" : "hidden"} lg:mt-0 lg:block`}>
        <div className="grid grid-cols-2 gap-x-4 text-sm">
          {(Object.keys(STAT_INFO) as StatKey[]).map((k) => (
            <button key={k} type="button" aria-pressed={open === k} onClick={() => setOpen(open === k ? null : k)} className={`flex min-h-8 items-center justify-between gap-2 rounded px-1 text-left ${open === k ? "bg-primary-soft" : "hover:bg-surface-3"}`}>
              <span className="text-muted">{STAT_INFO[k].label}</span><span className={`whitespace-nowrap font-bold ${g.stats[k] < 0 ? "text-danger" : ""}`}>{g.stats[k]}{STAT_INFO[k].unit}</span>
            </button>
          ))}
        </div>
        <p className="mt-1 min-h-10 px-1 text-sm text-muted" aria-live="polite">{open ? <><b className="text-fg">{STAT_INFO[open].label}:</b> {STAT_INFO[open].help}</> : "Tipp einen Wert an, um zu sehen, was er bewirkt."}</p>
      </div>
    </section>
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
    <div className="mt-3">
      <h3 className="mb-2 font-bold">Deine Sets</h3>
      <div className="flex flex-wrap gap-2">
        {started.map((s) => {
          const have = g.setCount(s);
          return (
            <button key={s.id} type="button" aria-expanded={set === s} onClick={() => setPicked(set === s ? null : s.id)}
              className={`inline-flex min-h-11 items-center gap-2 rounded-control border-2 px-3 text-sm font-bold ${have === 3 ? "border-coin text-coin" : have === 2 ? "border-primary" : "border-line-strong text-muted"} ${set === s ? "bg-surface-3" : ""}`}>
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
const GOLD = "border-2! border-[#8a5a00]! bg-coin! text-[#2a1a00]! hover:brightness-110";

/** Zuletzt verschmolzen: `n` startet das Aufblitzen auch beim zweiten Mal */
interface Merged { uid: number; name: string; tier: number; n: number }

/** Goldene Leiste neben „Welle starten“. Nach dem Verschmelzen bleibt ihr Platz belegt, damit kein zweiter Tipp die Welle startet. */
function MergeBar({ g, merge, merged }: { g: OmageddonEngine; merge: (slot: number) => void; merged: Merged | null }) {
  const slot = mergePair(g);
  if (slot === null) {
    return merged && (
      <p role="status" className="flex min-h-14 items-center justify-center gap-2 rounded-control border-2 border-coin/50 bg-coin-soft px-3 text-center text-sm font-bold text-coin lg:flex-1 short:min-h-12 short:flex-1">
        <Sparkles size={18} className="shrink-0" aria-hidden /> {merged.name}: jetzt Stufe {merged.tier}!
      </p>
    );
  }
  const w = g.weapons[slot], def = WEAPONS[w.id];
  const pic = (tier: number, size: string) => <WeaponPicture id={w.id} tier={tier} className={`h-auto max-w-full ${size}`} />;
  return (
    <Button padKey={PAD.LB} onClick={() => merge(slot)} label={`Zwei ${def.name} zu Stufe ${w.tier + 1} verschmelzen`} className={`min-h-14 px-2! py-1! shadow-card lg:flex-1 short:min-h-12 short:flex-1 ${GOLD}`}>
      <span className="flex shrink-0 items-center gap-1 rounded-control bg-[#fff8ea] px-1.5 py-1" aria-hidden>
        <span className="grid h-8 w-9 place-items-center">{pic(w.tier, "max-h-7")}</span>+<span className="grid h-8 w-9 place-items-center">{pic(w.tier, "max-h-7")}</span>
      </span>
      <span className="min-w-0 text-left leading-tight">
        <span className="block text-lg font-extrabold short:text-base">Verschmelzen</span>
        <span className="block text-xs font-bold">zu Stufe {w.tier + 1}, Schaden {def.damage[w.tier - 1]} → {def.damage[w.tier]}</span>
      </span>
    </Button>
  );
}

/** Angetippte Waffe: Werte, verschmelzen, verkaufen */
function WeaponCard({ g, slot, merge, sell }: { g: OmageddonEngine; slot: number; merge: (slot: number) => void; sell: (slot: number) => void }) {
  const w = g.weapons[slot], def = WEAPONS[w.id], last = g.weapons.length < 2, bar = g.weapons[mergePair(g) ?? slot];
  return (
    <div className="mt-3 rounded-card bg-[#fff8ea] p-3 text-[#2a1a1f] shadow-[0_4px_0_#0004]" aria-live="polite">
      <div className="flex items-center gap-3">
        <span className="grid size-16 shrink-0 place-items-center rounded-full shadow-[0_3px_0_#0004]" style={PLATES[1]}><WeaponPicture id={w.id} tier={w.tier} className="h-auto max-h-9 max-w-10" /></span>
        <div className="min-w-0 grow">
          <p className="flex flex-wrap items-center gap-x-2 font-extrabold leading-tight">{def.name}<span className={`whitespace-nowrap rounded-full px-2 text-xs font-bold leading-[1.6] ${TIER_BADGE[w.tier - 1]}`}>Stufe {w.tier}</span></p>
          <p className="mt-0.5 text-sm leading-snug">{def.text}</p>
        </div>
      </div>
      <p className="mt-2 flex flex-wrap gap-x-5 text-sm"><span><b className="text-base font-extrabold">{def.damage[w.tier - 1]}</b> Schaden</span><span><b className="text-base font-extrabold">{seconds(def.cooldown[w.tier - 1])}</b> je Angriff</span></p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {/* Das Paar aus der goldenen Leiste nicht doppelt anbieten */}
        {g.canMerge(slot) && (bar.id !== w.id || bar.tier !== w.tier) && <Button onClick={() => merge(slot)} className={`grow ${GOLD}`}><Sparkles size={16} className="shrink-0" /> Verschmelzen</Button>}
        {last ? <p className="text-sm font-semibold text-[#6d5a55]">Deine letzte Waffe kannst du nicht verkaufen.</p> : (
          <Button onClick={() => sell(slot)} className="grow border-2! border-[#cbb9a3]! bg-transparent! text-[#2a1a1f]!">Verkaufen für <Coins size={16} className="shrink-0" /> {g.sellPrice(w)}</Button>
        )}
      </div>
    </div>
  );
}

interface WeaponsProps { g: OmageddonEngine; picked: number | null; setPicked: (uid: number | null) => void; merge: (slot: number) => void; sell: (slot: number) => void; merged: Merged | null }
function Weapons({ g, picked, setPicked, merge, sell, merged }: WeaponsProps) {
  const [item, setItem] = useState<string | null>(null);
  const pick = g.weapons.findIndex((w) => w.uid === picked);
  const shown = g.items.find((x) => x.id + x.rarity === item);
  /** Liegt gerade die passende zweite auf dem Tisch? */
  const wanted = (i: number) => g.weapons[i].tier < MAX_TIER && g.offers.some((o) => o.type === "weapon" && !o.sold && o.id === g.weapons[i].id && o.tier === g.weapons[i].tier);
  return (
    <section className="min-w-0">
      <h3 className="mb-2 font-bold">Deine Waffen <span className="font-normal text-muted">{g.weapons.length} von {MAX_WEAPONS}</span></h3>
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
        {Array.from({ length: MAX_WEAPONS }, (_, i) => {
          const w = g.weapons[i];
          if (!w) return <div key={`frei-${i}`} className="grid h-20 place-items-center rounded-card border-2 border-dashed border-line text-xs text-subtle">frei</div>;
          const pair = g.canMerge(i), flash = merged?.uid === w.uid;
          return (
            <button key={flash ? `${w.uid}-${merged.n}` : w.uid} type="button" data-weapon={w.uid} onClick={() => setPicked(pick === i ? null : w.uid)} aria-expanded={pick === i} aria-label={`${WEAPONS[w.id].name}, Stufe ${w.tier}${pair ? ", lässt sich verschmelzen" : ""}`}
              className={`relative grid h-20 place-items-center rounded-card bg-[#fff8ea] px-1.5 pb-5 pt-1.5 transition hover:brightness-105 ${pair ? "ring-4 ring-coin" : wanted(i) ? "ring-3 ring-primary" : ""} ${pick === i ? "outline-3 outline-offset-4 outline-fg" : ""} ${flash ? "omageddon-merged" : ""}`}>
              <WeaponPicture id={w.id} tier={w.tier} className="h-auto max-h-11 max-w-full" />
              <span className={`absolute inset-x-0 bottom-0 rounded-b-card text-center text-xs font-extrabold leading-[1.5] ${TIER_BADGE[w.tier - 1]}`}>Stufe {w.tier}</span>
            </button>
          );
        })}
      </div>
      {pick >= 0 ? <WeaponCard g={g} slot={pick} merge={merge} sell={sell} /> : g.topTier < 2 && <p className="mt-2 text-sm text-muted">Zwei gleiche Waffen kannst du zu einer stärkeren verschmelzen.</p>}
      {g.items.length > 0 && (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            {g.items.map(({ id, rarity, count }) => (
              <button key={id + rarity} type="button" aria-pressed={item === id + rarity} aria-label={`${ITEM_BY_ID.get(id)!.name}${rarity > 1 ? `, ${RARITIES[rarity].name}` : ""}${count > 1 ? `, ${count} Stück` : ""}`} title={ITEM_BY_ID.get(id)!.name} onClick={() => setItem(item === id + rarity ? null : id + rarity)} className={`relative grid size-11 place-items-center rounded-full border-2 bg-[#fff8ea] ${item === id + rarity ? "border-coin" : RARITY_BORDER[rarity]}`}>
                <Pic src={itemIcon(id)} className="size-9" />
                {count > 1 && <span className="absolute -bottom-1 -right-1 rounded-full bg-coin px-1.5 text-xs font-extrabold text-[#2a1a00]">{count}</span>}
              </button>
            ))}
          </div>
          {shown && <div className="mt-2 text-sm"><p className="font-bold">{ITEM_BY_ID.get(shown.id)!.name}{shown.rarity > 1 && ` (${RARITIES[shown.rarity].name})`}</p><StatLines stats={itemStats(shown.id, shown.rarity)} />{ITEM_BY_ID.get(shown.id)!.effect && <p className="font-semibold text-coin">{ITEM_BY_ID.get(shown.id)!.effect}</p>}</div>}
          <Sets g={g} />
        </>
      )}
    </section>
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
    bag.current!.querySelector("section:nth-of-type(2)")?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [room]);
  return (
    <div role="dialog" aria-modal="true" aria-label={`Küchentisch nach Welle ${g.wave}`} className="absolute inset-0 scroll-pb-24 scroll-pt-6 overflow-y-auto bg-black/65 sm:p-4 short:p-0" style={SAFE_SIDES}>
      <div className="mx-auto flex min-h-full max-w-6xl items-center">
        <div className="@container w-full rounded-card border border-line-strong bg-surface-2 shadow-card">
          <div className="overflow-hidden rounded-t-card">
            <Kitchen g={g} talk={talk} extras={extras} menu={menu} />
            <Table g={g} send={send} makeRoom={makeRoom} />
          </div>
          <div className="border-t-6 border-[#5a3420] p-3 lg:px-6 lg:py-4">
            <div ref={bag} className="grid gap-4 lg:grid-cols-[12rem_1fr_19rem] lg:gap-6">
              <section className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 lg:flex-col lg:items-stretch lg:justify-start lg:gap-3">
                <p className="flex items-center gap-2 text-2xl font-extrabold text-coin lg:text-3xl"><Pic src={TABLE.purse} className="w-10 lg:w-13" /><span className="sr-only">Münzen:</span>{g.coins}</p>
                <Button padKey={PAD.Y} onClick={() => send(Cmd.Reroll)} disabled={g.coins < g.rerollPrice} className="text-sm"><RefreshCw size={16} /> Neu auftischen ({g.rerollPrice || "gratis"})</Button>
                {extras.length > 0 && <p className="w-full text-xs text-muted lg:hidden short:block">{extras.join(", ")}</p>}
              </section>
              <Weapons g={g} picked={picked} setPicked={setPicked} merge={merge} sell={(slot) => { send(Cmd.Sell + slot); setPicked(null); }} merged={merged} />
              <StatList g={g} />
            </div>
            {next.room !== g.waveDef(g.wave).room && (g.visit || !talk.aboutRoom) && <p className="mt-3 text-center text-sm text-muted">Weiter geht es {ROOMS[next.room].where}. {ROOMS[next.room].hint}</p>}
          </div>
          {/* Bleibt immer im Bild: verschmelzen und weiter */}
          <div className="sticky bottom-0 z-2 flex flex-col gap-2 border-t sm:-bottom-4 sm:rounded-b-card short:bottom-0 short:rounded-none border-line-strong bg-surface-2 p-2.5 lg:flex-row lg:px-6 short:flex-row short:p-1.5">
            <MergeBar g={g} merge={merge} merged={merged} />
            <Button primary padDefault padKey={PAD.X} onClick={() => send(Cmd.NextWave)} className="min-h-12 text-lg lg:flex-1 short:flex-1 short:text-base"><Play size={20} /> Welle {g.wave + 1} starten{next.boss && ` (${veil(ENEMIES[next.boss].name, stage)})`}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
