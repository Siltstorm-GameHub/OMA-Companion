"use client";
import {
  factorKey, formatFactor, formatFactorValue, missingFactors, needsInput, resolveFactor, SCORE_FACTOR_FORMAT, totalCap, type ScoreFactor,
} from "@/lib/score-factor";
import { computeTurnierpunkte } from "@/lib/series-event-points";
import { formatDecimal } from "@/lib/format-number";
import { NumberInput } from "@/components/ui/NumberInput";

/**
 * Angaben zu den Multiplikator-Regeln beim Melden, Prüfen und Eintragen: Auswahl, Zahl oder Ja/Nein.
 * Regeln, deren Zahl aus einer Statistik kommt, brauchen keine Eingabe und erscheinen hier nicht.
 */
export default function ScoreFactorSelect({ factors, value, onChange, className, disabled, showLabel = true, checkbox = false }: {
  factors: ScoreFactor[];
  /** Marker "_f_<ID>" → Angabe (Options-ID, "yes"/"no", "n20") */
  value: Record<string, string>;
  onChange: (key: string, marker: string) => void;
  className?: string;
  disabled?: boolean;
  showLabel?: boolean;
  /** Ja/Nein als Haken (Spieler meldet, ohne Haken = Nein) statt als Auswahl, die auch "fehlt" zeigen kann */
  checkbox?: boolean;
}) {
  return factors.filter(needsInput).map(f => {
    const key = factorKey(f);
    const missing = missingFactors([f], value).length > 0;
    const aria = { "aria-label": f.name, "aria-invalid": missing || undefined, disabled, className };
    if (f.kind === "yesno" && checkbox) {
      return (
        <label key={f.id} className="flex min-h-10 cursor-pointer select-none items-center gap-2 self-end text-sm text-fg">
          <input type="checkbox" checked={value[key] === "yes"} disabled={disabled} aria-label={f.name}
            onChange={e => onChange(key, e.target.checked ? "yes" : "no")} className="size-4 shrink-0 rounded" />
          {showLabel && f.name}
        </label>
      );
    }
    const options = f.kind === "yesno" && f.yesNo
      ? [{ id: "yes", label: "Ja", ...f.yesNo.yes }, { id: "no", label: "Nein", ...f.yesNo.no }]
      : f.options;
    return (
      <label key={f.id} className="block text-xs text-muted space-y-1">
        {showLabel && <span>{f.name}</span>}
        {f.kind === "number" ? (
          <NumberInput {...aria} min={0} step="any" inputMode="decimal" placeholder="–" value={value[key]?.slice(1) ?? ""}
            onChange={e => onChange(key, e.target.value === "" ? "" : `n${e.target.value}`)} />
        ) : (
          <select {...aria} value={missing ? "" : value[key]} onChange={e => onChange(key, e.target.value)}>
            <option value="" disabled>Bitte wählen</option>
            {options.map(o => <option key={o.id} value={o.id}>{o.label} ({formatFactorValue(o, f)})</option>)}
          </select>
        )}
      </label>
    );
  });
}

/** Gespeicherte Angaben eines Eintrags ("_f_…"-Marker) */
export function factorChoicesOf(stats: Record<string, unknown> | null | undefined): Record<string, string> {
  return Object.fromEntries(Object.entries(stats ?? {}).filter((e): e is [string, string] => e[0].startsWith("_f_") && typeof e[1] === "string"));
}

/** Beim Melden: ein nicht gesetzter Haken heißt Nein */
export function withUncheckedNo(factors: ScoreFactor[], choices: Record<string, string>): Record<string, string> {
  return { ...Object.fromEntries(factors.filter(f => f.kind === "yesno").map(f => [factorKey(f), "no"])), ...choices };
}

export type FactorPreviewConfig = Parameters<typeof computeTurnierpunkte>[1];

/** Live-Vorschau beim Melden: welche Multiplikatoren gelten und was die Werte damit an Eventpunkten ergeben */
export function FactorPreview({ factors, cfg, stats, choices }: {
  factors: ScoreFactor[];
  cfg: FactorPreviewConfig;
  stats: Record<string, string>;
  choices: Record<string, string>;
}) {
  if (factors.length === 0 || missingFactors(factors, choices).length > 0) return null;
  const values = Object.fromEntries(Object.entries(stats).filter(([k, v]) => !k.startsWith("_") && v !== "").map(([k, v]) => [k, Number(v)]));
  if (Object.keys(values).length === 0) return null;
  const entry = { ...values, ...choices };
  const points = (rules: ScoreFactor[]) =>
    computeTurnierpunkte([{ entries: [{ userId: "me", statsJson: JSON.stringify(entry) }] }], { ...cfg, scoreFactors: rules }, SCORE_FACTOR_FORMAT).me ?? 0;
  const total = points(factors), plain = points([]), cap = totalCap(factors);
  return (
    <div className="space-y-1.5 rounded-control bg-surface-2/60 p-3" aria-live="polite">
      <ul className="space-y-0.5 text-xs text-muted">
        <li className="flex justify-between gap-3"><span>Ohne Multiplikator</span><span className="tabular-nums">{formatDecimal(plain, 2)}</span></li>
        {factors.map(f => {
          const v = resolveFactor(f, entry);
          return v && (
            <li key={f.id} className="flex justify-between gap-3">
              <span>{f.kind === "choice" ? `${f.name}: ${v.label}` : v.label}{f.fields?.length ? ` (nur ${f.fields.join(", ")})` : ""}</span>
              <span className="text-right tabular-nums">{formatFactorValue(v, f)}</span>
            </li>
          );
        })}
        {cap !== null && <li className="flex justify-between gap-3"><span>Alle zusammen höchstens</span><span className="tabular-nums">{formatFactor(cap)}</span></li>}
      </ul>
      <p className="flex justify-between gap-3 border-t border-line pt-1.5 text-sm font-extrabold text-primary-fg">
        <span>Ergibt</span><span className="tabular-nums">{formatDecimal(total, 2)} Eventpunkte</span>
      </p>
    </div>
  );
}

/** Fehlertext, wenn eine Angabe fehlt — sonst null */
export function missingChoiceText(factors: ScoreFactor[], choices: Record<string, unknown> | undefined): string | null {
  const missing = missingFactors(factors, choices);
  return missing.length > 0 ? `Bitte noch angeben: ${missing.map(f => f.name).join(", ")}` : null;
}
