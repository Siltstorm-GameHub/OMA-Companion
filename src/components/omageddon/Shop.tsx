"use client";
// ============================================
// OMAgeddon — Laden am Küchentisch
// ============================================
// Auf dem Handy sind die Angebote schmale Zeilen, damit eigene Waffen und Werte ohne langes Scrollen zu sehen sind.

import { useState, type ReactNode } from "react";
import { Coins, Lock, LockOpen, Play, RefreshCw } from "lucide-react";
import { ENEMIES, ITEM_BY_ID, MAX_WEAPONS, ROOMS, STAT_INFO, WEAPONS, type StatKey } from "@/lib/omageddon/data";
import { Cmd, type Offer, type OmageddonEngine } from "@/lib/omageddon/engine";
import { Button, ItemIcon, Panel, StatLines, weaponFacts, WeaponPicture } from "./ui";

const TIER_STYLE = ["border-line-strong", "border-primary", "border-coin"];
type Send = (cmd: number) => void;

function OfferCard({ o, i, g, send }: { o: Offer; i: number; g: OmageddonEngine; send: Send }) {
  const item = o.type === "item" ? ITEM_BY_ID.get(o.id)! : null;
  const name = o.type === "weapon" ? WEAPONS[o.id].name : item!.name;
  const full = o.type === "weapon" && !g.canBuy(i) && o.price <= g.coins && !o.sold;
  return (
    <div className={`grid grid-cols-[auto_1fr_auto] items-center gap-x-3 rounded-card border-2 bg-surface-2 p-2 sm:flex sm:flex-col sm:items-stretch sm:p-3 short:p-2 ${o.type === "weapon" ? TIER_STYLE[o.tier - 1] : "border-line"} ${o.sold ? "invisible" : ""}`}>
      <div className="contents sm:mb-2 sm:flex sm:items-center sm:gap-3 short:mb-1 short:gap-2">
        <span className="row-span-2 grid w-12 place-items-center sm:w-auto">
          {o.type === "weapon" ? <WeaponPicture id={o.id} tier={o.tier} className="h-auto max-h-12 max-w-12 sm:h-12 sm:max-w-none short:h-auto short:max-h-9 short:max-w-10" /> : <span className="grid size-11 shrink-0 place-items-center rounded-control bg-coin-soft text-coin sm:size-12 short:size-9"><ItemIcon id={o.id} size={26} /></span>}
        </span>
        <div className="min-w-0 self-end sm:self-auto">
          <p className="font-bold leading-tight short:text-sm">{name}</p>
          <p className="hidden text-xs text-muted sm:block short:hidden">{o.type === "weapon" ? `Waffe, Stufe ${o.tier}` : "Gegenstand"}</p>
        </div>
      </div>
      <div className="col-start-2 row-start-2 min-w-0 self-start text-xs sm:mb-3 sm:grow sm:self-auto sm:text-sm short:mb-2 short:text-xs">
        {o.type === "weapon" ? <p className="text-muted"><span className="sm:hidden short:inline">Stufe {o.tier}: </span>{weaponFacts(o.id, o.tier)}. <span className="hidden sm:inline short:hidden">{WEAPONS[o.id].text}</span></p> : (
          <>
            <StatLines stats={item!.stats} />
            {item!.effect && <p className="mt-0.5 font-semibold text-coin sm:mt-1">{item!.effect}</p>}
          </>
        )}
      </div>
      <div className="col-start-3 row-span-2 row-start-1 flex flex-col gap-1.5 sm:flex-row sm:gap-2">
        <Button onClick={() => send(Cmd.Buy + i)} disabled={!g.canBuy(i)} primary padDefault={i === 0} label={`${name} kaufen für ${o.price} Münzen`} className="min-w-20 grow short:min-w-0">
          {full ? "Voll" : <><Coins size={16} /> {o.price}</>}
        </Button>
        <Button onClick={() => send(Cmd.Lock + i)} pressed={o.locked} label={`${name} für den nächsten Laden festhalten`} className={o.locked ? "border-coin! bg-coin-soft! text-coin!" : "text-muted!"}>
          {o.locked ? <Lock size={16} /> : <LockOpen size={16} />}
        </Button>
      </div>
    </div>
  );
}

/** Werteliste; antippen erklärt den Wert */
function StatList({ g }: { g: OmageddonEngine }) {
  const [open, setOpen] = useState<StatKey | null>(null);
  return (
    <>
      <div className="grid grid-cols-2 gap-x-4 text-sm">
        {(Object.keys(STAT_INFO) as StatKey[]).map((k) => (
          <button key={k} type="button" aria-pressed={open === k} onClick={() => setOpen(open === k ? null : k)} className={`flex min-h-8 items-center justify-between gap-2 rounded px-1 text-left ${open === k ? "bg-primary-soft" : "hover:bg-surface-3"}`}>
            <span className="text-muted">{STAT_INFO[k].label}</span><span className={`font-bold ${g.stats[k] < 0 ? "text-danger" : ""}`}>{g.stats[k]}{STAT_INFO[k].unit}</span>
          </button>
        ))}
      </div>
      <p className="mt-1 min-h-10 px-1 text-sm text-muted" aria-live="polite">{open ? <><b className="text-fg">{STAT_INFO[open].label}:</b> {STAT_INFO[open].help}</> : "Tipp einen Wert an, um zu sehen, was er bewirkt."}</p>
    </>
  );
}

export function Shop({ g, send, menu }: { g: OmageddonEngine; send: Send; menu: ReactNode }) {
  const { leftover, pension, interest } = g.waveReport;
  const [picked, setPicked] = useState<number | null>(null);
  const [item, setItem] = useState<string | null>(null);
  const next = g.waveDef(g.wave + 1);
  const pick = picked !== null && g.weapons[picked] ? picked : null;
  const shown = item ? ITEM_BY_ID.get(item)! : null;
  const extras = [leftover > 0 && `Liegen geblieben: +${leftover} (die Hälfte)`, pension > 0 && `Rente: +${pension}`, interest > 0 && `Zinsen: +${interest}`].filter(Boolean);
  return (
    <Panel title={`Welle ${g.wave} geschafft!`} mood="normal" hero={g.hero} wide action={menu}>
      <div className="-mt-2 mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 sm:mb-4 short:mb-2">
        <p className="text-sm text-muted"><span className="hidden sm:inline short:hidden">Am Küchentisch hat das Kaffeekränzchen etwas für dich dabei. </span>{extras.length > 0 && `${extras.join(". ")}.`}</p>
        <div className="flex grow items-center justify-between gap-3 sm:grow-0">
          <span className="flex items-center gap-1.5 text-2xl font-extrabold text-coin"><Coins size={24} /> {g.coins}</span>
          <Button onClick={() => send(Cmd.Reroll)} disabled={g.coins < g.rerollPrice}><RefreshCw size={16} /> Neu mischen ({g.rerollPrice || "gratis"})</Button>
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 sm:gap-3 lg:grid-cols-4 short:grid-cols-4 short:gap-2">
        {g.offers.map((o, i) => <OfferCard key={`${g.wave}-${i}`} o={o} i={i} g={g} send={send} />)}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <section>
          <h3 className="mb-2 font-bold">Deine Waffen ({g.weapons.length} von {MAX_WEAPONS})</h3>
          <div className="grid grid-cols-6 gap-2">
            {Array.from({ length: MAX_WEAPONS }, (_, i) => {
              const w = g.weapons[i];
              return w ? (
                <button key={i} type="button" onClick={() => setPicked(pick === i ? null : i)} aria-pressed={pick === i} aria-label={`${WEAPONS[w.id].name}, Stufe ${w.tier}`}
                  className={`relative grid aspect-square place-items-center rounded-control border-2 ${TIER_STYLE[w.tier - 1]} ${pick === i ? "bg-primary-soft" : "bg-surface-2"}`}>
                  <WeaponPicture id={w.id} tier={w.tier} className="h-auto max-h-10 max-w-full" />
                  <span className="absolute bottom-0 right-1 text-xs font-bold text-muted">{w.tier}</span>
                  {g.canMerge(i) && <span className="absolute -right-1 -top-1 size-3 rounded-full bg-primary" aria-hidden />}
                </button>
              ) : <div key={i} className="aspect-square rounded-control border-2 border-dashed border-line" />;
            })}
          </div>
          <div className="mt-2 flex min-h-12 flex-wrap items-center gap-2 text-sm text-muted">
            {pick === null ? <>Waffe antippen, um sie zu verschmelzen oder zu verkaufen. Zwei gleiche ergeben eine stärkere.</> : (
              <>
                <span className="grow">{WEAPONS[g.weapons[pick].id].name}, Stufe {g.weapons[pick].tier}: {weaponFacts(g.weapons[pick].id, g.weapons[pick].tier)}</span>
                <Button onClick={() => { send(Cmd.Merge + pick); setPicked(null); }} disabled={!g.canMerge(pick)}>Verschmelzen</Button>
                <Button onClick={() => { send(Cmd.Sell + pick); setPicked(null); }} disabled={g.weapons.length < 2}>Verkaufen (+{g.sellPrice(g.weapons[pick])})</Button>
              </>
            )}
          </div>
          {g.items.length > 0 && (
            <>
              <div className="mt-2 flex flex-wrap gap-2">
                {g.items.map(({ id, count }) => (
                  <button key={id} type="button" aria-pressed={item === id} onClick={() => setItem(item === id ? null : id)} className={`flex min-h-8 items-center gap-1 rounded-control border bg-coin-soft px-2 text-sm text-coin ${item === id ? "border-coin" : "border-transparent"}`}><ItemIcon id={id} size={16} /> {ITEM_BY_ID.get(id)!.name}{count > 1 && ` ×${count}`}</button>
                ))}
              </div>
              {shown && <div className="mt-2 text-sm"><StatLines stats={shown.stats} />{shown.effect && <p className="font-semibold text-coin">{shown.effect}</p>}</div>}
            </>
          )}
        </section>
        <section>
          <h3 className="mb-2 font-bold">Deine Werte</h3>
          <StatList g={g} />
        </section>
      </div>
      {next.room !== g.waveDef(g.wave).room && <p className="mt-3 text-center text-sm text-muted">Weiter geht es {ROOMS[next.room].where}. {ROOMS[next.room].hint}</p>}
      <Button primary onClick={() => send(Cmd.NextWave)} className="sticky bottom-3 mt-3 w-full text-lg shadow-card short:bottom-1 short:text-base"><Play size={20} /> Welle {g.wave + 1} starten{next.boss && ` (${ENEMIES[next.boss].name})`}</Button>
    </Panel>
  );
}
