"use client";

/**
 * Direkter Draht vom OMA Hub Studio zu seiner Overlay-Quelle (`studio=1`): Die App ruft `window.omaStudio(…)` auf.
 * So wechseln Szene und Look im selben Moment und ohne die 1–2 Sekunden über den Server. Die Szene geht zusätzlich den
 * normalen Weg (PUT /api/studio/overlay); sobald der Server nachgezogen hat, gilt wieder seiner.
 */
import { useEffect, useRef, useState } from "react";
import { sanitizeStudioLook, studioLookImage, type StudioLook } from "./studioLook";
import { drivenByStudio } from "./sceneTransition";
import { OVERLAY_SCENES, type OverlayScene, type StreamerOverlayPayload } from "./types";

type StudioMessage = { look?: unknown; scene?: unknown; preload?: unknown };
type StudioWindow = Window & { omaStudio?: (msg: StudioMessage) => void; __omaStudioMsg?: StudioMessage };

/** So lange gilt die direkt gesetzte Szene mindestens — Antworten von vorher sollen nicht zurückschalten. */
const HOLD_MIN_MS = 2500;
/** Zieht der Server nie nach (offline), gilt danach wieder seine Szene. */
const HOLD_MAX_MS = 12_000;
/** Länger wartet ein Look nicht auf sein Bild. */
const IMAGE_WAIT_MS = 1500;

const images = new Map<string, HTMLImageElement>();
function loadImage(src: string): Promise<unknown> {
  let img = images.get(src);
  if (!img) {
    img = new Image();
    img.src = src;
    images.set(src, img);
  }
  return img.complete && img.naturalWidth ? Promise.resolve() : img.decode().catch(() => { images.delete(src); });
}

export function useStudioBridge(payload: Pick<StreamerOverlayPayload, "scene" | "theme" | "pauseBackground">, enabled: boolean) {
  const [look, setLook] = useState<StudioLook | null>(null);
  const [local, setLocal] = useState<{ scene: OverlayScene; at: number } | null>(null);
  const latest = useRef(payload);
  useEffect(() => { latest.current = payload; });

  useEffect(() => {
    if (!enabled || !drivenByStudio(window.location.search)) return;
    const w = window as StudioWindow;
    let seq = 0;
    const imageOf = (l: StudioLook | null) => studioLookImage(l, latest.current.theme.preset, latest.current.pauseBackground);
    const receive = (msg: StudioMessage) => {
      const n = ++seq;
      const next = sanitizeStudioLook(msg.look);
      const scene = OVERLAY_SCENES.includes(msg.scene as OverlayScene) ? msg.scene as OverlayScene : null;
      const image = imageOf(next);
      const ready = image ? Promise.race([loadImage(image), new Promise(ok => setTimeout(ok, IMAGE_WAIT_MS))]) : Promise.resolve();
      ready.then(() => {
        if (n !== seq) return; // inzwischen kam schon etwas Neueres
        setLook(next);
        if (scene) setLocal({ scene, at: Date.now() });
      });
      // Bilder der übrigen Szenen vorladen, damit deren Wechsel nicht wartet
      if (Array.isArray(msg.preload)) for (const l of msg.preload.slice(0, 16)) { const src = imageOf(sanitizeStudioLook(l)); if (src) void loadImage(src); }
    };
    w.omaStudio = receive;
    // Kam vor dem Laden der Seite schon etwas an? Nur der Look zählt – die Szene kennt der Server inzwischen
    if (w.__omaStudioMsg) receive({ ...w.__omaStudioMsg, scene: undefined });
    return () => { seq = -1; delete w.omaStudio; };
  }, [enabled]);

  const caughtUp = !!local && payload.scene === local.scene;
  useEffect(() => {
    if (!local) return;
    const t = setTimeout(() => setLocal(null), Math.max(0, (caughtUp ? HOLD_MIN_MS : HOLD_MAX_MS) - (Date.now() - local.at)));
    return () => clearTimeout(t);
  }, [local, caughtUp]);

  return { look, scene: local?.scene ?? null };
}
