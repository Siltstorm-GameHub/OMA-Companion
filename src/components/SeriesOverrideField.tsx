"use client";
import type { ReactNode } from "react";
import { Link2 } from "lucide-react";

/**
 * Feld eines Reihen-Termins, das normalerweise aus der Reihe kommt. Zu sehen ist nur der Wert der Reihe;
 * das eigentliche Eingabefeld erscheint erst unter "Für diesen Termin abweichen". "Wert der Reihe
 * übernehmen" schließt es wieder und setzt den Wert zurück (onReset).
 */
export default function SeriesOverrideField({ label, labelCls, seriesValue, open, onOpen, onReset, children }: {
  label: ReactNode;
  labelCls: string;
  /** Anzeige des Reihen-Werts, z. B. "Valorant" oder "unbegrenzt" */
  seriesValue: ReactNode;
  open: boolean;
  onOpen: () => void;
  onReset: () => void;
  children: ReactNode;
}) {
  if (!open) {
    return (
      <div>
        <p className={labelCls}>{label}</p>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line bg-surface-2 px-3 py-2">
          <span className="flex min-w-0 items-center gap-1.5 text-sm text-fg/90">
            <Link2 className="h-3.5 w-3.5 shrink-0 text-primary-fg/80" aria-hidden />
            <span className="min-w-0 break-words">{seriesValue}</span>
            <span className="text-xs text-subtle">· aus der Reihe</span>
          </span>
          <button type="button" onClick={onOpen} className="text-xs font-medium text-primary hover:text-primary-fg max-lg:min-h-10">
            Für diesen Termin abweichen
          </button>
        </div>
      </div>
    );
  }
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={labelCls}>{label} <span className="font-normal text-amber-400">· Abweichung für diesen Termin</span></p>
        <button type="button" onClick={onReset} className="text-xs text-primary hover:text-primary-fg max-lg:min-h-10">
          Wert der Reihe übernehmen
        </button>
      </div>
      {children}
    </div>
  );
}
