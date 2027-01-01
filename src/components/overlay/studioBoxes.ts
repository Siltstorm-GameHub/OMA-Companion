/**
 * Wo stehen die Elemente gerade? OMA Hub Studio fragt das ab (`window.omaStudioBoxes()`), um sie in seiner Vorschau
 * anfassbar zu machen. Gelesen aus dem DOM: `data-oma-move="Ebene:Element,Element"` (StackedLayout, SceneLayout).
 */
import { ELEMENT_LABELS, PROFILE_ELEMENT_LABELS, type StreamerOverlayPayload } from "./types";
import { TWITCH_ELEMENT_LABELS, type AlertPosition } from "./twitchTypes";
import { FRAME_LABELS, layoutEntry, type StudioLayer } from "./studioPatch";

export type StudioBox = {
  layer: StudioLayer; key: string; label: string;
  /** px bei 1920×1080 */
  x: number; y: number; w: number; h: number;
  /** Stufen-Größe; fehlt beim Kamera-Rahmen (freie Breite) und bei Alerts (nur oben/Mitte/unten). */
  scale?: number;
  position?: AlertPosition;
};

const ALERT_BOX = { w: 760, h: 170 };
const ALERT_Y: Record<AlertPosition, number> = { top: 70, center: (1080 - ALERT_BOX.h) / 2, bottom: 1080 - 130 - ALERT_BOX.h };

/** served = Stand des Servers (nur was dort im Layout steht, lässt sich verschieben), shown = was gerade zu sehen ist. */
export function studioBoxes(root: ParentNode, served: StreamerOverlayPayload, shown: StreamerOverlayPayload): StudioBox[] {
  const boxes: StudioBox[] = [];
  for (const el of root.querySelectorAll<HTMLElement>("[data-oma-move]")) {
    const [name, list] = (el.dataset.omaMove ?? "").split(":");
    const keys = (list ?? "").split(",").filter(Boolean);
    const layer = (name === "tiles" ? served.mode : name) as StudioLayer;
    const key = keys.find(k => layoutEntry(served, layer, k));
    const inner = el.lastElementChild as HTMLElement | null;
    const body = (inner?.firstElementChild ?? inner) as HTMLElement | null;
    if (!key || !body) continue;
    if (key === "camera" && shown.frames?.cam) continue; // folgt der Kamera, von Hand gäbe es nichts zu verschieben
    const labels: Record<string, string> = layer === "event" ? ELEMENT_LABELS : layer === "profile" ? PROFILE_ELEMENT_LABELS : layer === "twitch" ? TWITCH_ELEMENT_LABELS : FRAME_LABELS;
    const scale = layoutEntry(shown, layer, key)?.scale ?? 1;
    boxes.push({
      layer, key, label: keys.map(k => labels[k] ?? k).join(" + "),
      x: Math.round(el.offsetLeft), y: Math.round(el.offsetTop), w: Math.round(body.offsetWidth * scale), h: Math.round(body.offsetHeight * scale),
      ...(key === "camera" && layer !== "event" ? {} : { scale }),
    });
  }
  if (shown.twitch?.connected && shown.alerts.enabled) {
    const { position } = shown.alerts;
    boxes.push({ layer: "alerts", key: "alerts", label: "Alerts", x: (1920 - ALERT_BOX.w) / 2, y: ALERT_Y[position], ...ALERT_BOX, position });
  }
  return boxes;
}
