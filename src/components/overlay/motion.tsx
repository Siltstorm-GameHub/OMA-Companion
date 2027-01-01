"use client";

/**
 * Positionierung, Bewegung und Rotation der Overlay-Kacheln — gemeinsam für alle Overlay-Arten.
 */
import { useEffect, useRef, useState } from "react";
import { EDGE_MARGIN, PANEL_FADE_MS, CYCLE_FADE_MS, type ElementCycle } from "./types";

export type PanelPhase = "enter" | "settled" | "leave";

/** Absolute Positionierung aus einer frei gezogenen Layout-Koordinate (Prozent von 1920×1080).
 *  Fehlt die Koordinate (Element aktiviert, aber noch nie positioniert), fällt es auf die
 *  Standard-Ecke oben rechts zurück statt unsichtbar zu bleiben. */
export function elementPositionStyle(pos: { x: number; y: number } | undefined): React.CSSProperties {
  if (!pos) return { position: "absolute", top: EDGE_MARGIN, right: EDGE_MARGIN };
  return { position: "absolute", left: `${pos.x}%`, top: `${pos.y}%` };
}

/** Opacity/Blur/Versatz für eine Rotations-Phase: "enter" kommt leicht von unten verschwommen
 *  herein, "leave" wandert nach oben weiter und verschwimmt wieder — zusammen eine klare
 *  Bewegungsrichtung statt eines reinen Stand-Fades. */
export function panelMotionStyle(phase: PanelPhase): React.CSSProperties {
  if (phase === "settled") {
    return { opacity: 1, filter: "none", transform: "none" }; // wirklich „none“: blur(0px) legt die Kachel dauerhaft in eine eigene, unscharf skalierte Ebene
  }
  const offset = phase === "enter" ? 40 : -40;
  return { opacity: 0, filter: "blur(16px)", transform: `translateY(${offset}px) scale(0.9)` };
}

/** Kombiniert die Kachel-Eigenskalierung (Größe, per Einstellungen frei wählbar) mit dem
 *  Crossfade der Stapel-Rotation (`panelMotionStyle`) und dem Sichtbarkeits-Zyklus
 *  (`useVisibilityCycles`) zu EINEM Style-Objekt für die jeweils innerste Kachel-Hülle.
 *  Skalierung per CSS-Transform statt fester Pixelgrößen, damit der komplette Kachelinhalt
 *  (Schrift, Avatare, Abstände) automatisch proportional mitwächst/-schrumpft. */
export function combinedElementStyle(motion: React.CSSProperties, scale: number | undefined, cycleVisible: boolean): React.CSSProperties {
  const s = scale ?? 1;
  const cycleScale = cycleVisible ? 1 : 0.92;
  const motionTransform = typeof motion.transform === "string" && motion.transform !== "none" ? motion.transform : "";
  const size = s * cycleScale === 1 ? "" : `scale(${s * cycleScale})`;
  const motionOpacity = typeof motion.opacity === "number" ? motion.opacity : 1;
  return {
    ...motion,
    transform: `${motionTransform} ${size}`.trim() || "none",
    transformOrigin: "top left",
    opacity: motionOpacity * (cycleVisible ? 1 : 0),
    filter: cycleVisible ? motion.filter ?? "none" : "blur(14px)",
    transition: `${motion.transition ? `${motion.transition}, ` : ""}opacity ${CYCLE_FADE_MS}ms ease, filter ${CYCLE_FADE_MS}ms ease, transform ${CYCLE_FADE_MS}ms cubic-bezier(0.16,1,0.3,1)`,
    pointerEvents: cycleVisible ? undefined : "none",
  };
}

/** Ob-sichtbar-Zustand je Element mit konfiguriertem Sichtbarkeits-Zyklus — EIN Hook für alle
 *  Elemente (React verbietet Hooks in einer Schleife mit wechselnder Anzahl, siehe
 *  useStackedElements weiter unten für dasselbe Muster), verwaltet intern einen Timer je
 *  Element. Elemente ohne `cycle`-Konfiguration gelten immer als sichtbar. */
export function useVisibilityCycles<K extends string>(cycles: Partial<Record<K, ElementCycle>>): Record<K, boolean> {
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const sig = Object.entries(cycles).map(([k, c]) => `${k}:${(c as ElementCycle).onSec}-${(c as ElementCycle).offSec}`).sort().join("|");

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];

    for (const [key, cfg] of Object.entries(cycles) as [string, ElementCycle][]) {
      const onMs = Math.max(2, cfg.onSec) * 1000;
      const offMs = Math.max(2, cfg.offSec) * 1000;
      let isOn = true;
      const tick = () => {
        isOn = !isOn;
        setVisible(v => ({ ...v, [key]: isOn }));
        timers.push(setTimeout(tick, isOn ? onMs : offMs));
      };
      timers.push(setTimeout(tick, onMs));
    }
    // Zyklus geändert oder ausgeschaltet: wieder sichtbar, sonst bliebe eine gerade ausgeblendete Kachel für immer weg
    return () => { timers.forEach(clearTimeout); setVisible({}); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  return visible as Record<K, boolean>;
}

/** Einmal eingebettete Keyframes für alle Bewegungs-Akzente im Overlay: Live-Puls, Score-Pop
 *  bei Änderung, Sieger-Glow, Kachel-Entrance bei neuem Match, sanftes Atmen der Ränder. */
export function MotionStyles() {
  return (
    <style>{`
      @keyframes oma-pulse    { 0%,100% { opacity: 1; } 50% { opacity: 0.35; } }
      @keyframes oma-flip-out { from { transform: perspective(900px) rotateY(0deg); } to { transform: perspective(900px) rotateY(90deg); } }
      @keyframes oma-flip-in  { from { transform: perspective(900px) rotateY(-90deg); } to { transform: perspective(900px) rotateY(0deg); } }
      .oma-flip-out { animation: oma-flip-out 480ms cubic-bezier(0.5,0,0.9,0.5) forwards; }
      .oma-flip-in  { animation: oma-flip-in 480ms cubic-bezier(0.1,0.5,0.4,1) both; }
      @keyframes oma-pop      { 0% { transform: scale(0.6); opacity: 0; } 65% { transform: scale(1.18); } 100% { transform: scale(1); opacity: 1; } }
      @keyframes oma-flare    { 0% { box-shadow: 0 0 0 0 rgba(var(--oma-accent-rgb, 45,212,191),0); } 25% { box-shadow: 0 0 28px 6px rgba(var(--oma-accent-rgb, 45,212,191),0.55); } 100% { box-shadow: 0 0 0 0 rgba(var(--oma-accent-rgb, 45,212,191),0); } }
      @keyframes oma-slidein  { from { opacity: 0; transform: translateY(10px) scale(0.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
      @keyframes oma-breathe  { 0%,100% { opacity: 0.55; } 50% { opacity: 1; } }
      @keyframes oma-live-ring { 0% { transform: scale(1); opacity: 0.75; } 100% { transform: scale(2.8); opacity: 0; } }
      @keyframes oma-zoom-in  { from { opacity: 0; transform: scale(0.96); } to { opacity: 1; transform: scale(1); } }
      @keyframes oma-zoom-out { from { opacity: 1; transform: scale(1); } to { opacity: 0; transform: scale(0.96); } }
      .oma-anim-zoomin  { animation: oma-zoom-in 550ms cubic-bezier(0.16,1,0.3,1); }
      .oma-anim-zoomout { animation: oma-zoom-out 500ms cubic-bezier(0.4,0,1,1) both; }
      .oma-anim-pop     { animation: oma-pop 420ms cubic-bezier(0.16,1,0.3,1) both; }
      .oma-anim-flare   { animation: oma-flare 1100ms ease-out; }
      .oma-anim-slidein { animation: oma-slidein 480ms cubic-bezier(0.16,1,0.3,1) both; }
      .oma-anim-breathe { animation: oma-breathe 3.2s ease-in-out infinite; }
      .oma-live-ring    { animation: oma-live-ring 1.3s cubic-bezier(0,0,0.2,1) infinite; }
      /* Leicht-Modus für schwächere PCs: Glas-/Unschärfe-Effekte sind in der OBS-Browserquelle
         mit Abstand am teuersten (jede Kachel rechnet den Hintergrund jedes Frames neu), dazu
         Dauer-Animationen wie Atmen, Live-Ring und rotierende Rang-Ringe. Ein- und Ausblenden
         bleibt erhalten, nur ohne Unschärfe. */
      .oma-lite, .oma-lite * { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }
      .oma-lite * { filter: none !important; }
      .oma-lite .oma-anim-breathe, .oma-lite .oma-live-ring, .oma-lite .rr-ring-layer::before, .oma-lite .rr-apex { animation: none !important; }
      @media (prefers-reduced-motion: reduce) {
        .oma-anim-pop, .oma-anim-flare, .oma-anim-slidein, .oma-anim-breathe, .oma-live-ring, .oma-anim-zoomin, .oma-anim-zoomout { animation: none !important; }
      }
    `}</style>
  );
}

export type ElementSlot<K extends string> = { key: K; phase: PanelPhase };
export type StackBuckets<K extends string> = Record<string, { pos: { x: number; y: number }; keys: K[] }>;

/** Rotation als Crossfade für eine zur Laufzeit variable Anzahl gleichzeitiger Stapel (ein
 *  Stapel pro eindeutiger Layout-Position): die neue Kachel blendet ein, während die alte noch
 *  ausblendet ("previous") — kein Zeitpunkt, an dem beide unsichtbar sind. React verbietet,
 *  Hooks in einer Schleife mit wechselnder Anzahl aufzurufen, daher EIN Hook, der intern eine
 *  Map von Position auf Rotations-Zustand führt. Beide Seiten starten aus ihrem Zielzustand und
 *  flippen einen Tick später (setTimeout 30ms, der Browser braucht einen Paint dazwischen, sonst
 *  überspringt er die CSS-Transition) gleichzeitig in ihre Endposition. */
export function useStackedElements<K extends string>(buckets: StackBuckets<K>, rotateSeconds: number, hidden?: (key: K) => boolean) {
  const [active, setActive] = useState<Record<string, ElementSlot<K>>>({});
  const [previous, setPrevious] = useState<Record<string, ElementSlot<K> | null>>({});

  // Stapel haben sich geändert — Zustand während des Renders neu aufsetzen statt in einem Effect
  // (react.dev "Adjusting state on prop change"). Startwert "" statt bucketsSig, damit auch ein
  // bereits beim ersten Render vorhandener Stapel (Startzustand vom Server) sofort initialisiert wird.
  const bucketsSig = Object.entries(buckets).map(([pos, b]) => `${pos}=${b.keys.join(",")}`).sort().join("|");
  const [prevSig, setPrevSig] = useState("");
  if (bucketsSig !== prevSig) {
    setPrevSig(bucketsSig);
    // Neu dazugekommene Kachel (z. B. gerade eingeschaltet) zuerst zeigen, sonst die erste sichtbare
    const known = new Set(prevSig.split("|").flatMap(s => (s.split("=")[1] ?? "").split(",")));
    const initActive: Record<string, ElementSlot<K>> = {};
    for (const [pos, b] of Object.entries(buckets)) {
      if (b.keys.length) initActive[pos] = { key: (prevSig ? b.keys.find(k => !known.has(k) && !hidden?.(k)) : undefined) ?? b.keys.find(k => !hidden?.(k)) ?? b.keys[0], phase: "settled" };
    }
    setActive(initActive);
    setPrevious({});
  }

  // Ausgeblendete Kacheln bekommen keine Zeit in der Rotation; wird eine wieder eingeblendet, ist sie sofort dran.
  const hiddenSig = Object.values(buckets).flatMap(b => b.keys).filter(k => hidden?.(k)).sort().join(",");
  const activeRef = useRef(active);
  useEffect(() => { activeRef.current = active; }, [active]);
  const wasHidden = useRef(hiddenSig);

  useEffect(() => {
    const showMs = Math.max(4, rotateSeconds) * 1000;
    const off = new Set(hiddenSig.split(","));
    const before = new Set(wasHidden.current.split(","));
    wasHidden.current = hiddenSig;
    const intervals: ReturnType<typeof setInterval>[] = [];
    const timeouts: ReturnType<typeof setTimeout>[] = [];
    /** Kachel wechseln: Die alte blendet aus, während die neue einblendet. */
    const go = (pos: string, key: K) => {
      const curr = activeRef.current[pos];
      setPrevious(p => ({ ...p, [pos]: curr ? { key: curr.key, phase: "settled" } : null }));
      setActive(a => ({ ...a, [pos]: { key, phase: "enter" } }));
      timeouts.push(setTimeout(() => {
        setPrevious(p => (p[pos] ? { ...p, [pos]: { key: p[pos]!.key, phase: "leave" } } : p));
        setActive(a => (a[pos] ? { ...a, [pos]: { key: a[pos].key, phase: "settled" } } : a));
      }, 30));
      timeouts.push(setTimeout(() => {
        setPrevious(p => ({ ...p, [pos]: null }));
      }, 30 + PANEL_FADE_MS));
    };
    // Bricht eine Änderung einen laufenden Wechsel ab, fehlten dessen Zeitgeber: Zustand gleich abschließen
    timeouts.push(setTimeout(() => {
      setPrevious(p => (Object.values(p).some(Boolean) ? {} : p));
      setActive(a => (Object.values(a).some(s => s.phase !== "settled")
        ? Object.fromEntries(Object.entries(a).map(([pos, s]) => [pos, { ...s, phase: "settled" as const }])) : a));
      for (const [pos, b] of Object.entries(buckets)) {
        if (b.keys.length <= 1) continue;
        const curr = activeRef.current[pos]?.key;
        const back = b.keys.find(k => before.has(k) && !off.has(k));
        const target = back ?? (curr && off.has(curr) ? nextShown(b.keys, curr, off) : null);
        if (target && target !== curr) go(pos, target);
      }
    }, 0));

    for (const [pos, b] of Object.entries(buckets)) {
      if (b.keys.length <= 1) continue;
      const items = b.keys;
      intervals.push(setInterval(() => {
        const curr = activeRef.current[pos]?.key;
        const next = nextShown(items, curr, off);
        if (next && next !== curr) go(pos, next);
      }, showMs));
    }

    return () => {
      intervals.forEach(clearInterval);
      timeouts.forEach(clearTimeout);
    };
    // `buckets` bewusst nicht in den Deps: jeder Render erzeugt ein neues Objekt mit gleichem
    // Inhalt, das würde die Rotation ständig neu starten. bucketsSig fängt echte Änderungen ab.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bucketsSig, rotateSeconds, hiddenSig]);

  return { active, previous };
}

/** Nächste nicht ausgeblendete Kachel im Stapel (nach der letzten wieder die erste); null = alle ausgeblendet. */
export function nextShown<K extends string>(items: readonly K[], current: K | undefined, hidden: ReadonlySet<string>): K | null {
  const from = current ? items.indexOf(current) : -1;
  for (let i = 1; i <= items.length; i++) {
    const key = items[(from + i) % items.length];
    if (!hidden.has(key)) return key;
  }
  return null;
}

/**
 * Index für Kacheln, die intern durch mehrere Einträge rotieren (nächste Events, Community-Kachel).
 * Zwei Modi, je nachdem ob für die Kachel ein Sichtbarkeits-Zyklus (`hasCycle`) gesetzt ist:
 * - Ohne Zyklus: freilaufender Timer im `rotateSeconds`-Takt wie die übrigen Overlay-Elemente.
 * - Mit Zyklus: bei jedem Off→On-Wechsel genau einen weiter — ein freilaufender Timer würde auch
 *   während der unsichtbaren Phase weiterzählen und je nach Fensterlänge Einträge überspringen.
 * `itemsKey` ändert sich, wenn die Einträge wechseln → von vorn beginnen. `fadeIn` steuert einen
 * kurzen Ausblend-/Einblend-Übergang beim Weiterschalten.
 */
export function useRotatingIndex(count: number, itemsKey: string, rotateSeconds: number, isVisible: boolean, hasCycle: boolean) {
  const [index, setIndex] = useState(0);
  const [fadeIn, setFadeIn] = useState(true);
  const advance = () => {
    setFadeIn(false);
    setTimeout(() => {
      setIndex(i => (i + 1) % Math.max(1, count));
      setFadeIn(true);
    }, 250);
  };

  const [prevKey, setPrevKey] = useState(itemsKey);
  if (itemsKey !== prevKey) {
    setPrevKey(itemsKey);
    setIndex(0);
    setFadeIn(true);
  }

  const wasVisibleRef = useRef(isVisible);
  useEffect(() => {
    const wasVisible = wasVisibleRef.current;
    wasVisibleRef.current = isVisible;
    if (hasCycle && !wasVisible && isVisible && count > 1) advance();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isVisible, hasCycle, count]);

  useEffect(() => {
    if (hasCycle || count <= 1) return;
    const interval = setInterval(advance, Math.max(4, rotateSeconds) * 1000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasCycle, itemsKey, count, rotateSeconds]);

  return { index: Math.min(index, Math.max(0, count - 1)), fadeIn };
}
