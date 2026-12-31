"use client";

/**
 * Übergänge beim Szenenwechsel und Einflug der Kacheln.
 *
 * - Übergang: Wechselt die Szene innerhalb EINER Overlay-Quelle (Live-Steuerung, „Pause für alle“), deckt
 *   eine Blende im Stil des Overlays kurz alles ab, darunter wird getauscht, dann gibt sie den Blick frei.
 *   Jeder Stil hat seine eigene Blende (TRANSITION_BY_PRESET), der Leicht-Modus nur ein kurzes Abblenden.
 * - Einflug: Kacheln (`data-oma-tile`) fliegen von ihrer Seite herein — beim Laden, nach einem Übergang und
 *   sobald OBS die Szene der Quelle aktiv schaltet (Ereignis `obsSourceActiveChanged` der Browserquelle).
 *   Solange die Szene in OBS nicht aktiv ist, bleiben die Kacheln unsichtbar, damit sie nicht aufblitzen.
 * - OMA Hub Studio lädt das Overlay mit `studio=1` und legt seinen eigenen Übergang über das GANZE Bild (auch Kamera
 *   und Spiel). Dort entfällt die Blende hier, der Einflug bleibt. In OBS ändert sich nichts.
 *   Bewegt wird über `translate`/`scale` statt `transform`, damit Position und Größe der Kacheln unberührt bleiben.
 */
import { useEffect, useRef, useState } from "react";
import type { ThemePresetKey } from "./theme";

export type TransitionVariant = "wipe" | "blur" | "streak" | "glitch" | "grid" | "blocks" | "pixel" | "shutter" | "fade";

export const TRANSITION_BY_PRESET: Record<ThemePresetKey, TransitionVariant> = {
  glass: "blur", neon: "streak", flat: "wipe", arena: "shutter", retro: "pixel", brutal: "blocks", glitch: "glitch", synthwave: "grid",
  leaderboard: "shutter", levelup: "pixel", blocks: "blocks", xmas: "blur", birthday: "blocks", jubilee: "streak", charity: "blur",
};

/** Wann getauscht wird (Blende deckt voll ab) und wann die Blende weg ist — ms ab Start. */
export const TRANSITION_TIMING: Record<TransitionVariant, { swap: number; total: number }> = {
  wipe: { swap: 500, total: 1000 }, blur: { swap: 500, total: 1000 }, streak: { swap: 500, total: 1000 },
  grid: { swap: 500, total: 1000 }, shutter: { swap: 500, total: 1000 },
  glitch: { swap: 500, total: 1000 }, blocks: { swap: 500, total: 1000 },
  pixel: { swap: 560, total: 1200 }, fade: { swap: 300, total: 600 },
};

/** Läuft das Overlay im OMA Hub Studio? Dann blendet das Studio selbst über (siehe oben). */
export const drivenByStudio = (search: string) => new URLSearchParams(search).get("studio") === "1";

export function transitionVariant(preset: ThemePresetKey | undefined, lite: boolean): TransitionVariant {
  if (lite) return "fade";
  return (preset && TRANSITION_BY_PRESET[preset]) || "wipe";
}

const ACC = "rgb(var(--oma-accent-rgb, 94,234,212))";
const ACC2 = "rgb(var(--oma-accent2-rgb, 196,163,255))";
const DARK = "#0a0b12";
const EASE = "cubic-bezier(0.65,0,0.35,1)";

const CSS = `
@keyframes oma-tr-x { 0% { transform: translateX(-101%); } 42%, 58% { transform: translateX(0); } 100% { transform: translateX(101%); } }
@keyframes oma-tr-xr { 0% { transform: translateX(101%); } 42%, 58% { transform: translateX(0); } 100% { transform: translateX(-101%); } }
@keyframes oma-tr-y { 0% { transform: translateY(101%); } 42%, 58% { transform: translateY(0); } 100% { transform: translateY(-101%); } }
@keyframes oma-tr-top { 0%, 100% { transform: translateY(-101%); } 42%, 58% { transform: translateY(0); } }
@keyframes oma-tr-bottom { 0%, 100% { transform: translateY(101%); } 42%, 58% { transform: translateY(0); } }
@keyframes oma-tr-fade { 0%, 100% { opacity: 0; } 42%, 58% { opacity: 1; } }
@keyframes oma-tr-bars { 0% { transform: translateX(-101%); } 40%, 60% { transform: translateX(0); } 100% { transform: translateX(101%); } }
@keyframes oma-tr-bars-r { 0% { transform: translateX(101%); } 40%, 60% { transform: translateX(0); } 100% { transform: translateX(-101%); } }
@keyframes oma-tr-pixel { 0%, 100% { transform: scale(0); } 30%, 70% { transform: scale(1.04); } }
[data-oma-away] [data-oma-tile] { opacity: 0 !important; }
@keyframes oma-tile-in-l { from { opacity: 0; translate: -110px 0; scale: 0.94; filter: blur(10px); } to { opacity: 1; translate: 0 0; scale: 1; filter: blur(0); } }
@keyframes oma-tile-in-r { from { opacity: 0; translate: 110px 0; scale: 0.94; filter: blur(10px); } to { opacity: 1; translate: 0 0; scale: 1; filter: blur(0); } }
@keyframes oma-tile-in-lite { from { opacity: 0; } to { opacity: 1; } }
[data-oma-enter="l"] { animation: oma-tile-in-l 760ms cubic-bezier(0.16,1,0.3,1) var(--oma-enter-delay, 0ms) backwards !important; }
[data-oma-enter="r"] { animation: oma-tile-in-r 760ms cubic-bezier(0.16,1,0.3,1) var(--oma-enter-delay, 0ms) backwards !important; }
.oma-lite [data-oma-enter] { animation: oma-tile-in-lite 400ms ease var(--oma-enter-delay, 0ms) backwards !important; }
`;

/** Einmal je Overlay einbetten (Keyframes für Blenden und Einflug). */
export function SceneTransitionStyles() {
  return <style>{CSS}</style>;
}

const layer: React.CSSProperties = { position: "absolute", inset: 0, zIndex: 60, pointerEvents: "none", overflow: "hidden" };
const anim = (name: string, ms: number, delay = 0, ease = EASE) => `${name} ${ms}ms ${ease} ${delay}ms both`;

/** Die Blende selbst — `key` wechseln, um sie erneut abzuspielen. */
export function SceneTransitionLayer({ variant }: { variant: TransitionVariant }) {
  const ms = TRANSITION_TIMING[variant].total;
  switch (variant) {
    case "fade":
      return <div style={{ ...layer, background: DARK, animation: anim("oma-tr-fade", ms, 0, "ease-in-out") }} />;
    case "blur":
      return (
        <div style={{
          ...layer, animation: anim("oma-tr-fade", ms, 0, "ease-in-out"),
          background: `radial-gradient(ellipse at 50% 55%, rgba(var(--oma-accent-rgb, 94,234,212),0.22), transparent 60%), rgba(10,12,20,0.9)`,
          backdropFilter: "blur(28px) saturate(1.3)", WebkitBackdropFilter: "blur(28px) saturate(1.3)",
        }} />
      );
    case "wipe":
      return (
        <div style={layer}>
          <div style={{ position: "absolute", inset: 0, background: DARK, borderLeft: `14px solid ${ACC}`, borderRight: `14px solid ${ACC}`, animation: anim("oma-tr-x", ms) }} />
        </div>
      );
    case "streak":
      return (
        <div style={layer}>
          <div style={{ position: "absolute", inset: 0, background: DARK, animation: anim("oma-tr-x", ms) }}>
            {[0, 1].map(side => (
              <div key={side} style={{
                position: "absolute", top: 0, bottom: 0, [side ? "right" : "left"]: -3, width: 6,
                background: "#fff", boxShadow: `0 0 18px 6px ${ACC}, 0 0 60px 20px ${ACC}, 0 0 120px 40px rgba(var(--oma-accent2-rgb, 196,163,255),0.5)`,
              }} />
            ))}
          </div>
        </div>
      );
    case "grid":
      return (
        <div style={layer}>
          <div style={{
            position: "absolute", inset: 0, animation: anim("oma-tr-y", ms),
            background: `repeating-linear-gradient(0deg, rgba(var(--oma-accent-rgb, 94,234,212),0.35) 0 2px, transparent 2px 60px),
              repeating-linear-gradient(90deg, rgba(var(--oma-accent-rgb, 94,234,212),0.35) 0 2px, transparent 2px 60px),
              linear-gradient(180deg, ${ACC2} 0%, #1a0b2e 45%, ${DARK} 100%)`,
            borderTop: `6px solid ${ACC}`, boxShadow: `0 -20px 60px ${ACC}`,
          }} />
        </div>
      );
    case "shutter":
      return (
        <div style={layer}>
          <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: "50%", background: DARK, borderBottom: `6px solid ${ACC}`, animation: anim("oma-tr-top", ms) }} />
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "50%", background: DARK, borderTop: `6px solid ${ACC}`, animation: anim("oma-tr-bottom", ms) }} />
        </div>
      );
    case "blocks":
      return (
        <div style={layer}>
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} style={{
              position: "absolute", left: 0, right: 0, top: `${i * 20}%`, height: "20.5%",
              background: i % 2 ? "#111" : ACC, borderTop: "6px solid #000",
              animation: anim(i % 2 ? "oma-tr-bars-r" : "oma-tr-bars", 860, i * 35, "cubic-bezier(0.8,0,0.2,1)"),
            }} />
          ))}
        </div>
      );
    case "glitch":
      return (
        <div style={layer}>
          {[3, 0, 6, 1, 7, 4, 2, 5].map((d, i) => (
            <div key={i} style={{
              position: "absolute", left: 0, right: 0, top: `${i * 12.5}%`, height: "13%", background: DARK,
              boxShadow: "inset 10px 0 rgba(255,0,90,0.75), inset -10px 0 rgba(0,240,255,0.75)",
              animation: anim(i % 2 ? "oma-tr-bars-r" : "oma-tr-bars", 860, d * 20, "steps(7, end)"),
            }} />
          ))}
        </div>
      );
    case "pixel":
      return (
        <div style={layer}>
          {Array.from({ length: 16 * 9 }, (_, k) => {
            const x = k % 16, y = Math.floor(k / 16);
            return (
              <div key={k} style={{
                position: "absolute", left: x * 120, top: y * 120, width: 120, height: 120,
                background: (x + y) % 5 === 0 ? ACC : (x * 3 + y) % 7 === 0 ? ACC2 : DARK,
                animation: anim("oma-tr-pixel", 1000, (x + y) * 8, "steps(4, end)"),
              }} />
            );
          })}
        </div>
      );
  }
}

/**
 * Gezeigte Szene mit Übergang: wechselt das Ziel, läuft die Blende, getauscht wird erst, wenn sie
 * voll abdeckt (`onSwap` danach, z.B. für den Einflug). Ohne Übergang wird sofort getauscht.
 */
export function useSceneSwitch<T extends string>(target: T, enabled: boolean, variant: TransitionVariant, onSwap?: () => void) {
  const [shown, setShown] = useState<T>(target);
  const [run, setRun] = useState<{ id: number; variant: TransitionVariant } | null>(null);
  const goal = useRef<T>(target);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const swapCb = useRef(onSwap);
  useEffect(() => { swapCb.current = onSwap; });

  useEffect(() => {
    if (target === goal.current) return;
    goal.current = target;
    timers.current.forEach(clearTimeout);
    const at = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));
    if (!enabled || drivenByStudio(window.location.search)) {
      at(0, () => { setRun(null); setShown(target); swapCb.current?.(); });
      return;
    }
    const t = TRANSITION_TIMING[variant];
    at(0, () => setRun({ id: Date.now(), variant }));
    at(t.swap, () => { setShown(target); swapCb.current?.(); });
    at(t.total, () => setRun(null));
  }, [target, enabled, variant]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  return { shown, run };
}

type ObsWindow = Window & { obsstudio?: unknown };

/** Einflug einmal abspielen: Kacheln einsammeln (nach dem Rendern), je nach Seite von links/rechts, gestaffelt. */
function runEntrance(el: HTMLElement, store: { timer: ReturnType<typeof setTimeout> | null }) {
  requestAnimationFrame(() => {
    const box = el.getBoundingClientRect();
    const tiles = [...el.querySelectorAll<HTMLElement>("[data-oma-tile]")]
      // keine Alerts, keine Kacheln in Kacheln (die fliegen mit ihrer Hülle)
      .filter(t => !t.closest("[data-oma-alert]") && !t.parentElement?.closest("[data-oma-tile]"))
      .map(t => ({ t, r: t.getBoundingClientRect() }))
      .sort((x, y) => x.r.top - y.r.top || x.r.left - y.r.left);
    tiles.forEach(({ t, r }, i) => {
      const mid = box.width ? (r.left + r.width / 2 - box.left) / box.width : 0;
      t.style.setProperty("--oma-enter-delay", `${Math.min(i * 70, 560)}ms`);
      t.dataset.omaEnter = mid < 0.5 ? "l" : "r";
    });
    if (store.timer) clearTimeout(store.timer);
    store.timer = setTimeout(() => tiles.forEach(({ t }) => {
      delete t.dataset.omaEnter;
      t.style.removeProperty("--oma-enter-delay");
    }), 1500);
  });
}

/**
 * Einflug der Kacheln unter `root`. Gibt `play` zurück (z.B. nach einem Übergang). Spielt selbst beim
 * Laden und wenn OBS die Szene aktiv schaltet; solange sie inaktiv ist, sind die Kacheln ausgeblendet.
 */
export function useTileEntrance(root: React.RefObject<HTMLElement | null>, enabled: boolean) {
  const store = useRef<{ timer: ReturnType<typeof setTimeout> | null }>({ timer: null });
  // Stabile Funktion nach außen (für useSceneSwitch), liest immer den aktuellen Stand.
  const latest = useRef<() => void>(() => {});
  useEffect(() => { latest.current = () => { if (root.current && enabled) runEntrance(root.current, store.current); }; });
  const [play] = useState(() => () => latest.current());

  useEffect(() => {
    if (!enabled) return;
    const el = root.current;
    const store_ = store.current;
    if (el) runEntrance(el, store_);
    // Nur in der OBS-Browserquelle: Szene aktiv → Einflug, inaktiv → Kacheln verstecken.
    if (!(window as ObsWindow).obsstudio) return;
    const onActive = (e: Event) => {
      const active = (e as CustomEvent<{ active?: boolean }>).detail?.active;
      if (active === false) el?.setAttribute("data-oma-away", "");
      else if (el) { el.removeAttribute("data-oma-away"); runEntrance(el, store_); }
    };
    window.addEventListener("obsSourceActiveChanged", onActive);
    return () => {
      window.removeEventListener("obsSourceActiveChanged", onActive);
      el?.removeAttribute("data-oma-away");
    };
  }, [root, enabled]);

  useEffect(() => () => { const t = store.current.timer; if (t) clearTimeout(t); }, []);
  return play;
}
