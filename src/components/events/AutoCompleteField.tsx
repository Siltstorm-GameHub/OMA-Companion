"use client";
// Schalter "Automatisch abschließen" einer Challenge (lib/challenge.ts, nur Mods). Gemeinsam für Assistent,
// Event-Einstellungen und Terminplanung einer Challenge-Reihe — steht dort unter der Meldefrist.

import { AUTO_REVIEW_HOURS } from "@/lib/challenge";

const fieldCls = "w-full rounded-control px-3 py-2 text-sm text-fg outline-none bg-surface-2 border border-line focus:border-primary/50 transition-colors";

export default function AutoCompleteField({ value, onChange, inherited, perRound = false }: {
  /** null = keine eigene Angabe (wie die Reihe bzw. aus) */
  value: boolean | null;
  onChange: (next: boolean | null) => void;
  /** Runde einer Challenge-Reihe: Einstellung der Reihe. Nicht gesetzt = keine Reihe */
  inherited?: boolean;
  /** Einstellung der Reihe: gilt für jede Runde */
  perRound?: boolean;
}) {
  const on = value ?? inherited ?? false;
  const hint = (
    <span className="text-xs text-subtle mt-1 block">
      {on
        ? `Nach der Meldefrist bleiben ${AUTO_REVIEW_HOURS} Stunden zum Prüfen, dann schließt die App ab und verteilt die Belohnungen. Ergebnisse zählen nur mit Screenshot. Du kannst jederzeit anhalten oder selbst abschließen.`
        : `${perRound ? "Jede Runde" : "Die Challenge"} wartet nach der Meldefrist, bis du sie abschließt.`}
      {on && perRound && " Gilt für alle Runden, auch für noch offene. Das Ende der Saison schließt weiter ein Mod ab."}
    </span>
  );
  if (inherited !== undefined) {
    return (
      <label className="block">
        <span className="text-xs text-subtle mb-1 block">Abschluss</span>
        <select value={value == null ? "" : value ? "1" : "0"} className={fieldCls} onChange={e => onChange(e.target.value === "" ? null : e.target.value === "1")}>
          <option value="">Wie die Reihe ({inherited ? "automatisch" : "von Hand"})</option>
          <option value="1">Automatisch</option>
          <option value="0">Von Hand</option>
        </select>
        {hint}
      </label>
    );
  }
  return (
    <label className="flex items-start gap-2 text-sm text-fg/90 cursor-pointer select-none">
      <input type="checkbox" checked={on} className="rounded mt-0.5 accent-primary" onChange={e => onChange(e.target.checked)} />
      <span>Automatisch abschließen{hint}</span>
    </label>
  );
}
