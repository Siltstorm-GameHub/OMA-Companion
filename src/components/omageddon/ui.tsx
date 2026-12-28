// ============================================
// OMAgeddon — gemeinsame Bausteine der Oberfläche
// ============================================

import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import { Crosshair, Footprints, Heart, HeartPulse, Lock, Magnet, PiggyBank, Shield, Swords, Target, Zap, type LucideIcon } from "lucide-react";
import { useGamepadName } from "@/components/blocks/gamepad";
import type { AllyStage } from "@/lib/omageddon/ally-stage";
import type { HeroTexts } from "@/lib/omageddon/hero-texts";
import { DANGERS, STAT_INFO, WEAPONS, type HeroId, type StatKey, type Stats, type WeaponId } from "@/lib/omageddon/data";
import type { OmageddonEngine } from "@/lib/omageddon/engine";
import { unlockCount, unlockName, type Progress, type Unlock } from "@/lib/omageddon/unlocks";
import { itemIcon } from "./items";
import { heroIcon, weaponIcon, type Mood } from "./sprites";

/** Was dieses Mitglied schon über ALLY wissen darf (lib/omageddon/ally-stage.ts) */
export const AllyStageContext = createContext<AllyStage>("geheim");
export const useAllyStage = (): AllyStage => useContext(AllyStageContext);
/** Von Admins angepasste Beschreibungen der User-Figuren */
export const HeroTextsContext = createContext<HeroTexts>({});
export const useHeroTexts = (): HeroTexts => useContext(HeroTextsContext);
/** Bild nur als Umriss */
export const HIDDEN = "opacity-45 brightness-0 invert";
/** Der neu gestartete ALLY, solange ihn die Community noch nicht freigespielt hat: dunkler Schatten im Gegenlicht */
export const SHADOW = "brightness-0 drop-shadow-[0_0_10px_#5ff5e2]";

const KIND_LABEL = { weapon: "Waffe", item: "Gegenstand", hero: "Figur" };

/** Überschrift nach einer Welle */
export const waveTitle = (g: OmageddonEngine): string => (g.waveReport.boss > 0 ? "Endgegner besiegt!" : `Welle ${g.wave} geschafft!`);

/** Bild von Waffe, Gegenstand oder Figur; gesperrt nur als Umriss */
export function UnlockPicture({ u, locked, className }: { u: Pick<Unlock, "id" | "kind">; locked?: boolean; className: string }) {
  const dim = locked ? HIDDEN : "";
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={u.kind === "item" ? itemIcon(u.id) : u.kind === "hero" ? heroIcon("normal", u.id as HeroId) : weaponIcon(u.id as WeaponId)} alt="" draggable={false} className={`object-contain ${dim} ${className}`} />;
}

export function UnlockProgress({ u, p }: { u: Unlock; p: Progress }) {
  return (
    <div className="mt-1.5 flex items-center gap-2">
      <div className="h-2 grow overflow-hidden rounded-full bg-canvas"><div className="h-full rounded-full bg-primary" style={{ width: `${(Math.min(u.goal, u.value(p)) / u.goal) * 100}%` }} /></div>
      <span className="text-xs tabular-nums text-muted">{unlockCount(u, p)}</span>
    </div>
  );
}

/** Eine offene Freischaltung mit Aufgabe und Fortschritt. `goal`: als Ziel angeheftet */
export function UnlockRow({ u, p, goal, action }: { u: Unlock; p: Progress; goal?: boolean; action?: ReactNode }) {
  return (
    <li className={`flex items-center gap-3 rounded-card border bg-surface-2 p-3 ${goal ? "border-coin" : "border-line"}`}>
      <UnlockPicture u={u} locked className="size-14 shrink-0" />
      <div className="min-w-0 grow">
        <p className="flex flex-wrap items-center gap-x-1.5 font-bold"><Lock size={14} className="shrink-0 text-muted" />{unlockName(u)}<span className="text-xs font-normal text-muted">{KIND_LABEL[u.kind]}</span>{goal && <span className="rounded-full bg-coin px-2 text-xs font-extrabold leading-5 text-canvas">Dein Ziel</span>}</p>
        <p className="text-sm text-muted">{u.task}</p>
        <UnlockProgress u={u} p={p} />
      </div>
      {action}
    </li>
  );
}

/** „Weniger Bewegung“ eingestellt? */
export const calm = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Drei Farben, damit man einen Wert schon vor dem Lesen einordnet */
export const STAT_GROUPS = {
  attack: { name: "Angriff", text: "text-[#ff9d5c]", tint: "bg-[#ff9d5c]/15" },
  protect: { name: "Schutz", text: "text-[#8fc7ff]", tint: "bg-[#8fc7ff]/15" },
  use: { name: "Nutzen", text: "text-[#d3a6ff]", tint: "bg-[#d3a6ff]/15" },
} as const;
export const STAT_LOOK: Record<StatKey, { Icon: LucideIcon; group: keyof typeof STAT_GROUPS }> = {
  maxHp: { Icon: Heart, group: "protect" }, regen: { Icon: HeartPulse, group: "protect" }, armor: { Icon: Shield, group: "protect" },
  damage: { Icon: Swords, group: "attack" }, attackSpeed: { Icon: Zap, group: "attack" }, crit: { Icon: Target, group: "attack" }, range: { Icon: Crosshair, group: "attack" },
  speed: { Icon: Footprints, group: "use" }, pickup: { Icon: Magnet, group: "use" }, pension: { Icon: PiggyBank, group: "use" },
};
export function StatIcon({ stat, size = 14 }: { stat: StatKey; size?: number }) {
  const { Icon, group } = STAT_LOOK[stat];
  return <Icon size={size} className={`shrink-0 ${STAT_GROUPS[group].text}`} aria-hidden />;
}

export const signed = (v: number, unit: string) => `${v > 0 ? "+" : ""}${v}${unit}`;
export const statText = (stats: Partial<Stats>): string => (Object.entries(stats) as [StatKey, number][]).map(([k, v]) => `${signed(v, STAT_INFO[k].unit)} ${STAT_INFO[k].label}`).join(", ");

/** Punktefaktor einer Stufe als Text: „×1,3“ */
export const scoreFactor = (danger: number): string => `×${DANGERS[danger - 1].score.toLocaleString("de-DE")}`;

/** Controller-Tasten nach ihrer Lage: unten, rechts, links, oben */
export const PAD = { A: 0, B: 1, X: 2, Y: 3, LB: 4, Start: 9 } as const;
const padLabels = (name: string): Record<number, string> => ({
  ...(/dualsense|dualshock|playstation|054c/i.test(name) || /^wireless controller/i.test(name) ? { 0: "✕", 1: "○", 2: "□", 3: "△", 4: "L1" }
    : /nintendo|joy-?con|switch|057e/i.test(name) ? { 0: "B", 1: "A", 2: "Y", 3: "X", 4: "L" } : { 0: "A", 1: "B", 2: "X", 3: "Y", 4: "LB" }),
  9: "Start",
});
/** Taste auf dem Knopf, nur solange ein Controller verbunden ist */
function PadHint({ button }: { button: number }) {
  const name = useGamepadName();
  if (name === null) return null;
  return <span aria-hidden className="inline-grid h-6 min-w-6 shrink-0 place-items-center rounded-full border border-current px-1.5 text-xs font-extrabold leading-none">{padLabels(name)[button]}</span>;
}

interface ButtonProps {
  children: ReactNode; onClick: () => void; primary?: boolean; disabled?: boolean; className?: string; label?: string; pressed?: boolean;
  /** Controller: hier beginnt die Auswahl */
  padDefault?: boolean;
  /** Controller: B löst diesen Knopf aus */
  padBack?: boolean;
  /** Controller: A löst diesen Knopf sofort aus, ohne ihn erst auszuwählen (mit padDefault) */
  padInstant?: boolean;
  /** Controller: Schnelltaste, egal wo die Auswahl steht */
  padKey?: number;
}
export function Button({ children, onClick, primary, disabled, className = "", label, pressed, padDefault, padBack, padInstant, padKey }: ButtonProps) {
  const hint = padKey ?? (padInstant ? PAD.A : padBack ? PAD.B : null);
  return (
    <button
      type="button" onClick={onClick} disabled={disabled} aria-label={label} title={label} aria-pressed={pressed} data-pad-default={padDefault ? "" : undefined} data-pad-back={padBack ? "" : undefined} data-pad-instant={padInstant ? "" : undefined} data-pad-key={padKey}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 py-2 font-bold transition active:translate-y-px disabled:opacity-40 ${primary ? "bg-primary text-primary-ink hover:bg-primary-hover" : "border border-line-strong bg-surface-3 text-fg hover:border-primary"} ${className}`}
    >
      {children}
      {hint !== null && <PadHint button={hint} />}
    </button>
  );
}

/** Abstand zu Kerbe und runden Ecken, wichtig im Querformat */
export const SAFE_SIDES = { paddingLeft: "max(0.75rem, env(safe-area-inset-left))", paddingRight: "max(0.75rem, env(safe-area-inset-right))" };

/** `action`: Knopf rechts in der Titelzeile */
export function Panel({ title, mood, hero = "oma", children, wide, action, cheer }: { /** Zum Feiern: Figur groß und in Bewegung */ cheer?: boolean; title: string; mood: Mood; hero?: HeroId; children: ReactNode; wide?: boolean; action?: ReactNode }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="absolute inset-0 scroll-pb-28 scroll-pt-6 overflow-y-auto bg-black/65 p-2 sm:p-6 short:p-2" style={SAFE_SIDES}>
      <div className={`mx-auto flex min-h-full items-center ${wide ? "max-w-5xl" : "max-w-xl"}`}>
        <div className="w-full rounded-card border border-line-strong bg-surface p-4 shadow-card sm:p-6 short:p-3">
          <div className="mb-3 flex items-center gap-3 sm:mb-4 short:mb-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={heroIcon(mood, hero)} alt="" className={`w-auto ${cheer ? "h-20 motion-safe:animate-[oma-wippen_1.1s_ease-in-out_infinite] sm:h-26 short:h-14" : "h-11 sm:h-14 short:h-9"}`} />
            <h2 className="min-w-0 grow text-2xl font-extrabold short:text-xl">{title}</h2>
            {action}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

/** Ansicht über einem Menü: Esc schließt nur sie, danach liegt der Fokus wieder auf dem Knopf, der sie geöffnet hat */
export function SubView({ children }: { /** Mit einem `padBack`-Knopf, den Esc drückt */ children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), opener = useRef<Element | null>(null);
  useEffect(() => {
    opener.current ??= document.activeElement;
    (box.current?.querySelector<HTMLElement>("[data-pad-default]") ?? box.current?.querySelector<HTMLElement>("[data-pad-back]"))?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Escape" || box.current?.closest("[inert]")) return;
      e.stopImmediatePropagation();
      box.current?.querySelector<HTMLElement>("[data-pad-back]")?.click();
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      if (opener.current instanceof HTMLElement) opener.current.focus({ preventScroll: true });
    };
  }, []);
  return <div ref={box}>{children}</div>;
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
  return `${w.damage[tier - 1]} Schaden, alle ${(w.cooldown[tier - 1] / 60).toFixed(1).replace(".", ",")}\u00a0s`;
}
