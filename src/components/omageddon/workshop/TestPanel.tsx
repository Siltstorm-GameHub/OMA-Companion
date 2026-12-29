"use client";
// OMAgeddon-Werkstatt — probespielen und vom Testspieler einschätzen lassen. Beides läuft nur im Browser

import { useEffect, useRef, useState } from "react";
import { Play, RotateCcw } from "lucide-react";
import { campaignPrint, cleanCampaign, waveCount, type Campaign } from "@/lib/omageddon/campaign";
import { DANGERS } from "@/lib/omageddon/data";
import { estimate, type Estimate } from "../trial";
import { BOX, GO, Group, HEAD, HINT, PILL, Switch, tile } from "./shell";

const RUNS = 12, LEVELS = [1, 3, 5];
/** Gewünschter Anteil gewonnener Läufe je Stufe, gemessen an den Kapiteln */
const TARGET: Record<number, [number, number]> = { 1: [0.75, 1], 3: [0.5, 0.95], 5: [0.2, 0.8] };
const verdict = ({ danger, wins, runs }: Estimate): -1 | 0 | 1 => { const [low, high] = TARGET[danger], share = wins / runs; return share < low ? 1 : share > high ? -1 : 0; };
const VERDICT = { [-1]: ["Eher zu leicht", "text-[#8fc7ff]", "bg-[#8fc7ff]"], 0: ["Passt", "text-[#8ff5cf]", "bg-[#8ff5cf]"], 1: ["Eher zu schwer", "text-[#ff9c6b]", "bg-[#ff9c6b]"] } as const;
/** Welle, in der am häufigsten Schluss war */
const mostLost = (lost: number[]): number | null => (lost.length ? [...new Set(lost)].sort((a, b) => lost.filter((x) => x === b).length - lost.filter((x) => x === a).length || a - b)[0] : null);

interface Measured { print: string; results: Estimate[] }
/** Bleibt im Speicher, solange die App offen ist: Nach dem Probespielen steht das Ergebnis noch da */
const kept = new Map<string, Measured>();
export interface Measure { shown: Measured | null; /** Fertige Läufe, null: läuft gerade nicht */ done: number | null; start: (c: Campaign) => void }

export function useMeasure(id: string): Measure {
  const [shown, setShown] = useState<Measured | null>(() => kept.get(id) ?? null), [done, setDone] = useState<number | null>(null);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const start = async (c: Campaign) => {
    const clean = cleanCampaign(c), next: Measured = { print: campaignPrint(clean), results: [] };
    setShown(null);
    setDone(0);
    for (const d of LEVELS) {
      const r = await estimate(clean, d, RUNS, () => alive.current, () => setDone((n) => (n ?? 0) + 1));
      if (!r) return;
      next.results = [...next.results, r];
      setShown({ ...next });
    }
    kept.set(id, next);
    setDone(null);
  };
  return { shown, done, start: (c) => void start(c) };
}

function Level({ r }: { r: Estimate }) {
  const [low, high] = TARGET[r.danger], [text, color, dot] = VERDICT[verdict(r)], share = (r.wins / r.runs) * 100, stop = mostLost(r.lost);
  return (
    <li>
      <p className="mb-1.5 flex items-baseline justify-between gap-2 font-bold"><span>Stufe {r.danger}: {DANGERS[r.danger - 1].name}</span><span className={color}>{text}</span></p>
      {/* 8px Rand: Der Punkt bleibt auch bei 0 und 100 Prozent ganz im Balken */}
      <div aria-hidden className="relative h-4 overflow-hidden rounded-full bg-black/60">
        <span className="absolute inset-y-0 border-x-2 border-[#8ff5cf] bg-[#8ff5cf]/25" style={{ left: `calc(${low * 100}% + ${8 - low * 16}px)`, right: `calc(${(1 - high) * 100}% + ${8 - (1 - high) * 16}px)` }} />
        <span className={`absolute inset-y-0 size-4 rounded-full ${dot}`} style={{ left: `calc(${share}% - ${(share / 100) * 16}px)` }} />
      </div>
      <p className="mt-1 text-xs text-white/80">{r.wins} von {r.runs} Läufen gewonnen, im Schnitt {Math.floor(r.seconds / 60)}:{String(r.seconds % 60).padStart(2, "0")} Minuten.{stop && ` Sonst war meist in Welle ${stop} Schluss.`}</p>
    </li>
  );
}

export function TestPanel({ c, from, danger, setFrom, setDanger, measure: { shown, done, start }, busy, onTry }: { c: Campaign; from: number; danger: number; setFrom: (n: number) => void; setDanger: (n: number) => void; measure: Measure; busy: boolean; onTry: () => void }) {
  const waves = waveCount(c.length), first = Math.min(from, waves), lost = shown?.results.flatMap((r) => r.lost) ?? [], top = mostLost(lost), peak = lost.filter((x) => x === top).length;
  const old = shown && done === null && shown.print !== campaignPrint(c);
  return (
    <div className="grid gap-3 split:min-h-0 split:grow split:grid-cols-2">
      <section className={`${BOX} flex flex-col gap-4 split:min-h-0 split:overflow-y-auto`}>
        <h2 className={HEAD}>Probespielen</h2>
        <Group label="Beginnen bei Welle">
          <div className="grid grid-cols-5 gap-2.5 p-0.5">{Array.from({ length: waves }, (_, i) => i + 1).map((n) => <button key={n} type="button" aria-pressed={n === first} aria-label={`Welle ${n}`} onClick={() => setFrom(n)} className={`${tile(n === first)} h-11 text-base!`}>{n}</button>)}</div>
        </Group>
        <Group label="Schwierigkeit" note={DANGERS[danger - 1].name}><Switch label="Schwierigkeit" value={danger} options={DANGERS.map((_, i) => [i + 1, `${i + 1}`] as const)} onChange={setDanger} /></Group>
        <button type="button" className={`${GO} min-h-12!`} disabled={busy} onClick={onTry}><Play size={17} fill="currentColor" aria-hidden /> {first === 1 ? "Von vorn spielen" : `Ab Welle ${first} spielen`}</button>
        <p className={HINT}>Alle Figuren und Waffen sind frei, gewertet wird nichts. {first > 1 && "Der Testspieler spielt bis dorthin vor, du übernimmst am Küchentisch davor. "}Danach kommst du hierher zurück.</p>
      </section>
      <section className={`${BOX} flex flex-col gap-4 split:min-h-0 split:overflow-y-auto`} aria-busy={done !== null}>
        <div><h2 className={HEAD}>Wie schwer ist sie?</h2><p className={HINT}>Der Testspieler spielt drei Stufen je {RUNS} Mal. Der helle Bereich ist das Ziel. Das ist nur ein grober Anhaltspunkt, dein eigenes Gefühl zählt mehr.</p></div>
        <button type="button" className={`${PILL} self-start`} disabled={done !== null} onClick={() => start(c)}>{shown || done !== null ? <RotateCcw size={16} aria-hidden /> : <Play size={16} aria-hidden />}<span className="tabular-nums">{done !== null ? `Testspieler spielt, ${done} von ${RUNS * LEVELS.length}` : shown ? "Nochmal messen" : "Testspieler loslassen"}</span></button>
        {old && <p className="text-sm font-bold text-coin">Du hast die Kampagne seit dieser Messung geändert.</p>}
        <ul className="space-y-4 text-sm" aria-live="polite">{shown?.results.map((r) => <Level key={r.danger} r={r} />)}</ul>
        {shown && done === null && top && (
          <div>
            <h3 className="mb-2 text-xs font-bold text-white/90">Hier war für den Testspieler Schluss, je Welle</h3>
            <ol className="flex items-end gap-1.5">
              {Array.from({ length: waves }, (_, i) => i + 1).map((n) => { const v = lost.filter((x) => x === n).length; return <li key={n} aria-label={`Welle ${n}: ${v} Mal`} className="flex grow basis-0 flex-col items-center gap-1 text-xs font-bold tabular-nums"><span aria-hidden className="text-white/75">{v || ""}</span><span aria-hidden className={`w-full rounded-t-md ${n === top ? "bg-[#ff9c6b]" : "bg-coin"}`} style={{ height: `${3 + (v / peak) * 70}px` }} /><span aria-hidden>{n}</span></li>; })}
            </ol>
            <p className="mt-2 text-sm">Welle {top} ist die größte Hürde.{shown.results.some((r) => verdict(r) === 1) && " Weniger Andrang oder leichtere Gegner helfen."}</p>
          </div>
        )}
      </section>
    </div>
  );
}
