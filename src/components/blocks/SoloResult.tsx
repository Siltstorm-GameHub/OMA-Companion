"use client";
// OMA Blocks — Endbildschirm Solo: Punkte, Platz in der Monatsrangliste, Monatsziel, Zahlen der Runde

import Link from "next/link";
import { CountUp } from "@/components/CountUp";
import { shareText } from "@/components/games/share-text";
import { Check, Send, Target, Trophy } from "@/components/icons";
import { RotateCcw } from "lucide-react";
import type { EngineStats } from "@/lib/blocks/engine";
import { placeFor, rankAround, type HuntGoal, type Rival } from "@/lib/blocks/hunt";
import { fmt } from "./SoloHud";
import { CARD, Face, Facts, GO, SEC, SOFT, Stones, TITLE } from "./ui";

export interface SubmitResult {
  score: number; lines: number; level: number;
  newMonthBest: boolean; newAllTimeBest: boolean; monthBest: number; allTimeBest: number;
  monthPlace: number | null; allTimePlace: number | null;
  /** Frische Monatsrangliste ohne einen selbst */
  rivals: Rival[];
}

export default function SoloResult({ stats, time, result, before, rivalsBefore, goals, month, error, onAgain, onRetry }: {
  stats: EngineStats; time: string; result: SubmitResult | null;
  /** Monatsbestwert und Rangliste vor der Runde */
  before: number; rivalsBefore: Rival[]; goals: HuntGoal[]; month: string;
  error: string | null; onAgain: () => void; onRetry: () => void;
}) {
  const score = result?.score ?? stats.score, best = Math.max(before, result?.monthBest ?? 0);
  const title = result?.newAllTimeBest && result.newMonthBest ? "Neuer Rekord!" : result?.newMonthBest ? "Neuer Bestwert!" : "Runde vorbei";
  const compare = !result ? null : !before && result.newMonthBest ? `Deine erste Wertung im ${month}` : score > before ? `${fmt(score - before)} mehr als dein alter Bestwert` : `noch ${fmt(before - score + 1)} bis zu einem neuen Bestwert`;
  const rows = result && best > 0 ? rankAround(best, result.rivals) : [];
  const place = result && best > 0 ? placeFor(best, result.rivals) : 0, climbed = before > 0 && place ? placeFor(before, rivalsBefore) - place : 0;
  const ahead = rows.find((r) => r.place === place - 1);
  const won = goals.filter((g) => g.score > before && g.score <= best).at(-1), next = goals.find((g) => g.score > best);
  const goal = won ?? next;
  return (
    <div className="mx-auto grid min-h-full w-full max-w-sm content-center gap-3 px-3 py-2 lg:max-w-5xl lg:grid-cols-2 lg:items-center lg:gap-x-14 short:max-w-3xl short:grid-cols-2 short:gap-x-6">
      <div className="text-center">
        <div className="mb-4 max-lg:[@media(max-height:760px)]:hidden short:hidden"><Stones pieces={["L", "T", "J"]} className="w-12 lg:w-24" /></div>
        <h2 className={`${TITLE} text-4xl lg:text-6xl short:text-2xl`}>{title}</h2>
        <p className="mt-2 text-6xl font-extrabold leading-none tabular-nums lg:mt-4 lg:text-8xl short:text-4xl"><span className="sr-only">{fmt(score)} Punkte</span><span aria-hidden><CountUp to={score} /></span></p>
        <div className="mt-3 min-h-8" role="status">
          {error ? <p className="text-sm font-bold text-[#ffc2ca]">{error}</p> : <p className="inline-block rounded-full bg-black/35 px-3.5 py-1.5 text-[13px] font-bold lg:text-base">{compare ?? "Wird gewertet …"}</p>}
        </div>
        <Actions wide {...{ result, error, score, onAgain, onRetry }} />
      </div>
      <div className="space-y-2.5 lg:space-y-4">
        {rows.length > 0 && (
          <section className={`${CARD} p-3 lg:p-5`}>
            <div className="mb-1 flex items-baseline justify-between gap-3 px-2"><h3 className="font-extrabold">Rangliste {month}</h3>{climbed > 0 && <span className="text-xs font-bold text-coin">+{climbed} {climbed === 1 ? "Platz" : "Plätze"}</span>}</div>
            <ol>
              {rows.map((r) => (
                <li key={r.place} className={`flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 font-bold ${r.rival ? "" : "bg-primary text-primary-ink"}`}>
                  <span className="w-6 tabular-nums">{r.place}.</span>
                  {r.rival && <Face src={r.rival.image} name={r.rival.name} size={26} />}
                  <span className="min-w-0 flex-1 truncate">{r.rival ? r.rival.name : score < best ? "Du, dein Bestwert" : "Du"}</span>
                  <span className="tabular-nums">{fmt(r.score)}</span>
                </li>
              ))}
            </ol>
            <p className="mt-1.5 text-center text-[13px] font-bold">{ahead ? `noch ${fmt(ahead.score - best + 1)} bis Platz ${ahead.place}` : "Du liegst vorn!"}</p>
          </section>
        )}
        {result && goal && (
          <section className={`${CARD} flex items-center gap-3 px-4 py-3`}>
            <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-full ${won ? "bg-coin text-[#3a2203]" : "bg-white/15 text-coin"}`}>{won ? <Check className="size-5" /> : <Target className="size-5" />}</span>
            <div><h3 className="font-bold leading-tight">{won ? `Monatsziel ${fmt(goal.score)} geschafft` : `noch ${fmt(goal.score - best)} bis zum Monatsziel`}</h3><p className={`text-[13px] ${SOFT}`}>{goal.label} am Monatsende</p></div>
          </section>
        )}
        <section className={`${CARD} px-2 py-3`}><Facts items={[{ value: stats.lines, label: "Linien" }, { value: stats.level, label: "Level" }, { value: time, label: "Zeit" }, { value: stats.quads, label: "Vierer" }]} /></section>
      </div>
      <Actions {...{ result, error, score, onAgain, onRetry }} />
    </div>
  );
}

/** „Nochmal“ steht am Handy ganz unten beim Daumen, am PC und im Querformat unter den Punkten */
function Actions({ wide = false, result, error, score, onAgain, onRetry }: { wide?: boolean; result: SubmitResult | null; error: string | null; score: number; onAgain: () => void; onRetry: () => void }) {
  return (
    <div className={wide ? "mt-7 hidden lg:block short:mt-2 short:block" : "mt-1 sticky bottom-0 bg-[linear-gradient(transparent,#120a2c_30%)] pt-3 lg:hidden short:hidden"}>
      {error && <button type="button" onClick={onRetry} className={`${SEC} mb-3 w-full max-w-sm`}>Nochmal senden</button>}
      <button type="button" data-pad-default onClick={onAgain} disabled={!result && !error} className={`${GO} w-full max-w-sm`}><RotateCcw className="size-5" /> Nochmal</button>
      <div className="mt-2 flex justify-center gap-6 text-sm font-bold">
        <Link href="/games/blocks" className="inline-flex min-h-11 items-center gap-2 hover:underline"><Trophy className="size-4" /> Rangliste</Link>
        <button type="button" onClick={() => void shareText(`Ich habe ${fmt(score)} Punkte bei OMA Blocks. Schaffst du mehr?`, `${window.location.origin}/games/blocks`, "Kopiert, füg es einfach irgendwo ein")} className="inline-flex min-h-11 items-center gap-2 hover:underline"><Send className="size-4" /> Teilen</button>
      </div>
    </div>
  );
}
