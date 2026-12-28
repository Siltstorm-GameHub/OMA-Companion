"use client";
// ============================================
// OMA Blocks — Spielfeld (Canvas + Tastatur + Controller + Touch-Steuerung)
// ============================================
// Erzeugt je Seed einen BlocksRunner (runner.ts). Der Elternteil steuert über `running`, ob die
// Zeit läuft (Countdown, Pause), und bekommt Ereignisse, HUD-Takt und das Endergebnis gemeldet.

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { HEIGHT, VISIBLE_ROWS, VISIBLE_TOP, WIDTH, type BlocksEngine, type EngineEvent, type GameMode, type HandlingSettings } from "@/lib/blocks/engine";
import { blocksAudio } from "./audio";
import { BlocksRunner, type RunnerResult } from "./runner";
import { boardLeft, BOARD_TOP, BOX_LABEL, holdHeight, layoutCols, LAYOUT_ROWS, nextHeight, ROOMY, SLIM } from "./render";
import { actionForKey, DEFAULT_KEYS, DEFAULT_PAD, type BindableAction, type KeyBindings, type PadBindings } from "./settings";
import { useGamepadActions } from "./gamepad";
import { TITLE } from "./ui";
import { useRoundScrollLock } from "./scrollLock";
import { NO_SELECT_STYLE, TouchPad, useBoardGestures, useTouchSafety } from "./TouchControls";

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
  /** Unter „Halten“ (Level, Linien, Zeit). */
  side?: ReactNode;
  /** Overlay über dem Feld (Countdown, Platz). */
  overlay?: ReactNode;
}

interface Callout {
  id: number;
  title: string;
  sub: string | null;
  big: boolean;
}

function calloutFor(e: Extract<EngineEvent, { type: "clear" }>): Omit<Callout, "id"> | null {
  const { lines, spin, combo, b2b, perfectClear } = e.info;
  const names = ["", "EINER", "ZWEIER", "DREIER", "VIERER"];
  let title = "";
  if (perfectClear) title = "ALLES WEG!";
  else if (spin === "full") title = `T-DREHER ${names[lines] ?? ""}`.trim();
  else if (spin === "mini") title = `MINI-T-DREHER ${names[lines] ?? ""}`.trim();
  else if (lines >= 4) title = "VIERER!";
  else if (lines >= 2 && combo < 1) title = names[lines];
  const parts: string[] = [];
  if (e.score > 0 && lines > 0) parts.push(`+${e.score.toLocaleString("de-DE")}`);
  if (b2b) parts.push("Serie");
  if (combo >= 1) parts.push(`${combo + 1} in Folge`);
  if (!title && combo < 1 && !b2b) return null;
  return { title: title || parts.pop()!, sub: parts.length ? parts.join(", ") : null, big: lines >= 4 || perfectClear || spin === "full" };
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
    seed, mode, handling, ghost, running, touchControls, gestures = true, gestureSensitivity, haptics = true, maxCell = 44,
    runnerRef: externalRef, overlay, side,
  } = props;
  const containerRef = useRef<HTMLDivElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const internalRef = useRef<BlocksRunner | null>(null);
  const musicStartedRef = useRef(false);
  const callbacksRef = useRef(props);
  const [{ cell: cssCell, layout }, setSize] = useState({ cell: 20, layout: SLIM });
  const [newLevel, setNewLevel] = useState<number | null>(null);
  const [callout, setCallout] = useState<Callout | null>(null);
  const isTouch = useIsTouch();
  const showTouch = touchControls === "on" || (touchControls === "auto" && isTouch);
  const gestureHandlers = useBoardGestures(internalRef, cssCell, boardLeft(layout), gestures, haptics, gestureSensitivity);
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
          else if (ev.type === "levelup") { blocksAudio.levelUp(); setNewLevel(ev.level); }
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
    const t = setTimeout(() => setCallout(null), callout.big ? 1500 : 1100);
    return () => clearTimeout(t);
  }, [callout]);
  useEffect(() => {
    if (!newLevel) return;
    const t = setTimeout(() => setNewLevel(null), 1600);
    return () => clearTimeout(t);
  }, [newLevel]);

  // So groß wie der freie Platz es zulässt; schmal oder breit, je nachdem womit das Feld größer wird
  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const update = () => {
      const fit = (l: typeof SLIM) => Math.min(maxCell, el.clientWidth / layoutCols(l), el.clientHeight / LAYOUT_ROWS);
      const layout = fit(ROOMY) >= fit(SLIM) * 0.97 ? ROOMY : SLIM;
      // Auf halbe Pixel genau, damit am Handy kein Rand verschenkt wird
      setSize({ cell: Math.max(7, Math.floor(fit(layout) * 2) / 2), layout });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [maxCell]);

  // Canvas auflösen (devicePixelRatio) und an den Runner hängen
  useEffect(() => {
    const canvas = canvasRef.current;
    const runner = internalRef.current;
    if (!canvas || !runner) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const cell = Math.round(cssCell * dpr);
    canvas.width = Math.round(layoutCols(layout) * cell);
    canvas.height = Math.round(LAYOUT_ROWS * cell);
    runner.attach(canvas, cell, ghost);
    runner.setSize(cell, layout);
    // ghost wird separat gesetzt
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cssCell, layout, seed]);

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

  const cssWidth = layoutCols(layout) * cssCell;
  const cssHeight = LAYOUT_ROWS * cssCell;
  const px = (cells: number) => cells * cssCell;
  const label = { height: px(BOX_LABEL), fontSize: Math.max(6, Math.min(13, px(layout.side) / 4.7)) };
  const box = "absolute rounded-xl border border-white/15 bg-[#0d0822]/75";

  return (
    <div ref={containerRef} className="flex h-full min-h-0 w-full flex-col select-none" style={NO_SELECT_STYLE}>
      <div ref={areaRef} className="grid min-h-0 flex-1 place-items-center overflow-hidden">
        <div
          className={`relative ${gestures && isTouch ? "touch-none select-none" : ""}`}
          style={{ width: cssWidth, height: cssHeight, WebkitTouchCallout: "none" }}
          {...gestureHandlers}
          onContextMenu={(e) => e.preventDefault()}
        >
          <div aria-hidden className="absolute rounded-lg shadow-[0_0_0_3px_#8b5cf655,0_0_34px_#8b5cf699]" style={{ left: px(boardLeft(layout)), top: px(BOARD_TOP), width: px(WIDTH), height: px(VISIBLE_ROWS) }} />
          <div className={box} style={{ left: 0, top: px(BOARD_TOP), width: px(layout.side), height: px(holdHeight(layout)) }}>
            <p className="grid place-items-center font-bold text-[#cbbff2]" style={label}>Halten</p>
          </div>
          <div className={box} style={{ right: 0, top: px(BOARD_TOP), width: px(layout.side), height: px(nextHeight(layout)) }}>
            <p className="grid place-items-center font-bold text-[#cbbff2]" style={label}>Nächste</p>
          </div>
          {side && <div className="absolute left-0" style={{ top: px(BOARD_TOP + holdHeight(layout) + 0.35), width: px(layout.side), fontSize: label.fontSize }}>{side}</div>}
          <canvas ref={canvasRef} style={{ width: cssWidth, height: cssHeight }} className="relative block" />
          <div className="pointer-events-none absolute inset-x-0 text-center" style={{ top: px(BOARD_TOP + 2.4), fontSize: cssCell }}>
            {newLevel && <p key={newLevel} className={`${TITLE} text-[1.2em] animate-[story-pop_300ms_ease-out]`}>Level {newLevel}</p>}
          </div>
          {callout && (
            <div key={callout.id} className="pointer-events-none absolute inset-x-0 text-center animate-[story-pop_280ms_ease-out]" style={{ top: px(BOARD_TOP + 5), fontSize: cssCell }}>
              <p className={`${TITLE} ${callout.big ? "-rotate-3 text-[2em]" : "text-[1.15em]"}`}>{callout.title}</p>
              {callout.sub && <p className="mt-[0.5em] inline-block rounded-full bg-primary px-[0.8em] py-[0.25em] font-extrabold text-primary-ink" style={{ fontSize: Math.max(11, cssCell * 0.62) }}>{callout.sub}</p>}
            </div>
          )}
          {overlay && <div className="absolute inset-0 flex items-center justify-center">{overlay}</div>}
        </div>
      </div>
      {showTouch && <div className="shrink-0 pt-2"><TouchPad runner={internalRef} haptics={haptics} /></div>}
    </div>
  );
}
