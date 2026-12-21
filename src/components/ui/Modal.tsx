"use client";

import { useEffect, useId, useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";
import { X } from "@/components/icons";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  /** "xl": nutzt die Bildschirmbreite (bis 1440 px) — für große Grafiken. */
  size?: "sm" | "md" | "lg" | "xl" | "drawer";
  children: ReactNode;
  /**
   * Ersetzt die Standard-Panel-Optik (glass-heavy, abgerundet) komplett —
   * für Fälle, in denen das Modal selbst ein Bildschirm-Rahmen sein soll
   * (Gaming-Zimmer: das Profil-Popup sieht aus wie der angeklickte Monitor).
   * Wenn gesetzt, ersetzt diese Klasse `glass-heavy rounded-2xl` komplett,
   * statt sie nur zu ergänzen — jeder Monitor-Skin bringt seine eigene
   * Hintergrund-/Rahmenfarbe mit.
   */
  panelClassName?: string;
}

const PANEL_WIDTH: Record<"sm" | "md" | "lg" | "xl", string> = {
  sm: "max-w-sm",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-[1440px]",
};

export function Modal({ open, onClose, title, size = "md", children, panelClassName }: ModalProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const isDrawer = size === "drawer";

  // onClose per Ref referenzieren statt als Effekt-Dependency: Aufrufer geben hier oft bei jedem
  // Render eine neue Funktionsreferenz rein (z.B. ConfirmDialog bei jedem Tastendruck im
  // Eingabefeld) — mit onClose als Dependency würde der Effekt dann erneut laufen und
  // panelRef.current?.focus() den Fokus aus dem Eingabefeld zurück aufs Panel reißen.
  // Aktualisiert wird der Ref nach dem Rendern (Layout-Effekt läuft vor den übrigen Effekten und
  // vor jedem Tastendruck), nicht während des Renderns — das verlangt die React-Regel react-hooks/refs.
  const onCloseRef = useRef(onClose);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    triggerRef.current = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", handler);
    return () => {
      window.removeEventListener("keydown", handler);
      triggerRef.current?.focus?.();
    };
  }, [open]);

  if (!open && !isDrawer) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-black/60 transition-opacity duration-300"
        style={{ opacity: open ? 1 : 0, pointerEvents: open ? "auto" : "none" }}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={isDrawer ? "fixed inset-y-0 right-0 z-50 flex" : "fixed inset-0 z-50 flex items-center justify-center p-4"}
        style={isDrawer ? { pointerEvents: open ? "auto" : "none" } : undefined}
        onClick={isDrawer ? undefined : onClose}
      >
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={title ? titleId : undefined}
          tabIndex={-1}
          onClick={(e) => e.stopPropagation()}
          className={
            isDrawer
              ? `w-full sm:w-[500px] h-full bg-sidebar border-l border-line shadow-2xl flex flex-col transition-transform duration-300 ease-out outline-none ${open ? "translate-x-0" : "translate-x-full"}`
              : `${panelClassName ?? "glass-heavy rounded-2xl"} w-full ${PANEL_WIDTH[size as "sm" | "md" | "lg" | "xl"]} max-h-[90vh] flex flex-col outline-none`
          }
        >
          {title && (
            <div className="flex items-center gap-3 px-5 py-4 border-b border-line shrink-0">
              <h2 id={titleId} className="font-extrabold text-fg flex-1 truncate">{title}</h2>
              <button onClick={onClose} aria-label="Schließen" className="grid size-10 place-items-center rounded-control hover:bg-surface-2 text-subtle hover:text-fg transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          <div className={isDrawer ? "flex-1 flex flex-col min-h-0" : "p-5 overflow-y-auto"}>
            {children}
          </div>
        </div>
      </div>
    </>
  );
}
