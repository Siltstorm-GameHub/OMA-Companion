// ============================================
// OMAgeddon — gemeinsame Bausteine der Oberfläche
// ============================================

import type { ReactNode } from "react";
import {
  Accessibility, BadgeCheck, BriefcaseMedical, Coffee, Ear, Footprints, Glasses, Grid3x3, HeartPulse, Lock, PiggyBank, Search, Shirt, Sofa, Soup,
  Sprout, Sticker, ThermometerSun, UtensilsCrossed, Wallet, Wind, Wine, type LucideIcon,
} from "lucide-react";
import { DANGERS, ITEM_BY_ID, STAT_INFO, WEAPONS, type HeroId, type StatKey, type Stats, type WeaponId } from "@/lib/omageddon/data";
import { isDone, unlockCount, unlockName, type Progress, type Unlock } from "@/lib/omageddon/unlocks";
import { heroIcon, weaponIcon, type Mood } from "./sprites";

const ITEM_ICONS: Record<string, LucideIcon> = {
  suppe: Soup, strickjacke: Shirt, kaffee: Coffee, eierlikoer: Wine, lesebrille: Glasses, salbe: BriefcaseMedical, struempfe: Footprints,
  hoergeraet: Ear, rente: Wallet, rollator: Accessibility, haftcreme: Sticker, kreuzwort: Grid3x3,
  kittel: UtensilsCrossed, sparschwein: PiggyBank, lupe: Search, dauerwelle: Wind, kissen: Sofa, gartenzwerg: Sprout, heizdecke: ThermometerSun,
};

export function ItemIcon({ id, size }: { id: string; size: number }) {
  const Icon = ITEM_ICONS[id] ?? HeartPulse;
  return <Icon size={size} />;
}

const KIND_LABEL = { weapon: "Waffe", item: "Gegenstand", hero: "Figur" };

/** Bild von Waffe, Gegenstand oder Figur; gesperrt nur als Umriss */
export function UnlockPicture({ u, locked, className }: { u: Pick<Unlock, "id" | "kind">; locked?: boolean; className: string }) {
  const dim = locked ? "opacity-45 brightness-0 invert" : "";
  if (u.kind === "item") return <span className={`grid place-items-center text-coin ${dim} ${className}`}><ItemIcon id={u.id} size={28} /></span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={u.kind === "hero" ? heroIcon("normal", u.id as HeroId) : weaponIcon(u.id as WeaponId)} alt="" draggable={false} className={`object-contain ${dim} ${className}`} />;
}

/** Eine Freischaltung mit Aufgabe und Fortschritt */
export function UnlockRow({ u, p }: { u: Unlock; p: Progress }) {
  const done = isDone(u, p), value = Math.min(u.goal, u.value(p));
  const item = u.kind === "item" ? ITEM_BY_ID.get(u.id)! : null;
  return (
    <li className={`flex items-center gap-3 rounded-card border p-3 ${done ? "border-primary/50 bg-primary-soft" : "border-line bg-surface-2"}`}>
      <UnlockPicture u={u} locked={!done} className="size-14 shrink-0" />
      <div className="min-w-0 grow">
        <p className="flex items-center gap-1.5 font-bold">{done ? <BadgeCheck size={16} className="shrink-0 text-primary" /> : <Lock size={14} className="shrink-0 text-muted" />}{unlockName(u)}<span className="text-xs font-normal text-muted">{KIND_LABEL[u.kind]}</span></p>
        {done && item ? <p className="text-sm text-muted">{statText(item.stats)}{item.effect && <span className="block text-coin">{item.effect}</span>}</p> : <p className="text-sm text-muted">{u.task}</p>}
        {!done && (
          <div className="mt-1.5 flex items-center gap-2">
            <div className="h-2 grow overflow-hidden rounded-full bg-canvas"><div className="h-full rounded-full bg-primary" style={{ width: `${(value / u.goal) * 100}%` }} /></div>
            <span className="text-xs tabular-nums text-muted">{unlockCount(u, p)}</span>
          </div>
        )}
      </div>
    </li>
  );
}

export const signed = (v: number, unit: string) => `${v > 0 ? "+" : ""}${v}${unit}`;
export const statText = (stats: Partial<Stats>): string => (Object.entries(stats) as [StatKey, number][]).map(([k, v]) => `${signed(v, STAT_INFO[k].unit)} ${STAT_INFO[k].label}`).join(", ");

/** Punktefaktor einer Stufe als Text: „×1,3“ */
export const scoreFactor = (danger: number): string => `×${DANGERS[danger - 1].score.toLocaleString("de-DE")}`;

interface ButtonProps {
  children: ReactNode; onClick: () => void; primary?: boolean; disabled?: boolean; className?: string; label?: string; pressed?: boolean;
  /** Controller: hier beginnt die Auswahl */
  padDefault?: boolean;
  /** Controller: B löst diesen Knopf aus */
  padBack?: boolean;
}
export function Button({ children, onClick, primary, disabled, className = "", label, pressed, padDefault, padBack }: ButtonProps) {
  return (
    <button
      type="button" onClick={onClick} disabled={disabled} aria-label={label} title={label} aria-pressed={pressed} data-pad-default={padDefault ? "" : undefined} data-pad-back={padBack ? "" : undefined}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 py-2 font-bold transition active:translate-y-px disabled:opacity-40 ${primary ? "bg-primary text-primary-ink hover:bg-primary-hover" : "border border-line-strong bg-surface-3 text-fg hover:border-primary"} ${className}`}
    >
      {children}
    </button>
  );
}

/** Abstand zu Kerbe und runden Ecken, wichtig im Querformat */
export const SAFE_SIDES = { paddingLeft: "max(0.75rem, env(safe-area-inset-left))", paddingRight: "max(0.75rem, env(safe-area-inset-right))" };

/** `action`: Knopf rechts in der Titelzeile */
export function Panel({ title, mood, hero = "oma", children, wide, action }: { title: string; mood: Mood; hero?: HeroId; children: ReactNode; wide?: boolean; action?: ReactNode }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="absolute inset-0 scroll-pb-28 scroll-pt-6 overflow-y-auto bg-black/65 p-2 sm:p-6 short:p-2" style={SAFE_SIDES}>
      <div className={`mx-auto flex min-h-full items-center ${wide ? "max-w-5xl" : "max-w-xl"}`}>
        <div className="w-full rounded-card border border-line-strong bg-surface p-4 shadow-card sm:p-6 short:p-3">
          <div className="mb-3 flex items-center gap-3 sm:mb-4 short:mb-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={heroIcon(mood, hero)} alt="" className="h-11 w-auto sm:h-14 short:h-9" />
            <h2 className="min-w-0 grow text-2xl font-extrabold short:text-xl">{title}</h2>
            {action}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

export function StatLines({ stats }: { stats: Partial<Stats> }) {
  return (
    <ul className="flex flex-wrap gap-x-3 sm:block sm:space-y-0.5">
      {(Object.entries(stats) as [StatKey, number][]).map(([k, v]) => (
        <li key={k} className={v > 0 ? "text-success" : "text-danger"}>{signed(v, STAT_INFO[k].unit)} <span className="text-muted">{STAT_INFO[k].label}</span></li>
      ))}
    </ul>
  );
}

export function WeaponPicture({ id, tier = 1, className = "h-14" }: { id: WeaponId; tier?: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={weaponIcon(id, tier)} alt="" className={`w-auto ${className}`} draggable={false} />;
}

export function weaponFacts(id: WeaponId, tier: number): string {
  const w = WEAPONS[id];
  return `${w.damage[tier - 1]} Schaden, alle ${(w.cooldown[tier - 1] / 60).toFixed(1).replace(".", ",")} s`;
}
