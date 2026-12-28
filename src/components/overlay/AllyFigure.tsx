"use client";

import { useEffect, useState } from "react";
import type { AlertPhase } from "./AlertCard";
import type { AllyBeat } from "./allyPoses";
import type { AllyOccasion } from "./allyRules";

/** Erst steht die Meldung, dann lugt er hervor */
const START_MS = 500;

/** Es gibt nur einen ALLY: Wer zuerst dran ist, behält ihn, eine zweite Meldung läuft solange ohne ihn. */
let onStage: object | null = null;

/**
 * ALLY über einer Meldung im Stream: spielt seinen Auftritt (allyPoses.ts) ab und duckt sich in der Phase "out" weg.
 * Liegt neben der Meldung in einem Element mit position: relative; `style` setzt Breite und Platz seiner Unterkante.
 * `full`: ganz zu sehen, für Meldungen ohne Kante zum Verstecken. Die Zeichnungen laden erst, wenn er gebraucht wird.
 */
export default function AllyFigure({ occasion, amount, phase, full = false, style }: {
  occasion: AllyOccasion; amount: number | null; phase: AlertPhase; full?: boolean; style?: React.CSSProperties;
}) {
  const [show, setShow] = useState<{ beat: AllyBeat; css: string } | null>(null);
  useEffect(() => {
    if (onStage) return;
    const me = onStage = {};
    const timers: ReturnType<typeof setTimeout>[] = [];
    let gone = false;
    import("./allyPoses").then(({ allyAct, ALLY_CSS }) => {
      if (gone) return;
      let at = START_MS;
      for (const beat of allyAct(occasion, amount)) {
        timers.push(setTimeout(() => setShow({ beat, css: ALLY_CSS }), at));
        at += beat.ms ?? 0;
      }
    }).catch(() => { /* ohne ALLY läuft die Meldung ganz normal */ });
    return () => { gone = true; timers.forEach(clearTimeout); if (onStage === me) onStage = null; };
  }, [occasion, amount]);

  if (!show) return null;
  return (
    <div aria-hidden className={`ally-window ${full ? "ally-full" : ""}`} style={style}>
      <style>{show.css}</style>
      <div className={`ally-body ${phase === "out" ? "ally-out" : ""}`}>
        {/* Eigene, fest eingebaute Zeichnung; von außen kommt nur eine Zahl hinein (signNumber) */}
        <div className={show.beat.className} dangerouslySetInnerHTML={{ __html: show.beat.svg }} />
      </div>
    </div>
  );
}
