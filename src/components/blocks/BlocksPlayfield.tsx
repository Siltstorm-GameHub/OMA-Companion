"use client";
// ============================================
// OMA Blocks — Spielfeld (Canvas + Tastatur + Controller + Touch-Steuerung)
// ============================================
// Erzeugt je Seed einen BlocksRunner (runner.ts). Der Elternteil steuert über `running`, ob die
// Zeit läuft (Countdown, Pause), und bekommt Ereignisse, HUD-Takt und das Endergebnis gemeldet.

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { HEIGHT, VISIBLE_TOP, WIDTH, type BlocksEngine, type EngineEvent, type GameMode, type HandlingSettings } from "@/lib/blocks/engine";
import { blocksAudio } from "./audio";
import { BlocksRunner, type RunnerResult } from "./runner";
import { BOARD_LEFT, LAYOUT_COLS, LAYOUT_ROWS } from "./render";
import { actionForKey, DEFAULT_KEYS, DEFAULT_PAD, type BindableAction, type KeyBindings, type PadBindings } from "./settings";
import { useGamepadActions } from "./gamepad";
import { useRoundScrollLock } from "./scrollLock";
import { NO_SELECT_STYLE, PAD_HEIGHT, TouchPad, useBoardGestures, useTouchSafety } from "./TouchControls";

export interface PlayfieldProps {
  seed: number;
  mode: GameMode;
  handling: HandlingSettings;
  ghost: boolean;
  running: boolean;
  touchControls: "auto" | "on" | "off";
  /** Wischgesten auf dem Feld (nur bei Touch-Eingabe). */
  gestures?: boolean;
  /** Wisch-Empfindlichkeit 1–5. */
  gestureSensitivity?: number;
  /** Vibration bei Touch-Eingaben. */
  haptics?: boolean;
  /** Platz, der unter/über dem Feld frei bleiben soll (Kopfzeile, Touch-Buttons). */
  reserveHeight?: number;
  /** Maximale Zellgröße in CSS-Pixeln. */
  maxCell?: number;
  onEvents?: (events: EngineEvent[], engine: BlocksEngine) => void;
  onSync?: (engine: BlocksEngine) => void;
  onGameOver?: (result: RunnerResult) => void;
  /** Eigene Tastenbelegung (Standard: DEFAULT_KEYS). */
  keyBindings?: KeyBindings;
  /** Controller-Steuerung (Standard: an). */
  gamepad?: boolean;
  /** Controller-Belegung (Standard: DEFAULT_PAD). */
  padBindings?: PadBindings;
  /** Pause-Taste (nur Solo). */
  onPauseKey?: () => void;
  /** Neustart-Taste (nur Solo). */
  onRestartKey?: () => void;
  runnerRef?: { current: BlocksRunner | null };
  /** Seite nicht scrollbar (solange die eigene Runde läuft, inkl. Countdown). */
  lockScroll?: boolean;
  /** Overlay über dem Feld (Countdown, Pause, Ergebnis). */
  overlay?: ReactNode;
}

interface Callout {
  id: number;
  title: string;
  sub: string | null;
}

function calloutFor(e: Extract<EngineEvent, { type: "clear" }>): Omit<Callout, "id"> | null {
  const { lines, spin, combo, b2b, perfectClear } = e.info;
  const names = ["", "SINGLE", "DOUBLE", "TRIPLE", "QUAD"];
  let title = "";
  if (perfectClear) title = "PERFECT CLEAR";
  else if (spin === "full") title = `T-SPIN ${names[lines] ?? ""}`.trim();
  else if (spin === "mini") title = `MINI T-SPIN ${names[lines] ?? ""}`.trim();
  else if (lines >= 4) title = "QUAD";
  else if (lines >= 2 && combo < 1) title = names[lines];
  const parts: string[] = [];
  if (b2b) parts.push("B2B");
  if (combo >= 1) parts.push(`${combo} COMBO`);
  if (!title && parts.length === 0) return null;
  return { title: title || parts.shift()!, sub: parts.length ? parts.join(" · ") : null };
}

/** Feld eng? Stapelhöhe (sichtbare Zeilen) plus wartender Garbage. */
function isDanger(engine: BlocksEngine): boolean {
  let height = 0;
  for (let y = VISIBLE_TOP; y < HEIGHT; y++) {
    let filled = false;
    for (let x = 0; x < WIDTH; x++) {
      if (engine.board[y * WIDTH + x] !== 0) { filled = true; break; }
    }
    if (filled) { height = HEIGHT - y; break; }
  }
  return height + Math.min(engine.pendingGarbageTotal, 8) >= 15;
}

function useIsTouch(): boolean {
  const [touch, setTouch] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(pointer: coarse)");
    const update = () => setTouch(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return touch;
}

export default function BlocksPlayfield(props: PlayfieldProps) {
  const {
    seed, mode, handling, ghost, running, touchControls, gestures = true, gestureSensitivity, haptics = true, reserveHeight = 200, maxCell = 32,
    runnerRef: externalRef, overlay,
  } = props;
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const internalRef = useRef<BlocksRunner | null>(null);
  const musicStartedRef = useRef(false);
  const callbacksRef = useRef(props);
  const [cssCell, setCssCell] = useState(20);
  const [callout, setCallout] = useState<Callout | null>(null);
  const isTouch = useIsTouch();
  const showTouch = touchControls === "on" || (touchControls === "auto" && isTouch);
  const gestureHandlers = useBoardGestures(internalRef, cssCell, BOARD_LEFT, gestures, haptics, gestureSensitivity);
  useTouchSafety(internalRef, isTouch || showTouch);
  useRoundScrollLock(!!props.lockScroll, containerRef);

  useEffect(() => {
    callbacksRef.current = props;
  });

  // Runner je Seed (neue Runde = neuer Runner)
  useEffect(() => {
    let calloutId = 0;
    musicStartedRef.current = false;
    const runner = new BlocksRunner(seed, mode, handling, {
      onEvents: (events, engine) => {
        for (const ev of events) {
          if (ev.type === "clear") {
            const c = calloutFor(ev);
            if (c) setCallout({ id: ++calloutId, ...c });
            if (ev.info.lines > 0) blocksAudio.clear(ev.info);
          } else if (ev.type === "lock") blocksAudio.lock();
          else if (ev.type === "levelup") blocksAudio.levelUp();
          else if (ev.type === "garbage") blocksAudio.garbage(ev.lines);
          else if (ev.type === "gameover") {
            blocksAudio.musicStop();
            blocksAudio.gameOver();
          }
        }
        callbacksRef.current.onEvents?.(events, engine);
      },
      onSync: (engine) => {
        if (!engine.gameOver) blocksAudio.setState(engine.stats.level, isDanger(engine));
        callbacksRef.current.onSync?.(engine);
      },
      onGameOver: (r) => callbacksRef.current.onGameOver?.(r),
      onAction: (action, changed) => {
        if (action === "hard") blocksAudio.hardDrop();
        else if (!changed) return;
        else if (action === "left" || action === "right") blocksAudio.move();
        else if (action === "hold") blocksAudio.hold();
        else if (action === "cw" || action === "ccw" || action === "r180") blocksAudio.rotate();
      },
    });
    internalRef.current = runner;
    if (externalRef) externalRef.current = runner;
    return () => {
      blocksAudio.musicStop();
      runner.destroy();
      if (internalRef.current === runner) internalRef.current = null;
      if (externalRef && externalRef.current === runner) externalRef.current = null;
    };
    // handling/mode gehören zur Runde — Änderungen greifen erst in der nächsten
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed]);

  useEffect(() => {
    internalRef.current?.setRunning(running);
    // Musik: erster Start der Runde = Stück von vorn, danach Pause/Weiter
    if (internalRef.current?.engine.gameOver) return;
    if (running && !musicStartedRef.current) {
      musicStartedRef.current = true;
      blocksAudio.musicStart(mode === "versus");
    } else if (musicStartedRef.current) {
      blocksAudio.musicPause(!running);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, seed]);

  useEffect(() => {
    internalRef.current?.setGhost(ghost);
  }, [ghost, seed]);

  // Callout nach kurzer Zeit ausblenden
  useEffect(() => {
    if (!callout) return;
    const t = setTimeout(() => setCallout(null), 1100);
    return () => clearTimeout(t);
  }, [callout]);

  // Größe an Container + Fensterhöhe anpassen
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const width = el.clientWidth;
      const height = window.innerHeight - reserveHeight - (showTouch ? PAD_HEIGHT : 0);
      const cell = Math.max(10, Math.min(maxCell, Math.floor(Math.min(width / LAYOUT_COLS, height / LAYOUT_ROWS))));
      setCssCell(cell);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [reserveHeight, maxCell, showTouch]);

  // Canvas auflösen (devicePixelRatio) und an den Runner hängen
  useEffect(() => {
    const canvas = canvasRef.current;
    const runner = internalRef.current;
    if (!canvas || !runner) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const cell = Math.round(cssCell * dpr);
    canvas.width = Math.round(LAYOUT_COLS * cell);
    canvas.height = Math.round(LAYOUT_ROWS * cell);
    runner.attach(canvas, cell, ghost);
    runner.setCell(cell);
    // ghost wird separat gesetzt
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cssCell, seed]);

  // Geänderte Belegung: gehaltene Tasten loslassen, sonst bliebe z.B. "Links" hängen.
  const keyBindingsKey = JSON.stringify(props.keyBindings ?? null);
  useEffect(() => {
    internalRef.current?.releaseAll();
  }, [keyBindingsKey]);

  // Tastatur
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      const bindings = callbacksRef.current.keyBindings ?? DEFAULT_KEYS;
      const action = actionForKey(e.code, bindings);
      if (!action) return;
      if (action === "pause") {
        if (callbacksRef.current.onPauseKey) {
          e.preventDefault();
          if (!e.repeat) callbacksRef.current.onPauseKey();
        }
        return;
      }
      if (action === "restart") {
        if (callbacksRef.current.onRestartKey && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          if (!e.repeat) callbacksRef.current.onRestartKey();
        }
        return;
      }
      e.preventDefault();
      if (e.repeat) return;
      internalRef.current?.press(action);
    };
    const onUp = (e: KeyboardEvent) => {
      const action = actionForKey(e.code, callbacksRef.current.keyBindings ?? DEFAULT_KEYS);
      if (!action || action === "pause" || action === "restart") return;
      e.preventDefault();
      internalRef.current?.release(action);
    };
    const onBlur = () => internalRef.current?.releaseAll();
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  // Controller — dieselben Aktionen wie die Tastatur, also auch im Replay identisch
  const onPadPress = useCallback((action: BindableAction) => {
    if (action === "pause") callbacksRef.current.onPauseKey?.();
    else if (action === "restart") callbacksRef.current.onRestartKey?.();
    else internalRef.current?.press(action);
  }, []);
  const onPadRelease = useCallback((action: BindableAction) => {
    if (action !== "pause" && action !== "restart") internalRef.current?.release(action);
  }, []);
  useGamepadActions(props.padBindings ?? DEFAULT_PAD, props.gamepad !== false, onPadPress, onPadRelease);

  const cssWidth = LAYOUT_COLS * cssCell;
  const cssHeight = LAYOUT_ROWS * cssCell;

  return (
    <div ref={containerRef} className="w-full flex flex-col items-center gap-3 select-none" style={NO_SELECT_STYLE}>
      <div
        className={`relative ${gestures && isTouch ? "touch-none select-none" : ""}`}
        style={{ width: cssWidth, height: cssHeight, WebkitTouchCallout: "none" }}
        {...gestureHandlers}
        onContextMenu={(e) => e.preventDefault()}
      >
        <canvas ref={canvasRef} style={{ width: cssWidth, height: cssHeight }} className="block" />
        {callout && (
          <div
            key={callout.id}
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 text-center animate-fade-in"
            style={{ top: cssHeight * 0.35 }}
          >
            <p className="font-display font-black text-white tracking-wider drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]" style={{ fontSize: Math.max(14, cssCell * 0.9) }}>
              {callout.title}
            </p>
            {callout.sub && <p className="text-xs font-bold text-teal-300 drop-shadow">{callout.sub}</p>}
          </div>
        )}
        {overlay && <div className="absolute inset-0 flex items-center justify-center">{overlay}</div>}
      </div>

      {showTouch && (
        <TouchPad runner={internalRef} haptics={haptics} />
      )}
    </div>
  );
}
