"use client";
// ============================================
// OMAgeddon — Kodex: Gegner, Figuren und Spielwissen, erklärt von jemandem, den noch niemand kennt
// ============================================
// Inhalte und was davon bekannt ist: lib/omageddon/codex.ts. Wer erklärt: lib/omageddon/ally-stage.ts.

import { useState } from "react";
import {
  Armchair, Blocks, CalendarDays, Coins, Combine, Crosshair, Crown, Gem, Gauge, HelpCircle, Infinity as InfinityIcon, Layers, PiggyBank, Skull, Undo2, Users, X, type LucideIcon,
} from "lucide-react";
import { NO_NAME } from "@/lib/omageddon/ally-stage";
import { codex, CODEX_INTRO, CODEX_PARTS, loadRead, saveRead, type CodexEntry, type CodexPart } from "@/lib/omageddon/codex";
import { HEROES, type EnemyKind, type HeroId } from "@/lib/omageddon/data";
import type { Progress } from "@/lib/omageddon/unlocks";
import { ALLY_WAVES } from "./ally";
import { heroIcon, spriteIcon } from "./sprites";
import { Button, HIDDEN, Panel, statText, useAllyStage, useHeroTexts } from "./ui";

const TOPIC_ICON: Record<string, LucideIcon> = {
  laufen: Crosshair, muenzen: Coins, wochenlauf: CalendarDays, kurven: Undo2, tisch: Armchair, verschmelzen: Combine, liegen: PiggyBank, seltenheit: Gem,
  sets: Layers, raeume: Blocks, gast: Users, endgegner: Skull, stufen: Gauge, anfuehrer: Crown, endlos: InfinityIcon,
};

/** Bild eines Eintrags; Unbekanntes nur als Umriss */
export function CodexPicture({ e, className }: { e: Pick<CodexEntry, "part" | "id" | "known">; className: string }) {
  if (e.part === "wissen") {
    const Icon = e.known ? TOPIC_ICON[e.id] ?? HelpCircle : HelpCircle;
    return <span className={`grid place-items-center ${className}`}><Icon className={`size-3/5 ${e.known ? "text-primary" : "text-subtle"}`} aria-hidden /></span>;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={e.part === "gegner" ? spriteIcon(e.id as EnemyKind) : heroIcon("normal", e.id as HeroId)} alt="" draggable={false} className={`object-contain ${e.known ? "" : HIDDEN} ${className}`} />;
}

/** Wer hier erklärt: bis Kapitel 2 nur ein Umriss, dann der alte ALLY, nach dem Community-Ziel der echte */
function Explainer({ part }: { part: CodexPart }) {
  const stage = useAllyStage(), secret = stage === "geheim";
  return (
    <div className="mb-4 flex items-end gap-3 short:mb-3">
      <div className="relative shrink-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={stage === "echt" ? ALLY_WAVES : spriteIcon("helfi")} alt="" draggable={false} className={`h-24 w-auto motion-safe:animate-[oma-wippen_4s_ease-in-out_infinite] sm:h-32 short:h-16 ${secret ? HIDDEN : ""}`} />
        {secret && <span aria-hidden className="absolute inset-0 grid place-items-center text-4xl font-extrabold text-canvas sm:text-5xl short:text-2xl">?</span>}
      </div>
      <p className="mb-3 min-w-0 rounded-card rounded-bl-none bg-fg px-4 py-2.5 font-semibold leading-snug text-canvas sm:text-lg short:mb-1 short:py-1.5 short:text-sm" aria-live="polite">
        <b className="block text-sm text-[#0f766e]">{secret ? NO_NAME : "ALLY"}</b>{CODEX_INTRO[stage][part]}
      </p>
    </div>
  );
}

const Badge = () => <span className="rounded-full bg-coin px-2 py-0.5 text-xs font-extrabold text-canvas">Neu</span>;

function Known({ e, fresh, who }: { e: CodexEntry; fresh: boolean; who: string }) {
  const stats = e.part === "figuren" ? statText(HEROES[e.id as HeroId].stats) : "";
  return (
    <li className={`flex gap-3 rounded-card border bg-surface-2 p-3 ${fresh ? "border-coin" : e.boss ? "border-danger/50" : "border-line"}`}>
      <CodexPicture e={e} className="size-16 shrink-0 sm:size-20" />
      <div className="min-w-0 grow text-sm">
        <h4 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base font-extrabold leading-tight">{e.name}{fresh && <Badge />}</h4>
        {e.part === "gegner" && <p className="text-xs font-semibold text-muted">{e.boss && "Endgegner, "}{e.beaten ? `${e.beaten.toLocaleString("de-DE")}-mal besiegt` : e.boss ? "getroffen" : "Schon getroffen"}</p>}
        <p className="mt-1">{e.text}</p>
        {stats && <p className="mt-1 text-xs text-muted">{stats}</p>}
        {e.tip && <p className="mt-1.5 font-semibold text-primary-fg">{e.tip}</p>}
        {e.note && <p className="mt-1.5 text-muted"><b>{who}:</b> „{e.note}“</p>}
      </div>
    </li>
  );
}

/** `fromRun`: Einträge aus dem Lauf gerade eben, sie sind auf jeden Fall neu */
export function Codex({ userId, progress, hero, fromRun = [], onClose }: { userId: string; progress: Progress; hero: HeroId; fromRun?: string[]; onClose: () => void }) {
  const stage = useAllyStage(), all = codex(progress, stage, useHeroTexts()), known = all.filter((e) => e.known);
  // Beim allerersten Öffnen wäre alles neu, dann ist nichts markiert
  const [read] = useState(() => loadRead(localStorage, userId));
  const isNew = (e: CodexEntry) => e.known && (fromRun.includes(e.key) || (read !== null && !read.includes(e.key)));
  const [part, setPart] = useState<CodexPart>(() => all.find(isNew)?.part ?? "gegner");
  const close = () => { saveRead(localStorage, userId, [...new Set([...(read ?? []), ...known.map((e) => e.key)])]); onClose(); };
  const shown = all.filter((e) => e.part === part), secret = shown.filter((e) => !e.known);
  const who = stage === "geheim" ? NO_NAME : "ALLY";
  return (
    <Panel title={`Kodex: ${known.length} von ${all.length}`} mood="normal" hero={hero} wide action={<Button padBack onClick={close} label="Kodex schließen"><X size={18} /></Button>}>
      <div role="group" aria-label="Teil des Kodex" className="mb-4 grid grid-cols-3 gap-2 short:mb-3">
        {CODEX_PARTS.map((p) => {
          const mine = all.filter((e) => e.part === p.id), active = p.id === part;
          return (
            <button key={p.id} type="button" aria-pressed={active} data-pad-default={active ? "" : undefined} onClick={() => setPart(p.id)}
              className={`relative min-h-12 rounded-control border-2 px-1 py-1 text-sm font-bold leading-tight transition sm:text-base ${active ? "border-primary bg-primary-soft" : "border-line bg-surface-2 hover:border-line-strong"}`}>
              {p.name}<span className="block text-xs font-semibold text-muted">{mine.filter((e) => e.known).length} von {mine.length}</span>
              {mine.some(isNew) && <span className="absolute -right-1 -top-1 size-3.5 rounded-full border-2 border-surface bg-coin"><span className="sr-only">Neue Einträge</span></span>}
            </button>
          );
        })}
      </div>
      <Explainer part={part} />
      <ul className="grid gap-3 md:grid-cols-2">{shown.filter((e) => e.known).map((e) => <Known key={e.key} e={e} fresh={isNew(e)} who={who} />)}</ul>
      {secret.length > 0 && (
        <section className="mt-5">
          <h3 className="mb-2 font-bold">Noch unbekannt</h3>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {secret.map((e) => (
              <li key={e.key} className="flex items-center gap-3 rounded-card border border-dashed border-line-strong p-2.5 text-sm text-muted">
                <CodexPicture e={e} className="size-12 shrink-0" />
                <span className="min-w-0"><b className="block text-fg">{e.name}</b>{e.text}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Button onClick={close} className="sticky bottom-3 mt-5 w-full shadow-card short:static"><X size={18} /> Schließen</Button>
    </Panel>
  );
}
