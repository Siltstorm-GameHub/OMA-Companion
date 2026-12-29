"use client";
// ============================================
// OMA Blocks — Live-Turnier: Verlauf, Tabellen, Siegerehrung + Polling-Hook
// ============================================

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { fireConfetti } from "@/components/ConfettiTrigger";
import { Check, ChevronDown, Crown } from "@/components/icons";
import { MAX_ROOM_PLAYERS } from "@/lib/blocks/protocol";
import { PLACE_POINTS, advanceCount, type StageView, type StandingRow, type TournamentState } from "@/lib/blocks/tournament-shared";
import { CARD, Face, SOFT, TITLE } from "./ui";
import { PodiumSteps } from "./VersusScreens";

/** Fragt den Turnierstand regelmäßig ab (solange das Turnier nicht beendet ist). */
export function useTournamentState(eventId: string | null, intervalMs = 5000): [TournamentState | null, () => Promise<void>] {
  const [state, setState] = useState<TournamentState | null>(null);
  const load = useCallback(async () => {
    if (!eventId) return;
    try {
      const res = await fetch(`/api/blocks/tournaments/${eventId}`, { cache: "no-store" });
      if (res.ok) setState(await res.json());
    } catch {
      /* nächster Versuch beim nächsten Takt */
    }
  }, [eventId]);
  const done = state?.phase === "done";
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    if (done || !eventId) return;
    // Hintergrund-Tabs überspringen den Takt — spart Function-Aufrufe.
    const t = setInterval(() => { if (!document.hidden) void load(); }, intervalMs);
    return () => clearInterval(t);
  }, [load, intervalMs, done, eventId]);
  return [state, load];
}

/** Wo das Turnier steht: Vorrunde, Finale, Sieger. Bis 8 Spieler gibt es keine Vorrunde. */
export function TournamentPath({ state }: { state: TournamentState }) {
  const direct = state.phase === "pending" ? state.eligibleCount <= MAX_ROOM_PLAYERS : state.groups.length === 0;
  const steps = [...(direct ? [] : [["groups", "Vorrunde"]]), ["final", "Finale"], ["done", "Sieger"]];
  const at = steps.findIndex(([id]) => id === state.phase);
  return (
    <ol aria-label="Turnierverlauf" className="flex items-start">
      {steps.map(([id, label], i) => {
        const past = i < at || state.phase === "done", now = i === at && !past;
        return (
          <li key={id} aria-current={i === at ? "step" : undefined} className="relative flex flex-1 flex-col items-center gap-1 text-center text-[13px] font-bold">
            {i > 0 && <span aria-hidden className={`absolute top-4 right-1/2 -z-0 h-1 w-full -translate-y-1/2 ${i <= at ? "bg-primary" : "bg-white/20"}`} />}
            <span className={`relative grid size-8 place-items-center rounded-full border-2 ${past ? "border-primary bg-primary text-primary-ink" : now ? "border-white bg-white text-[#2c1b66]" : "border-white/30 bg-[#2c1b66]"}`}>{id === "done" ? <Crown className="size-4" /> : past ? <Check className="size-4" /> : i + 1}</span>
            <span className={i <= at ? "" : SOFT}>{label}</span>
            {now && <span className={`-mt-1 text-xs font-semibold ${SOFT}`}>läuft</span>}
          </li>
        );
      })}
    </ol>
  );
}

function Table({ rows, viewerId, cut = 0 }: { rows: StandingRow[]; viewerId: string | null; /** So viele kommen weiter, 0 = keine Linie */ cut?: number }) {
  return (
    <table className="w-full table-fixed text-sm">
      <thead className={`text-xs ${SOFT}`}><tr><th scope="col" className="w-8 pb-1 text-left font-semibold"><span className="sr-only">Platz</span></th><th scope="col" className="pb-1 text-left font-semibold">Name</th><th scope="col" className="w-12 pb-1 text-right font-semibold">Siege</th><th scope="col" className="w-22 pb-1 text-right font-semibold">Punkte</th></tr></thead>
      {[rows.slice(0, cut || rows.length), cut ? rows.slice(cut) : []].map((part, k) => part.length > 0 && (
        <tbody key={k}>
          {k === 1 && <tr><td colSpan={4} className="py-1"><span className="flex items-center gap-2 text-xs font-bold text-primary"><span aria-hidden className="h-0.5 flex-1 bg-primary" />{cut === 1 ? "Platz 1 kommt" : `Plätze 1 bis ${cut} kommen`} ins Finale<span aria-hidden className="h-0.5 flex-1 bg-primary" /></span></td></tr>}
          {part.map((r, i) => {
            const mine = r.userId === viewerId, cell = `py-1.5 ${mine ? "bg-white/16" : ""}`;
            return (
              <tr key={r.userId} className={k === 1 ? "text-white/75" : "font-semibold"}>
                <td className={`${cell} rounded-l-xl pl-2 font-extrabold tabular-nums`}>{k * cut + i + 1}</td>
                <td className={cell}><span className="flex items-center gap-2"><Face src={r.image} name={r.name} size={28} className="border-2 border-white" /><span className="truncate">{mine ? "Du" : r.name}</span><Moved by={r.moved} /></span></td>
                <td className={`${cell} text-right tabular-nums`}>{r.wins}</td>
                <td className={`${cell} rounded-r-xl pr-2 text-right font-extrabold tabular-nums`}>{!!r.gained && <span className="mr-1.5 text-xs text-primary"><span className="sr-only">zuletzt </span>+{r.gained}</span>}{r.points}</td>
              </tr>
            );
          })}
        </tbody>
      ))}
    </table>
  );
}

/** Pfeil: in der letzten Runde in der Tabelle gestiegen oder gefallen */
function Moved({ by }: { by?: number }) {
  if (!by) return null;
  return <span className={`shrink-0 text-xs font-extrabold ${by > 0 ? "text-primary" : "text-[#ffb3bd]"}`}><span aria-hidden>{by > 0 ? "▲" : "▼"}{Math.abs(by)}</span><span className="sr-only">{by > 0 ? "gestiegen um " : "gefallen um "}{Math.abs(by)}</span></span>;
}

function StageCard({ stage, viewerId, cut = 0 }: { stage: StageView; viewerId: string | null; cut?: number }) {
  const done = stage.roundsPlayed >= stage.rounds;
  return (
    <section className={`${CARD} p-4`}>
      <h3 className="mb-2 flex items-baseline justify-between gap-2 text-lg font-extrabold">{stage.label}<span className={`text-[13px] font-semibold ${SOFT}`}>{done ? "Alle Runden gespielt" : stage.roundsPlayed ? `${stage.roundsPlayed} von ${stage.rounds} Runden gespielt` : "Noch keine Runde gespielt"}</span></h3>
      <Table rows={stage.rows} viewerId={viewerId} cut={cut < stage.rows.length ? cut : 0} />
    </section>
  );
}

/** Siegerehrung: großes Treppchen, Konfetti beim ersten Ansehen */
export function Ceremony({ state, viewerId }: { state: TournamentState; viewerId: string | null }) {
  const [first] = state.ranking, key = `blocks-turnier-gefeiert:${state.eventId}`, some = !!first;
  useEffect(() => {
    if (!some) return;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
    } catch { /* ohne Speicher gibt es eben jedes Mal Konfetti */ }
    fireConfetti();
  }, [some, key]);
  if (!first) return null;
  return (
    <section className="mx-auto w-full max-w-md text-center">
      <h2 className={`${TITLE} mb-6 text-4xl text-balance sm:text-5xl`}>{first.userId === viewerId ? "Du gewinnst das Turnier!" : `${first.name} gewinnt das Turnier!`}</h2>
      <PodiumSteps meId={viewerId} placed={state.ranking.slice(0, 3).map((r, i) => ({ id: r.userId, place: i + 1, name: r.name, image: r.image }))} />
    </section>
  );
}

export default function TournamentStandings({ state, viewerId }: { state: TournamentState; viewerId: string | null }) {
  const groupCount = state.groups.length, done = state.phase === "done";
  const groups = <div className="grid gap-4 md:grid-cols-2">{state.groups.map((g) => <StageCard key={g.label} stage={g} viewerId={viewerId} cut={advanceCount(groupCount, state.advancePerGroup)} />)}</div>;
  return (
    <div className="space-y-4">
      {done && state.ranking.length > 0 && <section className={`${CARD} mx-auto max-w-2xl p-4`}><h3 className="mb-2 text-lg font-extrabold">Endstand</h3><ol className="gap-x-6 sm:columns-2">{state.ranking.map((r, i) => <li key={r.userId} className={`flex break-inside-avoid items-center gap-2.5 rounded-xl px-2 py-1.5 text-sm font-semibold ${r.userId === viewerId ? "bg-white/16" : ""}`}><span className="w-6 font-extrabold tabular-nums">{i + 1}.</span><Face src={r.image} name={r.name} size={28} className="border-2 border-white" /><span className="truncate">{r.userId === viewerId ? "Du" : r.name}</span></li>)}</ol></section>}
      {state.final && (done ? <Fold title="Tabelle vom Finale"><StageCard stage={state.final} viewerId={viewerId} /></Fold> : <StageCard stage={state.final} viewerId={viewerId} />)}
      {groupCount > 0 && (state.phase === "groups" ? groups : <Fold title="Tabellen der Vorrunde">{groups}</Fold>)}
      <Fold title="So gibt es Punkte">
        <ul className="flex flex-wrap gap-2">{PLACE_POINTS.slice(0, 5).map((p, i) => <li key={i} className="rounded-full bg-white/12 px-3 py-1 text-sm font-semibold">Platz {i + 1}: {p} Punkte</li>)}<li className="rounded-full bg-white/12 px-3 py-1 text-sm font-semibold">Ab Platz 6: 1 Punkt</li></ul>
        <p className={`mt-2 text-sm ${SOFT}`}>Die Punkte gibt es in jeder Runde. Bei gleich vielen Punkten zählen die Siege, danach die durchschnittliche Platzierung.</p>
      </Fold>
    </div>
  );
}

function Fold({ title, children }: { title: string; children: ReactNode }) {
  return <details className="group/fold"><summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 text-sm font-bold">{title} <ChevronDown className="size-4 transition group-open/fold:rotate-180" /></summary><div className="pt-1">{children}</div></details>;
}
