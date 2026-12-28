"use client";
// ============================================
// OMAgeddon — Kodex: Gegner, Figuren, Ausrüstung und Spielwissen, erklärt von jemandem, den noch niemand kennt
// ============================================
// Breite Bildschirme: links die Übersicht, rechts der gewählte Eintrag. Schmale: erst die Übersicht, dann der Eintrag allein.
// Inhalte und was davon bekannt ist: lib/omageddon/codex.ts. Wer erklärt: lib/omageddon/ally-stage.ts.

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  Armchair, ArrowLeft, ArrowRight, Blocks, CalendarDays, Coins, Combine, Crosshair, Crown, Gem, Gauge, HelpCircle, Infinity as InfinityIcon, Layers, LayoutGrid, Lightbulb, Lock, MapPin, PiggyBank, Skull, Undo2, Users, X, type LucideIcon,
} from "lucide-react";
import { NO_NAME } from "@/lib/omageddon/ally-stage";
import { codex, CODEX_INTRO, CODEX_PARTS, isUnread, loadRead, profile, PROFILE_MAX, saveRead, type CodexEntry, type CodexPart } from "@/lib/omageddon/codex";
import { HEROES, ITEM_BY_ID, itemStats, RARITIES, setOf, SETS, STAT_INFO, WEAPONS, type EnemyKind, type HeroId, type Rarity, type StatKey, type WeaponId } from "@/lib/omageddon/data";
import { UNLOCKS, type Progress } from "@/lib/omageddon/unlocks";
import { ALLY_WAVES } from "./ally";
import { itemIcon } from "./items";
import { heroIcon, spriteIcon, weaponIcon } from "./sprites";
import { Button, HIDDEN, SAFE_SIDES, signed, statText, UnlockProgress, useAllyStage, useHeroTexts } from "./ui";

const TOPIC_ICON: Record<string, LucideIcon> = {
  laufen: Crosshair, muenzen: Coins, wochenlauf: CalendarDays, kurven: Undo2, tisch: Armchair, verschmelzen: Combine, liegen: PiggyBank, seltenheit: Gem,
  sets: Layers, raeume: Blocks, gast: Users, endgegner: Skull, stufen: Gauge, anfuehrer: Crown, endlos: InfinityIcon,
};

/** Bild eines Eintrags; Unbekanntes und Gesperrtes nur als Umriss */
export function CodexPicture({ e, className }: { e: Pick<CodexEntry, "part" | "id" | "known" | "gear">; className: string }) {
  if (e.part === "wissen") {
    const Icon = e.known ? TOPIC_ICON[e.id] ?? HelpCircle : HelpCircle;
    return <span className={`grid place-items-center ${className}`}><Icon className={`size-3/5 ${e.known ? "text-primary" : "text-subtle"}`} aria-hidden /></span>;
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
function Explainer({ part }: { part: CodexPart }) {
  const stage = useAllyStage(), secret = stage === "geheim";
  return (
    <div className="mb-3 flex items-end gap-2">
      <div className="relative shrink-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={stage === "echt" ? ALLY_WAVES : spriteIcon("helfi")} alt="" draggable={false} className={`h-14 w-auto motion-safe:animate-[oma-wippen_4s_ease-in-out_infinite] short:h-11 ${secret ? HIDDEN : ""}`} />
        {secret && <span aria-hidden className="absolute inset-0 grid place-items-center text-xl font-extrabold text-canvas">?</span>}
      </div>
      <p className="mb-1.5 min-w-0 rounded-card rounded-bl-none bg-fg px-3 py-1.5 text-sm font-semibold leading-snug text-canvas" aria-live="polite">
        <b className="mr-1 text-[#0f766e]">{secret ? NO_NAME : "ALLY"}:</b>{CODEX_INTRO[stage][part]}
      </p>
    </div>
  );
}

const Badge = () => <span className="rounded-full bg-coin px-2 py-0.5 text-xs font-extrabold text-canvas">Neu</span>;
const subtitle = (e: CodexEntry): string => e.part === "gegner" ? `${e.boss ? "Endgegner, " : ""}${e.beaten ? `${e.beaten.toLocaleString("de-DE")}-mal besiegt` : e.boss ? "getroffen" : "schon getroffen"}`.replace(/^s/, "S")
  : e.part === "figuren" ? "Figur" : e.gear === "waffe" ? "Waffe" : e.gear === "gegenstand" ? "Gegenstand" : e.gear === "set" ? "Set aus drei Gegenständen" : "Spielwissen";

/** Leben, Tempo und Schaden im Vergleich zu den anderen */
function Profile({ kind }: { kind: EnemyKind }) {
  return (
    <dl className="grid grid-cols-3 gap-3 text-xs">
      {profile(kind).map(({ label, value }) => (
        <div key={label}>
          <dt className="mb-1 font-semibold text-muted">{label}</dt>
          <dd className="flex gap-0.5"><span className="sr-only">{value} von {PROFILE_MAX}</span>{Array.from({ length: PROFILE_MAX }, (_, i) => <span key={i} aria-hidden className={`h-2 grow rounded-sm ${i < value ? "bg-primary" : "bg-canvas"}`} />)}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Werte nebeneinander: Stufen einer Waffe oder Seltenheiten eines Gegenstands */
function Table({ head, rows }: { head: string[]; rows: [string, string[]][] }) {
  return (
    <table className="w-full text-sm tabular-nums short:text-xs">
      <thead><tr className="text-xs text-muted"><td />{head.map((h) => <th key={h} scope="col" className="pb-1 pl-2 text-right font-semibold leading-tight">{h}</th>)}</tr></thead>
      <tbody>{rows.map(([name, cells]) => <tr key={name} className="border-t border-line"><th scope="row" className="py-1 text-left font-normal text-muted">{name}</th>{cells.map((c, i) => <td key={i} className={`py-1 pl-2 text-right font-bold ${c.startsWith("-") ? "text-danger" : ""}`}>{c}</td>)}</tr>)}</tbody>
    </table>
  );
}

const TIERS = [0, 1, 2] as const, RARITY_IDS = Object.keys(RARITIES).map(Number) as Rarity[];
function GearFacts({ e, all, onPick }: { e: CodexEntry; all: CodexEntry[]; onPick: (key: string) => void }) {
  const link = (gear: string, id: string, extra?: string) => {
    const to = all.find((x) => x.gear === gear && x.id === id)!;
    return (
      <button key={id} type="button" onClick={() => onPick(to.key)} className="flex min-h-11 w-full items-center gap-2 rounded-control border border-line-strong bg-surface-3 px-2 py-1 text-left text-sm font-semibold hover:border-primary">
        <CodexPicture e={to} className="size-9 shrink-0" /><span className="min-w-0 grow leading-tight">{to.name}{extra && <span className="block text-xs font-normal text-muted">{extra}</span>}</span>{to.known ? null : <Lock size={14} className="shrink-0 text-muted" aria-label="Noch gesperrt" />}
      </button>
    );
  };
  if (e.gear === "waffe") {
    const w = WEAPONS[e.id as WeaponId];
    const more: [string, readonly number[] | undefined][] = [["Trifft hintereinander", w.pierce], ["Größe der Explosion", w.radius], ["Kleine Knäuel", w.split]];
    return (
      <Table head={TIERS.map((t) => `Stufe ${t + 1}`)} rows={[
        ["Schaden", TIERS.map((t) => `${w.damage[t]}`)],
        ["Greift an alle", TIERS.map((t) => `${(w.cooldown[t] / 60).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}\u00a0s`)],
        ["Reichweite", TIERS.map(() => `${w.range}`)],
        ...more.flatMap(([name, v]): [string, string[]][] => (v ? [[name, v.map(String)]] : [])),
      ]} />
    );
  }
  if (e.gear === "gegenstand") {
    const set = setOf(e.id), by = RARITY_IDS.map((r) => itemStats(e.id, r));
    return (
      <>
        <Table head={RARITY_IDS.map((r) => RARITIES[r].name)} rows={(Object.keys(ITEM_BY_ID.get(e.id)!.stats) as StatKey[]).map((k) => [STAT_INFO[k].label, by.map((s) => signed(s[k]!, STAT_INFO[k].unit))])} />
        {set && <div>{link("set", set.id, "Gehört zu diesem Set")}</div>}
      </>
    );
  }
  const set = SETS.find((s) => s.id === e.id)!;
  return <div className="grid gap-1.5">{set.items.map((id) => link("gegenstand", id))}</div>;
}

const Line = ({ Icon, children, className = "" }: { Icon: LucideIcon; children: ReactNode; className?: string }) => <p className={`flex gap-2 ${className}`}><Icon size={18} className="mt-0.5 shrink-0" aria-hidden /><span className="min-w-0">{children}</span></p>;

function Detail({ e, all, fresh, progress, onPick }: { e: CodexEntry; all: CodexEntry[]; fresh: boolean; progress: Progress; onPick: (key: string) => void }) {
  const who = useAllyStage() === "geheim" ? NO_NAME : "ALLY", lock = e.known && !e.task ? undefined : UNLOCKS.find((u) => u.id === e.id && (e.part === "figuren" || !!e.gear));
  const stats = e.known && e.part === "figuren" ? statText(HEROES[e.id as HeroId].stats) : "", set = e.gear === "set" ? SETS.find((s) => s.id === e.id)! : null;
  return (
    <article className="space-y-3 short:space-y-2 short:text-sm" aria-live="polite">
      <div className="flex items-center gap-4 short:gap-3">
        <CodexPicture e={e} className="size-24 shrink-0 split:size-28 short:size-16" />
        <div className="min-w-0">
          <h3 className="text-2xl font-extrabold leading-tight hyphens-auto [overflow-wrap:anywhere] short:text-lg">{e.name}</h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm font-semibold text-muted">{e.known ? subtitle(e) : e.gear ? "Noch gesperrt" : "Noch unbekannt"}{fresh && <Badge />}</p>
        </div>
      </div>
      {e.known && e.part === "gegner" && <Profile kind={e.id as EnemyKind} />}
      {set ? (
        <ul className="space-y-1"><li><b>Zwei Teile:</b> {statText(set.bonus)}</li><li><b>Alle drei:</b> <span className="text-coin">{set.effect}</span></li></ul>
      ) : e.known && e.text ? <p className={e.gear === "gegenstand" ? "text-coin" : ""}>{e.text}</p> : null}
      {!e.known && (lock ? <div><Line Icon={Lock}>{e.text}</Line><UnlockProgress u={lock} p={progress} /></div> : <Line Icon={HelpCircle}>{e.text}</Line>)}
      {stats && <p className="text-sm text-muted">{stats}</p>}
      {e.tip && <Line Icon={Lightbulb} className="rounded-control bg-primary-soft px-3 py-2 text-primary-fg"><b>Tipp:</b> {e.tip}</Line>}
      {e.known && e.gear && <GearFacts e={e} all={all} onPick={onPick} />}
      {e.found && <Line Icon={MapPin} className="text-sm text-muted">Kommt vor: {e.found}</Line>}
      {e.task && lock && <div className="text-sm"><Line Icon={Lock}><b>Noch nicht spielbar:</b> {e.task}</Line><UnlockProgress u={lock} p={progress} /></div>}
      {e.note && <p className="text-sm text-muted"><b>{who}:</b> „{e.note}“</p>}
    </article>
  );
}

function groups(list: CodexEntry[], part: CodexPart, isNew: (e: CodexEntry) => boolean): { name: string; list: CodexEntry[] }[] {
  const rest = list.filter((e) => !isNew(e)), known = rest.filter((e) => e.known);
  // Gesperrte Ausrüstung bleibt hinten in ihrer Gruppe
  const gear = (kind: string) => rest.filter((e) => e.gear === kind).sort((a, b) => Number(b.known) - Number(a.known));
  return [
    { name: "Neu", list: list.filter(isNew) },
    ...(part === "ausruestung" ? [{ name: "Waffen", list: gear("waffe") }, { name: "Gegenstände", list: gear("gegenstand") }, { name: "Sets", list: gear("set") }]
      : [{ name: CODEX_PARTS.find((p) => p.id === part)!.name, list: known.filter((e) => !e.boss) }, { name: "Endgegner", list: known.filter((e) => e.boss) }, { name: "Noch unbekannt", list: rest.filter((e) => !e.known) }]),
  ].filter((g) => g.list.length > 0);
}

/** Wie die Variante `split` in globals.css */
const WIDE = "(min-width: 1024px), (max-height: 500px) and (orientation: landscape)";
const useWide = () => useSyncExternalStore((on) => { const m = window.matchMedia(WIDE); m.addEventListener("change", on); return () => m.removeEventListener("change", on); }, () => window.matchMedia(WIDE).matches, () => false);

/** `fromRun`: Einträge aus dem Lauf gerade eben, sie sind auf jeden Fall neu */
export function Codex({ userId, progress, hero, fromRun = [], start, onClose }: { /** Gleich diesen Eintrag zeigen */ start?: string; userId: string; progress: Progress; hero: HeroId; fromRun?: string[]; onClose: () => void }) {
  const stage = useAllyStage(), all = codex(progress, stage, useHeroTexts()), known = all.filter((e) => e.known), wide = useWide();
  const [read] = useState(() => loadRead(localStorage, userId));
  const isNew = (e: CodexEntry) => e.known && (fromRun.includes(e.key) || isUnread(e, read));
  const [part, setPart] = useState<CodexPart>(() => (all.find((e) => e.key === start) ?? all.find(isNew))?.part ?? "gegner");
  /** Auf breiten Bildschirmen steht ohne Wahl der erste Eintrag da, auf schmalen die Übersicht */
  const [picked, setPicked] = useState<string | null>(start ?? null);
  const list = useRef<HTMLDivElement>(null), detail = useRef<HTMLDivElement>(null), back = useRef<HTMLDivElement>(null);
  const close = () => { saveRead(localStorage, userId, [...new Set([...(read ?? []), ...known.map((e) => e.key)])]); onClose(); };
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
  return (
    <div role="dialog" aria-modal="true" aria-label="Kodex" className="absolute inset-0 bg-black/65 py-2 sm:py-6 short:py-2" style={SAFE_SIDES}>
      <div className="mx-auto flex h-full max-w-5xl flex-col rounded-card border border-line-strong bg-surface shadow-card">
        <header className="shrink-0 border-b border-line p-3 pb-3 sm:px-6 short:flex short:items-center short:gap-3 short:px-3 short:py-2">
          <div className="flex items-center gap-3 short:contents">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={heroIcon("normal", hero)} alt="" className="h-11 w-auto short:hidden" />
            <h2 className="min-w-0 grow text-2xl font-extrabold short:grow-0 short:text-base short:leading-tight">Kodex <span className="whitespace-nowrap text-base font-semibold text-muted short:block short:text-xs">{known.length} von {all.length}</span></h2>
            <Button padBack={!alone} onClick={close} label="Kodex schließen" className="short:order-last"><X size={18} /></Button>
          </div>
          <div role="group" aria-label="Teil des Kodex" className="mt-3 grid grid-cols-4 gap-1.5 sm:gap-2 short:mt-0 short:grow">
            {CODEX_PARTS.map((p) => {
              const mine = all.filter((e) => e.part === p.id), active = p.id === part;
              return (
                <button key={p.id} type="button" aria-pressed={active} data-pad-default={active ? "" : undefined} onClick={() => { setPart(p.id); setPicked(null); list.current?.scrollTo(0, 0); }}
                  className={`relative min-h-12 rounded-control border-2 px-0.5 py-1 text-xs font-bold leading-tight transition sm:text-base short:min-h-11 short:text-sm ${active ? "border-primary bg-primary-soft" : "border-line bg-surface-2 hover:border-line-strong"}`}>
                  {p.name}<span className="block text-xs font-semibold text-muted">{mine.filter((e) => e.known).length} von {mine.length}</span>
                  {mine.some(isNew) && <span className="absolute -right-1 -top-1 size-3.5 rounded-full border-2 border-surface bg-coin"><span className="sr-only">Neue Einträge</span></span>}
                </button>
              );
            })}
          </div>
        </header>
        <div className="flex min-h-0 grow">
          <div ref={list} className={`min-w-0 grow basis-0 overflow-y-auto p-3 sm:p-5 short:p-3 ${alone ? "hidden" : ""}`}>
            <Explainer part={part} />
            {shown.map((g) => (
              <section key={g.name} className="mb-4 last:mb-0">
                <h3 className={`mb-1.5 text-sm font-bold ${g.name === "Neu" ? "text-coin" : ""}`}>{g.name}</h3>
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(5.75rem,1fr))] gap-2 low:grid-cols-5">
                  {g.list.map((e) => {
                    const active = wide && e === current;
                    return (
                      <li key={e.key}>
                        <button type="button" data-key={e.key} aria-pressed={wide ? active : undefined} onClick={() => setPicked(e.key)}
                          className={`flex h-full w-full flex-col items-center gap-1 rounded-control border-2 px-1 py-1.5 text-xs font-semibold leading-tight ${active ? "border-primary bg-primary-soft" : `bg-surface-2 hover:border-line-strong ${isNew(e) ? "border-coin" : e.known && e.boss ? "border-danger/50" : "border-line"}`}`}>
                          <CodexPicture e={e} className="size-13 shrink-0 short:size-11" />
                          <span className={`max-w-full hyphens-auto [overflow-wrap:anywhere] ${e.known ? "" : "text-muted"}`}>{e.name}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
          {(wide || alone) && (
            <div className="flex min-w-0 grow basis-0 flex-col split:border-l split:border-line">
              <div ref={detail} className="min-h-0 grow overflow-y-auto p-4 sm:p-5 short:p-3"><Detail e={current} all={all} fresh={isNew(current)} progress={progress} onPick={follow} /></div>
              {alone && (
                <div ref={back} className="flex shrink-0 gap-2 border-t border-line p-3">
                  <Button onClick={toList} padBack className="grow"><LayoutGrid size={18} /> Übersicht</Button>
                  <Button onClick={() => setPicked(flat[at - 1].key)} disabled={at === 0} label="Voriger Eintrag"><ArrowLeft size={18} /></Button>
                  <Button onClick={() => setPicked(flat[at + 1].key)} disabled={at === flat.length - 1} label="Nächster Eintrag"><ArrowRight size={18} /></Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
