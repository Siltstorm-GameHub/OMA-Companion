"use client";
import { supportsCommunityGoal } from "@/lib/community-goal";
import { FORMAT_GROUPS, TOURNAMENT_FORMATS, formatGroupOf, type FormatGroupKey } from "@/lib/tournament-formats";

/**
 * Formatwahl in zwei Schritten: erst die Spielart ("Gegeneinander spielen" / "Werte sammeln"), dann nur
 * die passenden Formate. "liga" (Liga mit Hin- und Rückrunde) wird als Liga-Modus angezeigt; die
 * Hin-/Rückrunde ist ein Schalter darunter (homeAway).
 */
export default function FormatPicker({ value, onChange, homeAway }: {
  value: string;
  onChange: (format: string) => void;
  /** Schalter "Hin- und Rückrunde" beim Liga-Modus */
  homeAway?: { checked: boolean; onChange: (checked: boolean) => void };
}) {
  // Die Spielart ergibt sich aus dem Format — ein Wechsel wählt das erste Format der neuen Spielart
  const group: FormatGroupKey = formatGroupOf(value) ?? "versus";
  const shown = value === "liga" ? "round_robin" : value;
  const groupCfg = FORMAT_GROUPS.find(g => g.key === group)!;
  const formats = TOURNAMENT_FORMATS.filter(f => groupCfg.formats.includes(f.value));

  function pickGroup(key: FormatGroupKey) {
    if (key !== group) onChange(FORMAT_GROUPS.find(g => g.key === key)!.formats[0]);
  }

  return (
    <div className="space-y-3">
      <div>
        <p className="text-xs text-subtle mb-2">Wie wird gespielt?</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {FORMAT_GROUPS.map(g => (
            <button key={g.key} type="button" onClick={() => pickGroup(g.key)} aria-pressed={group === g.key}
              className={`flex flex-col items-start gap-0.5 rounded-control px-3 py-2.5 border text-left transition-all ${
                group === g.key ? "border-primary/60 bg-primary/10" : "border-line bg-surface-2 hover:border-line-strong"
              }`}>
              <span className={`text-sm font-semibold ${group === g.key ? "text-primary-fg" : "text-fg/90"}`}>{g.label}</span>
              <span className="text-xs text-subtle">{g.desc}</span>
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="text-xs text-subtle mb-2">Format</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {formats.map(f => (
            <button key={f.value} type="button" onClick={() => onChange(f.value)}
              className={`flex flex-col items-start gap-1 rounded-control p-3 border-2 transition-all text-left ${
                shown === f.value ? "border-warning/30 bg-amber-500/10" : "border-line bg-surface-2 hover:border-line-strong"
              }`}>
              <span className={`text-sm font-semibold ${shown === f.value ? "text-amber-300" : "text-fg/90"}`}>{f.label}</span>
              <span className="text-xs text-subtle">{f.desc}</span>
              {supportsCommunityGoal(f.value) && <span className="text-xs font-medium text-primary-fg">🎯 Ziel möglich</span>}
            </button>
          ))}
        </div>
      </div>
      {homeAway && shown === "round_robin" && (
        <label className="flex items-center gap-2 text-sm text-fg/90 cursor-pointer select-none">
          <input type="checkbox" checked={homeAway.checked} onChange={e => homeAway.onChange(e.target.checked)} className="rounded shrink-0" />
          Hin- und Rückrunde spielen
        </label>
      )}
    </div>
  );
}

/**
 * Kompakte Variante als Auswahlliste (Reihen-Einstellungen, Spielabstimmung): Formate nach Spielart
 * gruppiert, "liga" als Liga-Modus mit Schalter "Hin- und Rückrunde spielen".
 */
export function FormatSelect({ value, onChange, className, noneLabel }: {
  value: string;
  onChange: (format: string) => void;
  className?: string;
  /** Gesetzt: zusätzliche leere Auswahl (z. B. "– Kein festes Format –") */
  noneLabel?: string;
}) {
  const roundRobin = value === "round_robin" || value === "liga";
  return (
    <>
      <select value={value === "liga" ? "round_robin" : value}
        onChange={e => onChange(e.target.value === "round_robin" && value === "liga" ? "liga" : e.target.value)} className={className}>
        {noneLabel !== undefined && <option value="">{noneLabel}</option>}
        {FORMAT_GROUPS.map(grp => (
          <optgroup key={grp.key} label={grp.label}>
            {TOURNAMENT_FORMATS.filter(f => grp.formats.includes(f.value)).map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
          </optgroup>
        ))}
      </select>
      {roundRobin && (
        <label className="mt-2 flex items-center gap-2 text-sm text-fg/90 cursor-pointer select-none">
          <input type="checkbox" checked={value === "liga"} onChange={e => onChange(e.target.checked ? "liga" : "round_robin")} className="rounded shrink-0" />
          Hin- und Rückrunde spielen
        </label>
      )}
    </>
  );
}
