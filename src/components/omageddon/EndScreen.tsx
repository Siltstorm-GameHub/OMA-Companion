"use client";
// ============================================
// OMAgeddon — Endbildschirm: Omas Kassenbon mit den Punkten, Belohnungen als Karten, wie es weitergeht
// ============================================
// Dahinter liegt der Raum, in dem der Lauf endete: warm beleuchtet nach einem Sieg, kühl nach einer Niederlage.
// Am PC und quer drei Spalten (Figur | Bon | Belohnungen), hochkant untereinander. Die Knöpfe bleiben unten stehen.

import { useEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import confetti from "canvas-confetti";
import { ArrowLeft, Backpack, Check, ChevronRight, Coins, Infinity as InfinityIcon, MessageCircle, Play, RefreshCw, RotateCcw, ScrollText, Skull, Swords, Trophy, Undo2, Users, X, type LucideIcon } from "lucide-react";
import { veil } from "@/lib/omageddon/ally-stage";
import { codex } from "@/lib/omageddon/codex";
import { DANGERS, ENEMIES, heroSubject, ITEM_BY_ID, SCENARIOS, WEAPONS, type ScenarioId, type WeaponId } from "@/lib/omageddon/data";
import { OMAGEDDON_WEEKLY_COINS } from "@/lib/reward-rules";
import type { DamageSource, OmageddonEngine, ScorePart } from "@/lib/omageddon/engine";
import { isEmptyDraft, type FeedbackDraft } from "@/lib/omageddon/feedback-shared";
import type { FinishedRun } from "@/lib/omageddon/service";
import { loadGoal, nextUnlocks, unlockCount, unlockName, UNLOCKS, type Progress, type Unlock } from "@/lib/omageddon/unlocks";
import { RestartLines, RestartPicture } from "./AllyRestart";
import { Codex, CodexPicture } from "./Codex";
import { FeedbackForm } from "./FeedbackForm";
import { Loadout } from "./Shop";
import { heroIcon, spriteIcon } from "./sprites";
import { RoomFloor } from "./Stage";
import { Button, calm, HIDDEN, PAD, Panel, scoreFactor, SubView, UnlockPicture, useAllyStage, useHeroTexts } from "./ui";

/** Stand der Wertung nach einem Lauf */
export type Saving = { state: "saving" } | /** Probelauf aus der Werkstatt: bleibt im Browser */ { state: "trial" } | { state: "done"; result: FinishedRun; /** Bestwert vor diesem Lauf */ before: number; /** Fortschritt vor diesem Lauf */ was: Progress } | { state: "failed"; error: string; retry: boolean };

interface EndProps {
  userId: string; g: OmageddonEngine; weekly: boolean; tester: boolean; progress: Progress; saving: Saving; retry: () => void; busy: boolean; error: string | null;
  /** Neuer Lauf, auf Wunsch auf einer anderen Stufe */
  again: (danger?: number) => void; toMenu: () => void;
  /** Zur Auswahl mit dieser Kampagne */
  openScenario: (id: ScenarioId) => void;
  /** Die Szene nach dem Sieg war gerade zu sehen */
  told: boolean;
  feedbackSent: boolean; onFeedback: () => void; runId: string; draft: FeedbackDraft; setDraft: Dispatch<SetStateAction<FeedbackDraft>>;
}

const sourceName = (s: DamageSource): string =>
  s === "turret" ? "Kleinholz’ Geschütze" : s === "ram" ? "Rosis Rammstoß" : s === "geschenk" ? "Explodierte Geschenke" : s === "ball" ? "Der große Ball" : s in WEAPONS ? WEAPONS[s as WeaponId].name : ITEM_BY_ID.get(s)!.name;

const fmt = (n: number) => n.toLocaleString("de-DE");
const BOX = "rounded-2xl bg-black/50 px-3 py-2 lg:px-4 short:px-2.5 short:py-1.5";

/** Welche Waffe wie viel beigetragen hat */
function DamageList({ g, max = 8 }: { g: OmageddonEngine; max?: number }) {
  const rows = (Object.entries(g.dealt) as [DamageSource, number][]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  if (!rows.length) return <p className="text-sm text-muted">In diesem Lauf hast du keinen Schaden gemacht.</p>;
  const total = rows.reduce((s, [, v]) => s + v, 0);
  return (
    <ul className="space-y-1.5 text-sm">
      {rows.slice(0, max).map(([s, v]) => (
        <li key={s}>
          <div className="flex justify-between gap-2"><span>{sourceName(s)}</span><span className="whitespace-nowrap tabular-nums text-muted">{fmt(v)} ({Math.round((v / total) * 100)} %)</span></div>
          <div className="mt-0.5 h-2 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-primary" style={{ width: `${(v / rows[0][1]) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

const COUNT_MS = 1100;

/** Zählt beim Erscheinen hoch, außer bei „weniger Bewegung“ */
function Score({ value }: { value: number }) {
  const [shown, setShown] = useState(() => (calm() ? value : 0));
  useEffect(() => {
    if (calm()) return;
    const from = performance.now();
    let raf = requestAnimationFrame(function step(now) {
      const t = Math.min(1, Math.max(0, now - from) / COUNT_MS);
      setShown(Math.round(value * (1 - (1 - t) ** 3)));
      if (t < 1) raf = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <b className="text-4xl leading-none tabular-nums lg:text-6xl low:text-5xl short:text-2xl"><span aria-hidden>{fmt(shown)}</span><span className="sr-only">{fmt(value)}</span></b>;
}

/** Abgerissener Rand unten am Bon */
const TORN = `polygon(0 0,100% 0,${Array.from({ length: 21 }, (_, i) => `${100 - i * 5}% ${i % 2 ? "100%" : "calc(100% - 8px)"}`).join(",")})`;

/** Omas Kassenbon: woher die Punkte kommen, die Summe und wie sie zum eigenen Bestwert steht */
function Receipt({ g, saving, retry }: { g: OmageddonEngine; saving: Saving; retry: () => void }) {
  const names: Record<ScorePart, string> = {
    kills: g.kills === 1 ? "1 Gegner besiegt" : `${fmt(g.kills)} Gegner besiegt`, coins: `${fmt(g.coinsTotal)} Münzen gesammelt`, waves: g.wave === 2 ? "1 Welle geschafft" : `${g.wave - 1} Wellen geschafft`,
    bosses: g.bossesBeaten === 1 ? "1 Endgegner besiegt" : `${g.bossesBeaten} Endgegner besiegt`, win: "Lauf gewonnen",
  };
  const done = saving.state === "done" ? saving : null, best = done?.result.best ?? 0, record = !!done?.result.newBest;
  // Ohne alten Bestwert gibt es nichts zu vergleichen
  const gain = done && record && done.before > 0 ? g.score - done.before : 0;
  const text = saving.state === "saving" ? "Dein Lauf wird gewertet …" : saving.state === "trial" ? "Das war ein Probelauf, er wird nicht gewertet." : !done ? "" : record
    ? (gain > 0 ? `Vorher ${fmt(done.before)}` : "Das ist dein erster Bestwert!")
    : best <= g.score ? "Genau so gut wie dein Bestwert!" : `${best - g.score <= best * 0.1 ? "Nur " : ""}${fmt(best - g.score)} Punkte bis zu deinem Bestwert (${fmt(best)})`;
  return (
    <section aria-label="Deine Punkte" className="mx-auto w-full max-w-md -rotate-1 drop-shadow-[0_12px_14px_#000a]">
      <div className="relative bg-[#fff8ea] px-4 pb-5 pt-2.5 text-[#2a1a1f] lg:px-6 lg:pb-7 lg:pt-4 low:pb-5 low:pt-3 short:px-3 short:pb-3.5 short:pt-1.5" style={{ clipPath: TORN }}>
        <h2 className="text-center text-sm font-extrabold uppercase tracking-widest lg:text-base short:text-[0.65rem]">Omas Kassenbon</h2>
        <div className="my-1.5 border-y-2 border-dashed border-[#2a1a1f]/35 py-1.5 lg:my-3 lg:py-2.5 low:my-2 low:py-1.5 short:my-1 short:py-0.5">
          <ul className="text-[0.82rem] font-semibold leading-relaxed lg:text-base low:text-[0.92rem] short:text-[0.7rem] short:leading-snug">{g.scoreParts.map(({ part, points }) => <li key={part} className="flex justify-between gap-3"><span>{names[part]}</span><b className="tabular-nums">{fmt(points)}</b></li>)}</ul>
          {!g.endless && g.danger > 1 && g.scoreParts.length > 0 && <p className="text-xs text-[#6d5a55] short:text-[0.62rem]">Stufe {g.danger} ist mit {scoreFactor(g.danger)} schon eingerechnet.</p>}
        </div>
        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0">
            {record && <p className="omageddon-stamp -mt-1 mb-1.5 w-fit rounded-lg border-3 border-[#c02a48] px-2 py-0.5 text-center text-[0.65rem] font-extrabold uppercase leading-tight tracking-wide text-[#c02a48] lg:text-sm low:text-[0.7rem] short:mb-0.5 short:border-2 short:px-1 short:text-[0.5rem]">Neuer Bestwert{gain > 0 && <><br />+{fmt(gain)}</>}</p>}
            <span className="text-sm font-extrabold uppercase short:text-xs">Punkte</span>
          </div>
          <Score value={g.score} />
        </div>
        {done && best > 0 && <div aria-hidden className="relative mt-2 h-2.5 rounded-full bg-[#2a1a1f]/20 lg:mt-3 lg:h-3 low:mt-2 short:mt-1.5 short:h-1.5">
          <div className={`h-full rounded-full ${record ? "bg-coin" : "bg-[#4a7be0]"}`} style={{ width: `${Math.min(1, g.score / best) * 100}%` }} />
          {gain > 0 && <span className="absolute -inset-y-1 w-1 -translate-x-1/2 rounded bg-[#2a1a1f]" style={{ left: `${(done.before / g.score) * 100}%` }} />}
        </div>}
        <div className="mt-1 min-h-5 text-xs font-semibold lg:text-sm low:text-xs short:min-h-0 short:text-[0.65rem]" aria-live="polite">
          {saving.state === "failed" ? <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[#b3203a]">Nicht gewertet: {saving.error}</p>{saving.retry && <Button onClick={retry} className="rounded-full! border-transparent! bg-[#2a1a1f]!"><RefreshCw size={16} /> Nochmal senden</Button>}</div> : <p>{text}</p>}
        </div>
      </div>
    </section>
  );
}

/** Die Wellen des Laufs als Punkte, Endgegner größer. Im Endlos-Modus die Welle und der Platz */
function Course({ g, month }: { g: OmageddonEngine; month?: { place: number | null; best: number } }) {
  const won = g.phase === "won", waves = g.scenario.waves;
  const head = g.endless ? `Welle ${g.wave}` : won ? `Alle ${waves.length} Wellen geschafft` : `Welle ${g.wave} von ${waves.length}`;
  return (
    <section aria-label="Dein Lauf" className={`${BOX} text-center`}>
      <p className="text-xs font-bold lg:text-sm short:text-[0.68rem]">{head}<span className="font-semibold text-white/75">{!g.endless && `, Stufe ${g.danger}`}, Level {g.level}</span></p>
      {g.endless ? month?.place && <p className="mt-0.5 flex items-center justify-center gap-1.5 font-extrabold text-coin lg:text-lg short:text-sm"><Trophy size={18} aria-hidden /> Platz {month.place} im Monat</p> : (
        <ol aria-hidden className="mt-1.5 flex items-center justify-center gap-1 lg:gap-1.5 low:gap-1 short:mt-1 short:gap-0.5">
          {waves.map((w, i) => {
            const end = !won && i === g.wave - 1, past = won || i < g.wave - 1;
            return (
              <li key={i} className={`grid shrink-0 place-items-center rounded-full text-[0.65rem] font-extrabold ${w.boss ? "size-8 xl:size-9 low:size-8 short:size-6" : "size-6 xl:size-7 low:size-6 short:size-4.5 short:text-[0.55rem]"} ${end ? "bg-[#e04560] text-white shadow-[0_0_14px_#e04560]" : past ? "bg-coin text-[#2a1a00]" : "border-2 border-white/30 bg-black/50 text-white/65"}`}>
                {end ? <X className="size-3/5" strokeWidth={4} /> : w.boss ? <Skull className="size-1/2" /> : past ? <Check className="size-3/5" strokeWidth={4} /> : i + 1}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/** Die Figur, daneben der besiegte Endgegner oder wer den letzten Treffer hatte */
function Pair({ g }: { g: OmageddonEngine }) {
  const stage = useAllyStage(), won = g.phase === "won", boss = won ? g.scenario.waves.at(-1)!.boss : undefined, foe = boss ?? (won ? null : g.hitBy);
  if (won && !g.custom && g.scenarioId === "haus") return <RestartPicture className="mx-auto h-28 w-fit lg:h-[32dvh] low:h-[30dvh] short:h-[34dvh]" />;
  const beaten = won && g.bossBeaten, secret = !!foe && veil(ENEMIES[foe].name, stage) !== ENEMIES[foe].name;
  return (
    <div aria-hidden className="flex items-end justify-center gap-2 lg:gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={heroIcon(won || g.endless ? "level" : "low", g.hero)} alt="" draggable={false} className={`h-24 [@media(max-height:760px)_and_(orientation:portrait)]:h-16 w-auto drop-shadow-[0_12px_10px_#000b] lg:h-[31dvh] low:h-[30dvh] short:h-[31dvh] ${won || g.endless ? "motion-safe:animate-[oma-wippen_1.1s_ease-in-out_infinite]" : ""}`} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {foe && <img src={spriteIcon(foe)} alt="" draggable={false} className={`h-15 [@media(max-height:760px)_and_(orientation:portrait)]:h-11 w-auto max-w-[40%] object-contain drop-shadow-[0_8px_8px_#000b] lg:h-[18dvh] low:h-[17dvh] short:h-[18dvh] ${secret ? HIDDEN : beaten ? "rotate-[78deg] brightness-75 grayscale-50" : ""}`} />}
    </div>
  );
}

interface Reward { key: string; look: keyof typeof LOOK; tag: string; name: string; picture: ReactNode; note?: string; go?: () => void }
const LOOK = {
  hero: ["#8449ca", "#38196a", "#ffd75e"], weapon: ["#1f8f81", "#0c3b38", "#9ff0e2"], item: ["#2b6fd6", "#123470", "#a9cfff"], gold: ["#c98a1e", "#5e3a08", "#ffe9a8"], plain: ["#596a8a", "#252d40", "#cfdaf0"],
} as const;
const KIND_TAG = { hero: "Neue Figur", weapon: "Neue Waffe", item: "Neuer Gegenstand" } as const;

/** Karten der Belohnungen. Bis zu drei liegen am PC und quer als Zeilen untereinander, mehr in zwei Spalten; hochkant immer nebeneinander */
function Rewards({ list, wait }: { list: Reward[]; wait: boolean }) {
  const rows = list.length <= 3;
  return (
    <ul aria-label="Belohnungen" className={`grid gap-2 lg:gap-3 low:gap-2 short:gap-1.5 ${list.length === 1 ? "grid-cols-1" : list.length === 2 || list.length === 4 ? "grid-cols-2" : "grid-cols-3"} ${rows ? "split:grid-cols-1" : "split:grid-cols-2"}`}>
      {list.map((r, i) => {
        const [light, dark, edge] = LOOK[r.look], Tag = r.go ? "button" : "div", side = rows ? "split:flex-row split:gap-3 split:text-left lg:p-2.5 low:p-1.5" : "";
        return (
          <li key={r.key} className="omageddon-reveal grid min-w-0" style={{ animationDelay: `${0.5 + i * 0.3}s` }}>
            <Tag {...(r.go && { type: "button" as const, onClick: r.go, disabled: wait })} className={`flex min-w-0 items-center rounded-2xl border-4 p-1.5 short:border-3 short:p-1 ${list.length === 1 ? "gap-3 text-left" : "flex-col gap-1 text-center"} ${side} ${r.go ? "transition hover:brightness-115" : ""}`}
              style={{ borderColor: edge, background: `radial-gradient(circle at 50% 22%,${light},${dark} 80%)`, boxShadow: `0 5px 0 #0007, 0 0 22px ${light}aa` }}>
              <span aria-hidden className={`grid shrink-0 place-items-center rounded-full bg-[#fff8ea] text-[#8a5a00] ${rows ? "size-12 lg:size-15 low:size-12 short:size-8" : "size-11 low:size-10 short:size-7"}`} style={{ boxShadow: `inset 0 0 0 3px ${edge}` }}>{r.picture}</span>
              <span className="min-w-0 grow leading-tight">
                <span className="block text-[0.6rem] font-extrabold uppercase leading-tight lg:text-xs low:text-[0.65rem] short:text-[0.55rem]" style={{ color: edge }}>{r.tag}</span>
                <b className="block text-sm leading-tight [overflow-wrap:anywhere] hyphens-auto lg:text-lg low:text-base short:text-xs">{r.name}</b>
                {r.note && <span className={`block text-xs leading-tight text-white/85 short:hidden ${list.length === 1 ? "" : "max-lg:hidden"}`}>{r.note}</span>}
              </span>
              {r.go && <ChevronRight size={18} aria-hidden className={`shrink-0 ${list.length === 1 ? "" : "hidden"} ${rows ? "split:block" : ""}`} />}
            </Tag>
          </li>
        );
      })}
    </ul>
  );
}

/** Das nächste Ziel; hell, was dieser Lauf dazu beigetragen hat */
function GoalBar({ u, p, was, own }: { u: Unlock; p: Progress; was: Progress; /** Selbst angeheftet */ own: boolean }) {
  const now = Math.min(u.goal, u.value(p)), old = Math.min(now, u.value(was)), gain = now - old;
  return (
    <section className={`${BOX} flex items-center gap-2.5`}>
      <UnlockPicture u={u} locked className="size-9 shrink-0 short:size-6" />
      <div className="min-w-0 grow text-xs font-bold lg:text-sm low:text-xs short:text-[0.65rem]">
        <h3 className="flex flex-wrap justify-between gap-x-2"><span className="min-w-0"><span className="short:sr-only">{own ? "Dein Ziel" : "Bald frei"}: </span>{unlockName(u)}</span>
          <span className="whitespace-nowrap text-coin">{gain > 0 && <span className="mr-1.5 rounded-full bg-[#8ff5cf] px-1.5 text-[#04231f]">+{fmt(gain)}</span>}{unlockCount(u, p)}</span></h3>
        <div aria-hidden className="mt-1 flex h-2 overflow-hidden rounded-full bg-white/20 short:h-1.5"><div className="h-full bg-coin" style={{ width: `${(old / u.goal) * 100}%` }} /><div className="h-full bg-[#8ff5cf]" style={{ width: `${(gain / u.goal) * 100}%` }} /></div>
        <p className="mt-0.5 font-normal text-white/75 short:hidden">{u.task}</p>
      </div>
    </section>
  );
}

const ICON = "size-3/5";

export function EndScreen({ userId, g, weekly, tester, progress, saving, retry, busy, error, again, toMenu, openScenario, told, feedbackSent, onFeedback, runId, draft, setDraft }: EndProps) {
  const result = saving.state === "done" ? saving.result : null;
  const stage = useAllyStage(), texts = useHeroTexts(), [view, setView] = useState<"damage" | "gear" | "feedback" | "codex" | null>(null);
  const learned = result?.codex.length ? codex(progress, stage, texts).filter((e) => result.codex.includes(e.key)) : [];
  const wait = busy || saving.state === "saving";
  const won = g.phase === "won", good = won || g.endless;
  const { end } = g.scenario;
  const harder = result?.newDanger ?? null, story = result?.newScenario ?? null, coins = result?.week?.coins ?? 0;
  const [goal] = useState(() => loadGoal(localStorage, userId));
  const [next] = g.custom || !result ? [] : nextUnlocks(progress, 1, tester, goal);
  // Feiern: ein Sieg sofort, im Endlos-Modus ein neuer Rekord, sobald er gewertet ist
  const cheer = g.win || (g.endless && !!result?.newBest), cheered = useRef(false);
  useEffect(() => {
    if (!cheer || cheered.current) return;
    cheered.current = true;
    for (const x of [0.15, 0.85]) void confetti({ particleCount: 70, spread: 75, startVelocity: 48, angle: x < 0.5 ? 60 : 120, origin: { x, y: 0.75 }, zIndex: 10_001, disableForReducedMotion: true });
  }, [cheer]);

  // „Geschafft!“ steht als kleine Zeile über dem Titel
  const [, cry, line] = /^(Geschafft!)?\s*(.*?)\.?$/.exec(won ? (g.bossBeaten ? end.beaten : end.survived) : "")!;
  const title = g.endless ? `Endlos bis Welle ${g.wave}!` : won ? `${line}!` : `${heroSubject(g.hero)} braucht eine Pause`;

  /** Der große Knopf: was der Lauf gerade geöffnet hat, sonst „Nochmal“ */
  const main = story ? { text: "Geschichte weiterspielen", go: () => openScenario(story) } : harder && !weekly ? { text: `Stufe ${harder} spielen`, go: () => again(harder) } : null;
  const rewards: Reward[] = [
    ...(coins > 0 ? [{ key: "woche", look: "gold", tag: "Wochenlauf gewonnen", name: `+${coins} Münzen`, note: "Schon auf deinem Konto", picture: <Coins className={ICON} /> } as const] : []),
    ...(story ? [{ key: "kampagne", look: "hero", tag: "Neue Kampagne", name: SCENARIOS[story].name, picture: <ScrollText className={ICON} /> } as const] : []),
    ...UNLOCKS.filter((u) => result?.fresh.includes(u.id)).map((u) => ({ key: u.id, look: u.kind, tag: KIND_TAG[u.kind], name: unlockName(u), picture: <UnlockPicture u={u} className="size-[72%]" /> })),
    ...(harder ? [{ key: "stufe", look: "gold", tag: "Neue Stufe", name: DANGERS[harder - 1].name, note: `Punkte ${scoreFactor(harder)}`, picture: <b className="text-2xl short:text-base">{harder}</b>, go: story && !weekly ? () => again(harder) : undefined } as const] : []),
    ...(result?.newModes ? [{ key: "modi", look: "weapon", tag: "Neue Modi", name: "Endlos und Wochenlauf", note: `Gewinnst du den Wochenlauf, gibt es ${OMAGEDDON_WEEKLY_COINS} Münzen`, picture: <InfinityIcon className={ICON} />, go: toMenu } as const] : []),
    ...(learned.length > 0 ? [{ key: "kodex", look: "plain", tag: "Neu im Kodex", name: learned.length === 1 ? learned[0].name : `${learned.length} Einträge`, note: learned.length > 1 ? learned.slice(0, 3).map((e) => e.name).join(", ") : undefined, picture: <CodexPicture e={learned[0]} className="size-[72%] text-[#0f766e]" />, go: () => setView("codex") } as const] : []),
  ];
  const notes = (weekly && result && coins === 0 ? 1 : 0) + (result?.goals.length ?? 0);
  const close = () => setView(null);
  const tiles: [NonNullable<typeof view>, string, LucideIcon, string][] = [["damage", "Schaden", Swords, "#ff9c6b"], ["gear", "Ausrüstung", Backpack, "#8ff5cf"], ...(saving.state === "trial" ? [] : [["feedback", "Wie war’s?", MessageCircle, "#a9cfff"] as [NonNullable<typeof view>, string, LucideIcon, string]])];
  const back = <Button padBack onClick={close}><ArrowLeft size={16} aria-hidden /> Zurück</Button>;
  return (
    <>
      <div inert={view !== null} role="dialog" aria-modal="true" aria-label={title} className={`absolute inset-0 isolate ${good ? "bg-[#1c0f18]" : "bg-[#0d101c]"}`}>
        <div aria-hidden className="absolute inset-0 overflow-hidden">
          <RoomFloor room={g.waveDef(g.wave).room} className="top-1/2 w-[1300px] split:w-[max(1500px,138vw)] short:w-[max(1000px,130vw)]" />
          <div className={`absolute inset-0 ${good ? "bg-[radial-gradient(ellipse_at_50%_22%,#ffc04a80,#0000_45%),linear-gradient(#1c0f1899,#1c0f18e0)] split:bg-[radial-gradient(ellipse_at_22%_48%,#ffc04a80,#0000_42%),linear-gradient(#1c0f1899,#1c0f18d9)]" : "bg-[radial-gradient(ellipse_at_50%_22%,#5a78c059,#0000_45%),linear-gradient(#0d101cb3,#0d101ce6)] split:bg-[radial-gradient(ellipse_at_22%_48%,#5a78c059,#0000_42%),linear-gradient(#0d101cb3,#0d101ce6)]"}`} />
        </div>
        <div className="absolute inset-0 overflow-y-auto" style={{ paddingTop: "env(safe-area-inset-top)", paddingLeft: "env(safe-area-inset-left)", paddingRight: "env(safe-area-inset-right)" }}>
          <div className="relative mx-auto flex min-h-full max-w-xl flex-col gap-2.5 px-3 pt-3 split:max-w-[92rem] lg:gap-4 lg:px-6 lg:pt-5 low:gap-2.5 low:pt-3 short:gap-1.5 short:pt-1.5">
            <header className="text-center">
              {cry && <p className="mb-1 text-xs font-extrabold uppercase tracking-widest text-coin [text-shadow:0_1px_4px_#000] lg:text-sm low:hidden short:hidden">{cry}</p>}
              <h1 className={`text-[clamp(1.5rem,7.4vw,2.2rem)] font-extrabold leading-[1.08] text-balance [paint-order:stroke_fill] lg:text-[clamp(2.4rem,4.4vw,4.25rem)] low:text-[clamp(2.2rem,3.6vw,3rem)] short:text-xl ${good ? "text-[#ffe3b8] [-webkit-text-stroke:7px_#4a2412] [text-shadow:0_4px_0_#4a2412,0_10px_16px_#000]" : "text-[#d5def2] [-webkit-text-stroke:7px_#1d2740] [text-shadow:0_4px_0_#1d2740,0_10px_16px_#000]"}`}>{title}</h1>
              {(g.endless || won || g.hitBy) && <p className="mx-auto mt-2 max-w-3xl text-sm font-semibold leading-snug text-balance [text-shadow:0_1px_4px_#000] lg:text-base low:mt-1.5 low:text-sm short:mt-1 short:text-xs">
                {g.endless ? "Dann war der Kuchen alle. Morgen erzählt Oma weiter." : won ? end.won : <>Den letzten Treffer hatte: <b className="text-[#ffb3bd]">{veil(ENEMIES[g.hitBy!].name, stage)}</b></>}
              </p>}
            </header>
            <div className="flex grow flex-col justify-center gap-2.5 split:grid split:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,0.95fr)] split:items-center lg:gap-8 low:gap-6 short:gap-3">
              <div className="space-y-2 lg:space-y-4 low:space-y-2.5 short:space-y-1.5">
                <Pair g={g} />
                {won && !g.custom && g.scenarioId === "haus" && !told && <RestartLines />}
                <Course g={g} month={result?.endless?.month} />
              </div>
              <Receipt g={g} saving={saving} retry={retry} />
              <div className="space-y-2 lg:space-y-3 low:space-y-2 short:space-y-1.5">
                {rewards.length > 0 && <Rewards list={rewards} wait={wait} />}
                {weekly && result && coins === 0 && (
                  <section className={`${BOX} text-xs lg:text-sm low:text-xs`}>
                    <h3 className="flex items-center gap-1.5 font-extrabold"><Coins size={16} className="shrink-0 text-coin" aria-hidden /> {result.week?.won ? "Diese Woche schon gewonnen" : `${OMAGEDDON_WEEKLY_COINS} Münzen warten noch`}</h3>
                    <p className="text-white/80">{result.week?.won ? "Ab Montag gibt es einen neuen Wochenlauf." : "Überstehe alle Wellen des Wochenlaufs. Bis Sonntag darfst du es so oft versuchen, wie du willst."}</p>
                  </section>
                )}
                {result?.goals.map((x) => (
                  <section key={x.id} className={`${BOX} text-xs lg:text-sm low:text-xs ${x.reached ? "ring-2 ring-coin" : ""}`}>
                    <h3 className={`flex items-center gap-1.5 font-extrabold ${x.reached ? "text-coin" : ""}`}><Users size={16} className="shrink-0 text-coin" aria-hidden /> {x.reached ? "Gemeinsam geschafft" : "Community-Ziel"}: {x.title}</h3>
                    <p className="text-white/80">Dein Lauf zählt mit: <b className="text-[#8ff5cf]">+{fmt(x.added)}</b>. Zusammen habt ihr {fmt(x.total)} von {fmt(x.target)} geschafft ({x.unit}).{x.reached && ` Freigeschaltet: ${x.unlocks.join(", ")}.`}</p>
                  </section>
                ))}
                {next && saving.state === "done" && <GoalBar u={next} p={progress} was={saving.was} own={next.id === goal} />}
                {/* Am PC ist hier Platz, wenn es kaum etwas Neues gab */}
                {rewards.length + notes < 2 && <section className={`${BOX} hidden py-3! lg:block short:hidden`}><h3 className="mb-1.5 text-sm font-extrabold">Dein Schaden</h3><DamageList g={g} max={4} /></section>}
              </div>
            </div>
            {/* Bleibt unten stehen: Weiterspielen geht immer, auch ohne Rückmeldung */}
            <div className={`sticky bottom-0 z-2 -mx-3 mt-auto px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 lg:-mx-6 lg:px-6 lg:pb-5 low:pb-3 low:pt-2 short:pb-[max(0.4rem,env(safe-area-inset-bottom))] short:pt-1.5 ${good ? "bg-[linear-gradient(#0000,#1c0f18_0.75rem)]" : "bg-[linear-gradient(#0000,#0d101c_0.75rem)]"}`}>
              {error && <p role="alert" className="mb-2 text-center text-sm font-semibold text-danger">{error}</p>}
              <div className="flex flex-col gap-2 split:flex-row split:items-center lg:gap-4 short:gap-2">
                <div className="flex gap-1.5 split:shrink-0 lg:gap-2">
                  {tiles.map(([id, name, Icon, color]) => (
                    <button key={id} type="button" onClick={() => setView(id)} className="relative flex min-h-12 [@media(max-height:760px)_and_(orientation:portrait)]:min-h-10 [@media(max-height:760px)_and_(orientation:portrait)]:flex-row [@media(max-height:760px)_and_(orientation:portrait)]:gap-1.5 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-2xl border border-white/25 bg-black/55 px-2 text-xs font-bold transition hover:border-primary split:flex-row split:gap-1.5 lg:min-h-13 lg:px-4 lg:text-sm low:min-h-12 low:px-3 short:min-h-10 short:px-2.5 short:text-[0.7rem]">
                      <Icon size={18} className="shrink-0" style={{ color }} aria-hidden /> {name}
                      {id === "feedback" && !feedbackSent && !isEmptyDraft(draft) && <span className="absolute -top-1.5 right-1 rounded-full bg-coin px-1.5 text-[0.65rem] font-extrabold text-canvas">Entwurf</span>}
                    </button>
                  ))}
                </div>
                <div className="flex min-w-0 grow gap-2 lg:gap-3">
                  <Button primary padDefault padKey={PAD.X} onClick={main ? main.go : () => again()} disabled={wait} className="min-h-13! min-w-0 grow rounded-full! px-3! text-lg font-extrabold! leading-tight shadow-[0_4px_0_#0b6b5f] lg:min-h-15! lg:text-2xl low:min-h-13! low:text-xl short:min-h-10! short:text-sm">{main ? <Play size={20} fill="currentColor" className="shrink-0" /> : <RotateCcw size={20} className="shrink-0" />} {main?.text ?? "Nochmal"}</Button>
                  {main && <Button onClick={() => again()} disabled={wait} className="min-h-13! shrink-0 rounded-full! border-2! border-primary! bg-black/60! font-extrabold! lg:min-h-15! lg:px-6! lg:text-lg low:min-h-13! low:px-4! low:text-base short:min-h-10! short:px-3! short:text-xs">Nochmal</Button>}
                  <Button padKey={PAD.Y} onClick={toMenu} disabled={wait} label="Zur Auswahl" className="min-h-13! shrink-0 rounded-full! border-white/35! bg-black/60! lg:min-h-15! lg:px-6! lg:text-lg low:min-h-13! low:px-4! low:text-base short:min-h-10! short:px-3! short:text-xs"><Undo2 size={17} className="shrink-0" /> <span className={main ? "max-lg:hidden short:hidden" : ""}>Auswahl</span></Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      {view === "codex" && <SubView><div className="fixed inset-0 z-20"><Codex userId={userId} progress={progress} fromRun={result?.codex} onClose={close} /></div></SubView>}
      {view && view !== "codex" && <SubView>
        <Panel title={view === "damage" ? "Dein Schaden" : view === "gear" ? "Deine Ausrüstung" : "Wie war’s?"} mood="normal" hero={g.hero} wide={view === "gear"} action={back}>
          {view === "damage" ? <DamageList g={g} /> : view === "gear" ? <Loadout g={g} /> : <FeedbackForm key={runId} runId={runId} wave={g.wave} won={g.win} sent={feedbackSent} onSent={onFeedback} draft={draft} setDraft={setDraft} />}
        </Panel>
      </SubView>}
    </>
  );
}
