"use client";

/**
 * Direkter Draht vom OMA Hub Studio zu seiner Overlay-Quelle (`studio=1`): Die App ruft `window.omaStudio(…)` auf.
 * So wirken Szene, Look, Texte, Elemente und Live-Befehle sofort und ohne die 1–2 Sekunden über den Server. Was am Konto
 * gespeichert wird, geht zusätzlich den normalen Weg (PUT/PATCH /api/studio/overlay); hat der Server nachgezogen, gilt
 * wieder seiner (studioPatch.ts).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { sanitizeStudioLook, studioLookImage, withStudioLook, type StudioLook } from "./studioLook";
import {
  NO_LIVE, sanitizeStudioElements, sanitizeStudioTexts, settleStudioLive, studioLivePending, takeStudioCommand,
  withStudioElements, withStudioLive, withStudioTexts, type StudioCommand, type StudioElements, type StudioLive, type StudioTexts,
} from "./studioPatch";
import { studioBoxes, type StudioBox } from "./studioBoxes";
import { drivenByStudio } from "./sceneTransition";
import type { StreamerOverlayPayload } from "./types";

/** look/texts/els beschreiben die Studio-Szene und kommen immer zusammen, der Rest sind einzelne Befehle. */
type StudioMessage = StudioCommand & { look?: unknown; texts?: unknown; els?: unknown; preload?: unknown };
type StudioWindow = Window & { omaStudio?: (msg: StudioMessage) => void; __omaStudioMsg?: StudioMessage; omaStudioBoxes?: () => StudioBox[] };
type StudioView = { look: StudioLook | null; texts: StudioTexts; els: StudioElements };

const NO_VIEW: StudioView = { look: null, texts: sanitizeStudioTexts(null), els: {} };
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

export function useStudioBridge(served: StreamerOverlayPayload, enabled: boolean) {
  const [view, setView] = useState<StudioView>(NO_VIEW);
  const [live, setLive] = useState<StudioLive>(NO_LIVE);
  const payload = useMemo(
    () => withStudioElements(withStudioTexts(withStudioLive(withStudioLook(served, view.look), live), view.texts), view.els),
    [served, view, live],
  );

  const latest = useRef({ served, payload, at: 0 });
  useEffect(() => { latest.current = { served, payload, at: latest.current.at }; }, [served, payload]);
  useEffect(() => { latest.current.at = Date.now(); }, [served]);

  useEffect(() => {
    if (!enabled || !drivenByStudio(window.location.search)) return;
    const w = window as StudioWindow;
    let seq = 0;
    let current: string | null = null; // Look, der zu sehen ist
    const imageOf = (l: StudioLook | null) => studioLookImage(l, latest.current.served.theme.preset, latest.current.served.pauseBackground);
    const receive = (msg: StudioMessage) => {
      if (!("look" in msg)) { setLive(l => takeStudioCommand(l, msg, Date.now())); return; }
      const n = ++seq;
      const next: StudioView = { look: sanitizeStudioLook(msg.look), texts: sanitizeStudioTexts(msg.texts), els: sanitizeStudioElements(msg.els) };
      const lookKey = JSON.stringify(next.look);
      const image = lookKey === current ? null : imageOf(next.look); // nur Text oder Elemente: nichts abzuwarten
      const ready = image ? Promise.race([loadImage(image), new Promise(ok => setTimeout(ok, IMAGE_WAIT_MS))]) : Promise.resolve();
      ready.then(() => {
        if (n !== seq) return; // inzwischen kam schon etwas Neueres
        current = lookKey;
        setView(next);
        setLive(l => takeStudioCommand(l, msg, Date.now()));
      });
      // Bilder der übrigen Szenen vorladen, damit deren Wechsel nicht wartet
      if (Array.isArray(msg.preload)) for (const l of msg.preload.slice(0, 16)) { const src = imageOf(sanitizeStudioLook(l)); if (src) void loadImage(src); }
    };
    w.omaStudio = receive;
    w.omaStudioBoxes = () => studioBoxes(document, latest.current.served, latest.current.payload);
    // Kam vor dem Laden der Seite schon etwas an? Nur die Beschreibung der Szene zählt – Befehle kennt der Server inzwischen
    const early = w.__omaStudioMsg;
    if (early) receive({ look: early.look, texts: early.texts, els: early.els, preload: early.preload });
    return () => { seq = -1; delete w.omaStudio; delete w.omaStudioBoxes; };
  }, [enabled]);

  const pending = studioLivePending(live);
  useEffect(() => {
    if (!pending) return;
    const t = setInterval(() => setLive(l => settleStudioLive(l, latest.current.served, latest.current.at, Date.now())), 500);
    return () => clearInterval(t);
  }, [pending]);

  return { payload, look: view.look, scene: live.scene?.v ?? null };
}
