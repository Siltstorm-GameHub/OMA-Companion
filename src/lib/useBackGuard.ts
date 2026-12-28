"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";

/**
 * Zurück-Taste absichern, solange etwas verloren ginge (laufendes Spiel, ungespeicherte Änderungen).
 * Überall sonst führt „Zurück“ ganz normal zur vorigen Seite.
 *
 * Solange `active` gilt, liegt ein zweiter Verlaufseintrag derselben Seite oben. „Zurück“ nimmt nur ihn weg und fragt `onBack`:
 * `true` = erledigt (z. B. pausiert), man bleibt. Ein Text = Hinweis zeigen, erst ein zweites „Zurück“ kurz danach geht wirklich.
 * Ist nichts mehr zu schützen, wird der übrig gebliebene Eintrag still übersprungen.
 */
export function useBackGuard(active: boolean, onBack: () => true | string) {
  const latest = useRef(onBack);
  useEffect(() => { latest.current = onBack; });
  useEffect(() => {
    if (!active) return;
    const ask = () => latest.current();
    guards.push(ask);
    if (!window.history.state?.omaGuard) addEntry();
    return () => { guards.splice(guards.indexOf(ask), 1); };
  }, [active]);
}

const guards: (() => true | string)[] = [];
const CONFIRM_MS = 4000;
let warnedAt = -CONFIRM_MS;
/** Liegt gerade der Schutz-Eintrag oben? */
let onGuard = false;

function addEntry() {
  // „manual“: beim Zurücknehmen des Eintrags soll die Seite nicht springen
  window.history.replaceState({ ...window.history.state, omaBase: true }, "");
  window.history.scrollRestoration = "manual";
  window.history.pushState({ omaGuard: true }, "");
  window.history.scrollRestoration = "auto";
  onGuard = true;
}

/** Einmal in der App eingehängt (layout.tsx) */
export function BackGuardListener() {
  useEffect(() => {
    onGuard = !!window.history.state?.omaGuard;
    const onPop = (e: PopStateEvent) => {
      const fromGuard = onGuard;
      onGuard = !!e.state?.omaGuard;
      if (!fromGuard || !e.state?.omaBase) return;
      const ask = guards.at(-1);
      // Zweites „Zurück“ nach dem Hinweis: gehen
      if (!ask || performance.now() - warnedAt < CONFIRM_MS) { warnedAt = -CONFIRM_MS; window.history.back(); return; }
      const answer = ask();
      if (answer !== true) { warnedAt = performance.now(); toast(answer, { id: "zurueck", duration: CONFIRM_MS }); }
      addEntry();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  return null;
}
