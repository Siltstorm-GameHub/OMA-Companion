"use client";

import { Switch } from "@/app/(app)/(dashboard)/events/verwalten/[id]/edit-shared";
import { EMPTY_GATE, MAX_PROOF_TEXT, gateSummary, type GateScope, type RegistrationGate } from "@/lib/registration-gate";

const SCOPES: { value: GateScope; label: string; hint: string }[] = [
  { value: "season", label: "Einmal pro Saison", hint: "Wer bestätigt ist, ist auch bei den nächsten Terminen dabei." },
  { value: "term", label: "Bei jedem Termin neu", hint: "Zu jedem Termin melden sich alle neu an." },
];

/**
 * Einstellung "Anmeldung mit Bestätigung und Nachweis" (lib/registration-gate.ts) — gleich in Wizard,
 * Event- und Reihen-Verwaltung. Nur einblenden, wenn gateAvailable() zutrifft.
 *
 * `series`: Reihe selbst bzw. Termin einer Reihe → "einmal pro Saison / je Termin" wählbar.
 * `inherited` gesetzt (auch null): Termin einer Reihe — value null heißt "wie die Reihe".
 */
export default function RegistrationGateFields({ value, onChange, series = false, inherited }: {
  value: RegistrationGate | null;
  onChange: (v: RegistrationGate | null) => void;
  series?: boolean;
  inherited?: RegistrationGate | null;
}) {
  const isTerm = inherited !== undefined;
  if (isTerm && !value) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm text-fg/90">{gateSummary(inherited, true)}</p>
          <p className="text-xs text-subtle">Bestätigung der Anmeldungen, wie in der Reihe eingestellt</p>
        </div>
        <button type="button" onClick={() => onChange(inherited ?? { ...EMPTY_GATE, approval: true, scope: "term" })}
          className="text-xs font-semibold text-primary-fg hover:underline max-lg:min-h-10">
          Für diesen Termin ändern
        </button>
      </div>
    );
  }
  const g = value ?? EMPTY_GATE;
  const set = (patch: Partial<RegistrationGate>) => {
    const next = { ...g, ...patch };
    // Aus: Einzel-Event/Reihe ohne eigene Einstellung, Termin ausdrücklich "ohne Bestätigung"
    onChange(next.approval ? next : isTerm ? { ...EMPTY_GATE } : null);
  };
  const check = "size-4 shrink-0 rounded accent-primary";
  return (
    <div className="space-y-3">
      <Switch checked={g.approval} onChange={v => set(v ? { approval: true } : { approval: false, proof: false })}
        label="Anmeldungen bestätigen"
        hint={g.approval ? "Du bestätigst jede Anmeldung. Offene Anfragen belegen keinen Platz." : "Wer sich anmeldet, ist sofort dabei"} />
      {g.approval && (
        <div className="space-y-3 border-l-2 border-line pl-3">
          <Switch checked={g.proof} onChange={v => set({ proof: v })}
            label="Screenshot verlangen"
            hint="Zum Beispiel für ein zurückgesetztes Profil oder den Rang im Spiel" />
          {g.proof && (
            <label className="block space-y-1">
              <span className="text-xs text-subtle">Was soll auf dem Screenshot zu sehen sein?</span>
              <textarea value={g.proofText} onChange={e => set({ proofText: e.target.value })} rows={2} maxLength={MAX_PROOF_TEXT}
                placeholder="z. B. Dein Profil mit Name und Level 1, nicht älter als heute"
                className="w-full resize-none rounded-control border border-line bg-surface-2 px-3 py-2 text-sm text-fg placeholder:text-subtle focus:border-primary focus:outline-none" />
            </label>
          )}
          <fieldset className="space-y-1.5">
            <legend className="mb-1 text-xs text-subtle">Zusätzlich abfragen</legend>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-fg/90 max-lg:min-h-10">
              <input type="checkbox" checked={g.askName} onChange={e => set({ askName: e.target.checked })} className={check} /> Name im Spiel
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-fg/90 max-lg:min-h-10">
              <input type="checkbox" checked={g.askRank} onChange={e => set({ askRank: e.target.checked })} className={check} /> Rang im Spiel
            </label>
          </fieldset>
          {(series || isTerm) && (
            <fieldset className="space-y-1.5">
              <legend className="mb-1 text-xs text-subtle">Wie oft wird bestätigt?</legend>
              {SCOPES.map(s => (
                <label key={s.value} className="flex cursor-pointer items-start gap-2 max-lg:min-h-10">
                  <input type="radio" checked={g.scope === s.value} onChange={() => set({ scope: s.value })} className="mt-0.5 size-4 shrink-0 accent-primary" />
                  <span>
                    <span className="block text-sm text-fg/90">{s.label}</span>
                    <span className="block text-xs text-subtle">{s.hint}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          )}
        </div>
      )}
      {isTerm && (
        <button type="button" onClick={() => onChange(null)} className="text-xs font-semibold text-primary-fg hover:underline max-lg:min-h-10">
          Wieder wie die Reihe ({gateSummary(inherited, true)})
        </button>
      )}
    </div>
  );
}
