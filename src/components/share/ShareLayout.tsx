"use client";

import { buttonClasses } from "@/components/ui/button-styles";
import type { ButtonVariant } from "@/components/ui/Button";
import { ChevronDown } from "@/components/icons";
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

/**
 * Aufbau des Teilen-Dialogs: Handy — Vorschau oben, darunter die Einstellungen, der Hauptknopf klebt unten.
 * Ab Tablet — Vorschau links, Einstellungen rechts.
 */
export function ShareLayout({ ratio, preview, below, actions, children }: { ratio: string; preview: ReactNode;
  /** Direkt unter der Vorschau (Punkte zum Blättern) */
  below?: ReactNode; actions: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 md:grid md:grid-cols-[17rem_minmax(0,1fr)] md:items-start md:gap-6">
      <div className="flex min-w-0 flex-col items-center gap-2 md:sticky md:top-0">
        <div className="relative h-[35dvh] max-h-[30rem] max-w-full overflow-hidden rounded-2xl border border-line bg-surface md:h-auto md:w-full" style={{ aspectRatio: ratio }}>
          {preview}
        </div>
        {below}
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        {children}
        <div className="sticky -bottom-5 z-10 -mx-5 -mb-5 flex flex-col gap-2 border-t border-line bg-surface-2 px-5 py-3 md:mx-0 md:px-0">{actions}</div>
      </div>
    </div>
  );
}

/** Schalter zum An- und Ausmachen */
export function Toggle({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}
      className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-control border border-line bg-surface px-3 text-left text-sm font-semibold text-fg disabled:opacity-50">
      {label}
      <span aria-hidden className={`flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors ${checked ? "bg-primary" : "bg-muted/40"}`}>
        <span className={`size-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-4" : ""}`} />
      </span>
    </button>
  );
}

/** Aufklappbarer Bereich; summary zeigt, was gerade eingestellt ist */
export function More({ label, summary, children }: { label: string; summary: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="flex flex-col gap-3">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}
        className="flex min-h-[44px] w-full items-center gap-2 rounded-control border border-line px-3 text-left text-sm font-semibold text-fg hover:bg-surface">
        {label}
        <span className="min-w-0 flex-1 truncate text-right text-xs font-normal text-muted">{summary}</span>
        <ChevronDown className={`size-4 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <div id={id} hidden={!open} className="flex flex-col gap-3 [&[hidden]]:hidden">{open && children}</div>
    </div>
  );
}

/** Knöpfe im Dialog: 44 px hoch, auch wenn die App ihre Grundschrift verkleinert */
export const shareButton = (variant: ButtonVariant, extra = "") => buttonClasses(variant, "lg", `min-h-[44px] ${extra}`);

/** Umschalter mit genau einer Auswahl; mit Pfeiltasten bedienbar */
export function Choice<T extends string>({ label, options, value, onChange, disabled, wide }: {
  label: string; options: { key: T; label: string; hint?: string }[]; value: T; onChange: (key: T) => void; disabled?: boolean;
  /** Über die ganze Breite, alle Knöpfe gleich groß */
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const onKeyDown = (e: KeyboardEvent) => {
    const by = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!by || disabled) return;
    e.preventDefault();
    const next = (options.findIndex(o => o.key === value) + by + options.length) % options.length;
    onChange(options[next].key);
    ref.current?.querySelectorAll<HTMLButtonElement>("[role=radio]")[next]?.focus();
  };
  return (
    <div ref={ref} role="radiogroup" aria-label={label} onKeyDown={onKeyDown} className={`flex gap-1 rounded-control border border-line bg-surface p-1 ${wide ? "w-full overflow-x-auto" : ""}`}>
      {options.map(o => (
        <button key={o.key} type="button" role="radio" aria-checked={o.key === value} tabIndex={o.key === value ? 0 : -1} disabled={disabled} onClick={() => onChange(o.key)}
          className={`min-h-[44px] whitespace-nowrap rounded-[calc(var(--radius-control)-0.25rem)] text-sm font-semibold transition-colors disabled:opacity-50 ${wide ? "flex-auto px-1" : "px-3"} ${o.key === value ? "bg-primary text-primary-ink" : "text-muted hover:text-fg"}`}>
          {o.label}{o.hint && <span className="ml-1 hidden text-xs opacity-70 sm:inline">{o.hint}</span>}
        </button>
      ))}
    </div>
  );
}
