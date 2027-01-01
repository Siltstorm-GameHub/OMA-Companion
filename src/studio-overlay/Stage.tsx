import { useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { Repeat } from "@/components/icons";
import PositionCanvas, { type CanvasElementOption, type Pos } from "@/components/overlay/PositionCanvas";
import { CAMERA_SLOTS, CAMERA_SLOT_LABELS, PAUSE_SLOTS, PAUSE_SLOT_LABELS, type CameraSlot, type PauseSlot } from "@/components/overlay/sceneLayouts";
import { CAMERA_WIDTH, type StudioCamera } from "@/components/overlay/frames";
import type { OverlayScene } from "@/components/overlay/types";
import type { Draft } from "./draft";
import { CAMERA_SLOT_RECT, PAUSE_SLOT_RECT, entryOf, patchEntry, regionsOf, setSlot, sizeOf, type Elem, type Rect } from "./elements";

/** Ab so vielen Pixeln ist es ein Ziehen und kein Klick mehr. */
const DRAG_PX = 5;
const pct = (r: Rect): CSSProperties => ({ left: `${r.x / 19.2}%`, top: `${r.y / 10.8}%`, width: `${r.w / 19.2}%`, height: `${r.h / 10.8}%` });

/**
 * Vorschau zum Anfassen: das echte Overlay, darüber je Element eine Fläche. Ein Klick wählt es aus, Ziehen verschiebt es
 * (frei im Spiel, zwischen den festen Plätzen in Pause und Kamera).
 */
export default function Stage({ src, scene, draft, change, elements, isOn, editable, selected, onSelect, backdrop, camera }: {
  src: string; scene: OverlayScene; draft: Draft; change: (fn: (d: Draft) => Draft) => void;
  elements: Elem[]; isOn: (el: Elem) => boolean;
  /** false = eine einzelne Studio-Szene: auswählen ja, verschieben nein. */
  editable: boolean;
  selected: string | null; onSelect: (key: string | null) => void;
  backdrop: string | null;
  /** Kamera, der der Rahmen folgt (undefined = er steht frei). */
  camera: StudioCamera | null | undefined;
}) {
  const shown = elements.filter(isOn);
  // Der Rahmen folgt der Kamera im Programm: dann gibt es hier nichts zu ziehen
  const follows = (el: Elem) => el.key === "camera" && !!el.field && camera !== undefined;
  const placed = shown.filter(el => el.field && !follows(el));
  const free = editable ? placed : [];

  const options: CanvasElementOption<string>[] = free.map(el => ({
    key: el.key, label: el.label, icon: el.icon, layer: el.field, fixed: el.key === "brand", free: el.field !== "profile" && el.field !== "event",
  }));
  const byKey = new Map(free.map(el => [el.key, el]));
  const positions = Object.fromEntries(free.map(el => {
    const e = entryOf(draft, el.field!, el.key)!;
    return [el.key, el.key === "camera" ? { ...e, w: e.w ?? CAMERA_WIDTH.default } : e];
  })) as Record<string, Pos>;
  const size = Object.fromEntries(free.map(el => [el.key, sizeOf(draft, el.field!, el.key)]));

  const onByKey = new Map(elements.map(el => [el.key, isOn(el)]));
  const regions = regionsOf(draft, scene, key => onByKey.get(key) ?? false);
  if (!editable) for (const el of placed) {
    const e = entryOf(draft, el.field!, el.key);
    if (!e) continue;
    const s = sizeOf(draft, el.field!, el.key);
    const k = el.key === "camera" ? (e.w ?? CAMERA_WIDTH.default) / s.width : e.scale ?? 1;
    regions.push({ key: el.key, label: el.label, rect: { x: e.x * 19.2, y: e.y * 10.8, w: s.width * k, h: s.height * k } });
  }
  if (camera && shown.some(follows)) regions.push({ key: "camera", label: "Kamera-Rahmen", rect: { x: camera.x, y: camera.y, w: camera.w, h: camera.h } });

  const slots = scene === "pause" ? PAUSE_SLOTS.map(k => ({ key: k as string, label: PAUSE_SLOT_LABELS[k], rect: PAUSE_SLOT_RECT[k] }))
    : scene === "camera" && draft.cameraScene.variant === "info" ? CAMERA_SLOTS.map(k => ({ key: k as string, label: CAMERA_SLOT_LABELS[k], rect: CAMERA_SLOT_RECT[k] })) : [];
  const widgets = elements.filter(el => el.slot !== undefined);

  const [drag, setDrag] = useState<{ key: string; label: string; x: number; y: number; over: string | null } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  /** Widget greifen: über einem Platz loslassen legt es dorthin, woanders nimmt es heraus. */
  function grab(el: Elem, e: ReactPointerEvent<HTMLButtonElement>) {
    if (e.button) return;
    const { clientX: x0, clientY: y0 } = e;
    onSelect(el.key);
    if (!editable) return;
    let moved = false;
    const overSlot = (ev: PointerEvent) => [...(box.current?.querySelectorAll<HTMLElement>("[data-slot]") ?? [])].find(s => {
      const r = s.getBoundingClientRect();
      return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
    })?.dataset.slot ?? null;
    const move = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < DRAG_PX) return;
      moved = true;
      setDrag({ key: el.key, label: el.label, x: ev.clientX, y: ev.clientY, over: overSlot(ev) });
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", stop);
      setDrag(null);
    };
    const up = (ev: PointerEvent) => {
      stop();
      if (moved) change(d => setSlot(d, scene, el.key, overSlot(ev) as PauseSlot | CameraSlot | null));
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", stop);
  }
  const chip = (el: Elem) => (
    <button key={el.key} type="button" className="ed-chip" aria-pressed={selected === el.key} data-drag={drag?.key === el.key || undefined} title={el.hint} onPointerDown={e => grab(el, e)}
      onKeyDown={e => { if (e.key === "Enter" || e.key === " ") onSelect(el.key); }}>
      <el.icon className="w-3.5 h-3.5 shrink-0" /><span className="ed-chip-text">{el.label}</span>
    </button>
  );

  return (
    <div ref={box}>
      <div className="ed-screen">
        <PositionCanvas key={src} previewSrc={src} backdrop={backdrop} options={options} elementSize={size} activeElements={free.map(el => el.key)} positions={positions}
          selected={selected} onSelect={onSelect}
          onChange={(key, p) => {
            const el = byKey.get(key);
            if (el) change(d => patchEntry(d, el.field!, [key], { x: p.x, y: p.y, ...(p.scale !== undefined ? { scale: p.scale } : {}) }));
          }}>
          {slots.map(s => {
            const inside = widgets.filter(el => isOn(el) && el.slot === s.key);
            return (
              <div key={s.key} className="ed-slot" data-slot={s.key} data-over={drag?.over === s.key || undefined} style={pct(s.rect)}>
                <small>{s.label}{inside.length > 1 && <><Repeat className="w-3 h-3" /> im Wechsel</>}</small>
                {inside.map(chip)}
              </div>
            );
          })}
          {regions.map(r => (
            <button key={r.key} type="button" className="ed-region" aria-pressed={selected === r.key} style={{ ...pct(r.rect), zIndex: r.rect.w * r.rect.h > 400_000 ? 8 : 12 }} onClick={() => onSelect(r.key)}>
              <span>{r.label}</span>
            </button>
          ))}
        </PositionCanvas>
      </div>
      {slots.length > 0 && editable && (
        <div className="ed-tray"><small>Nicht im Bild</small>{widgets.filter(el => !isOn(el)).map(chip)}{widgets.every(isOn) && <em>alles verteilt</em>}</div>
      )}
      {drag && <div className="ed-ghost" style={{ left: drag.x, top: drag.y }}>{drag.label}</div>}
    </div>
  );
}
