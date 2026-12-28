"use client";
// OMAgeddon-Workshop — probespielen und vom Testspieler einschätzen lassen. Beides läuft nur im Browser

import { useEffect, useRef, useState } from "react";
import { Play } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { cleanCampaign, waveCount, type Campaign } from "@/lib/omageddon/campaign";
import { DANGERS } from "@/lib/omageddon/data";
import { estimate, type Estimate } from "../trial";

const RUNS = 12;
/** Gewünschter Anteil gewonnener Läufe je Stufe, gemessen an den Kapiteln */
const TARGET: Record<number, [number, number]> = { 1: [0.75, 1], 3: [0.5, 0.95], 5: [0.2, 0.8] };
const verdict = ({ danger, wins, runs }: Estimate): string => { const [low, high] = TARGET[danger], share = wins / runs; return share < low ? "eher zu schwer" : share > high ? "eher zu leicht" : "passt"; };

export function TestPanel({ c, busy, onTry }: { c: Campaign; busy: boolean; onTry: (from: number, danger: number) => void }) {
  const [from, setFrom] = useState(1);
  const [danger, setDanger] = useState(1);
  const [results, setResults] = useState<Estimate[]>([]);
  const [running, setRunning] = useState(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const waves = waveCount(c.length);
  const measure = async () => {
    const clean = cleanCampaign(c);
    setRunning(true);
    setResults([]);
    for (const d of [1, 3, 5]) {
      const r = await estimate(clean, d, RUNS, () => alive.current);
      if (!r) return;
      setResults((old) => [...old, r]);
    }
    setRunning(false);
  };
  return (
    <div className="space-y-4">
      <section className="space-y-3 rounded-card border border-line bg-surface p-4 sm:p-5">
        <h2 className="font-bold text-fg">Probespielen</h2>
        <p className="text-sm text-muted">Alle Figuren und Waffen sind frei, gewertet wird nichts. Startest du bei einer späteren Welle, spielt der Testspieler bis dorthin vor, und du übernimmst am Küchentisch davor. Dein Entwurf wird vorher gespeichert.</p>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1.5 text-sm font-semibold text-fg">Beginnen bei
            <Select size="md" className="h-11 font-normal" value={Math.min(from, waves)} onChange={(e) => setFrom(Number(e.target.value))}>{Array.from({ length: waves }, (_, i) => <option key={i} value={i + 1}>Welle {i + 1}</option>)}</Select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold text-fg">Schwierigkeit
            <Select size="md" className="h-11 font-normal" value={danger} onChange={(e) => setDanger(Number(e.target.value))}>{DANGERS.map((d, i) => <option key={d.name} value={i + 1}>Stufe {i + 1}: {d.name}</option>)}</Select>
          </label>
          <Button disabled={busy} icon={<Play className="size-4" />} onClick={() => onTry(Math.min(from, waves), danger)}>Probespielen</Button>
        </div>
      </section>
      <section className="space-y-3 rounded-card border border-line bg-surface p-4 sm:p-5">
        <h2 className="font-bold text-fg">Wie schwer ist sie?</h2>
        <p className="text-sm text-muted">Der Testspieler spielt die Kampagne auf drei Stufen je {RUNS} Mal. Das ist nur ein grober Anhaltspunkt, dein eigenes Gefühl zählt mehr.</p>
        <Button variant="secondary" loading={running} onClick={() => void measure()}>{running ? "Testspieler spielt" : "Testspieler loslassen"}</Button>
        <ul className="space-y-1.5 text-sm" aria-live="polite">
          {results.map((r) => <li key={r.danger} className="text-muted"><b className="font-semibold text-fg">Stufe {r.danger}: {verdict(r)}.</b> {r.wins} von {r.runs} Läufen gewonnen, im Schnitt {Math.floor(r.seconds / 60)}:{String(r.seconds % 60).padStart(2, "0")} Minuten.</li>)}
        </ul>
      </section>
    </div>
  );
}
