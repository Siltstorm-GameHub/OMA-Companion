"use client";
import { Plus, Trash2, X } from "@/components/icons";
import { NumberInput } from "@/components/ui/NumberInput";
import {
  DEFAULT_NUMBER_RULE, DEFAULT_YES_NO, MAX_FACTOR, MAX_FACTOR_OPTIONS, MAX_FACTOR_RULES, newFactorId, sanitizeScoreFactors, totalCap, withTotalCap,
  type FactorKind, type FactorValue, type NumberRule, type ScoreFactor, type ScoreFactorOption,
} from "@/lib/score-factor";

const inputCls = "w-full rounded-control px-3 py-2 text-sm text-fg outline-none bg-surface-2 border border-line-strong focus:border-primary/50 transition-colors";
const chipCls = (on: boolean) =>
  `min-h-9 rounded-control border px-3 text-xs font-semibold ${on ? "border-primary/40 bg-primary-soft text-primary-fg" : "border-line-strong bg-surface-2 text-muted hover:text-fg"}`;

const KINDS: { kind: FactorKind; label: string; hint: string }[] = [
  { kind: "choice", label: "Auswahl", hint: "Der Spieler wählt eine Option, z. B. Rolle, Schwierigkeitsgrad, Charakter oder Waffe." },
  { kind: "number", label: "Zahl", hint: "Es zählt, wie weit der Spieler kam, z. B. Wellen, Level oder Ebenen." },
  { kind: "yesno", label: "Ja/Nein", hint: "Der Spieler setzt einen Haken, z. B. „Ohne Tod geschafft“." },
];

const option = (label = "", factor = 1): ScoreFactorOption => ({ id: newFactorId(), label, factor });
const rule = (patch: Partial<ScoreFactor>): ScoreFactor => ({ id: newFactorId(), name: "", kind: "choice", options: [option(), option()], ...patch });
/** Startpunkte zum freien Anpassen — die leere Regel deckt alles andere ab */
const TEMPLATES: { label: string; make: (statFields: string[]) => ScoreFactor }[] = [
  { label: "Leere Regel", make: () => rule({}) },
  { label: "Rolle", make: () => rule({ name: "Rolle", options: [option("Tank"), option("Schaden"), option("Supporter", 1.3)] }) },
  { label: "Schwierigkeitsgrad", make: () => rule({ name: "Schwierigkeitsgrad", options: [option("Normal"), option("Schwer", 1.5)] }) },
  {
    label: "Wellen",
    make: statFields => {
      const stat = statFields.find(f => /welle|wave/i.test(f));
      return rule({ name: stat ?? "Wellen", kind: "number", number: { ...DEFAULT_NUMBER_RULE, ...(stat && { stat }) } });
    },
  },
  { label: "Ja/Nein", make: () => rule({ name: "Ohne Tod geschafft", kind: "yesno", yesNo: DEFAULT_YES_NO }) },
];

function FactorInput({ value, onChange, label, min = 0, step = "0.1" }: { value: number; onChange: (n: number) => void; label: string; min?: number; step?: string }) {
  return (
    <NumberInput min={min} max={MAX_FACTOR} step={step} inputMode="decimal" aria-label={label} value={value}
      onChange={e => onChange(Math.max(min, Number(e.target.value) || 0))} className={`${inputCls} text-center`} />
  );
}

/** Faktor einer Option: eine Zahl, oder (perField) eine je Statistik */
function ValueInputs({ value, onChange, perField, fields, label }: {
  value: FactorValue; onChange: (v: FactorValue) => void; perField: boolean; fields: string[]; label: string;
}) {
  if (!perField) return <div className="w-20 shrink-0"><FactorInput label={`Faktor ${label}`} value={value.factor} onChange={factor => onChange({ factor })} /></div>;
  return (
    <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-3">
      {fields.map(s => (
        <label key={s} className="min-w-0 space-y-1 text-xs text-muted">
          <span className="block truncate">{s}</span>
          <FactorInput label={`Faktor ${label}, ${s}`} value={value.byField?.[s] ?? value.factor}
            onChange={n => onChange({ ...value, byField: { ...value.byField, [s]: n } })} />
        </label>
      ))}
    </div>
  );
}

function NumberFields({ value, onChange, statFields }: { value: NumberRule; onChange: (v: NumberRule) => void; statFields: string[] }) {
  const set = (patch: Partial<NumberRule>) => onChange({ ...value, ...patch });
  const gone = !!value.stat && !statFields.includes(value.stat);
  return (
    <div className="space-y-3">
      <label className="block space-y-1 text-xs text-muted">
        <span>Woher kommt die Zahl?</span>
        <select value={value.stat ?? ""} onChange={e => set({ stat: e.target.value || undefined })} className={inputCls}>
          <option value="">Spieler gibt sie beim Melden an</option>
          {statFields.map(s => <option key={s} value={s}>Statistik „{s}“</option>)}
          {gone && <option value={value.stat}>Statistik „{value.stat}“ (fehlt)</option>}
        </select>
        {gone && <span className="block text-warning">Diese Statistik wird nicht mehr erfasst. Die Regel rechnet dann mit 0.</span>}
      </label>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" aria-pressed={value.mode === "tiers"} onClick={() => set({ mode: "tiers" })} className={chipCls(value.mode === "tiers")}>In Stufen</button>
        <button type="button" aria-pressed={value.mode === "linear"} onClick={() => set({ mode: "linear" })} className={chipCls(value.mode === "linear")}>Gleichmäßig</button>
      </div>
      {value.mode === "tiers" ? (
        <div className="space-y-2">
          {value.tiers.map((t, i) => {
            const setTier = (patch: Partial<typeof t>) => set({ tiers: value.tiers.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
            return (
              <div key={i} className="flex items-center gap-2 text-sm text-muted">
                <span>ab</span>
                <div className="w-24"><NumberInput min={0} inputMode="decimal" aria-label={`Stufe ${i + 1} ab`} value={t.from}
                  onChange={e => setTier({ from: Math.max(0, Number(e.target.value) || 0) })} className={`${inputCls} text-center`} /></div>
                <span>×</span>
                <div className="w-20"><FactorInput label={`Faktor Stufe ${i + 1}`} value={t.factor} onChange={factor => setTier({ factor })} /></div>
                <button type="button" aria-label={`Stufe ${i + 1} entfernen`} disabled={value.tiers.length <= 1}
                  onClick={() => set({ tiers: value.tiers.filter((_, j) => j !== i) })}
                  className="grid size-9 shrink-0 place-items-center rounded-control text-subtle hover:bg-danger-soft hover:text-danger disabled:opacity-30"><X className="size-4" /></button>
              </div>
            );
          })}
          {value.tiers.length < MAX_FACTOR_OPTIONS && (
            <button type="button" className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-primary-fg hover:text-fg"
              onClick={() => { const last = value.tiers.at(-1) ?? { from: 0, factor: 1 }; set({ tiers: [...value.tiers, { from: last.from + 10, factor: last.factor }] }); }}>
              <Plus className="size-4" /> Stufe
            </button>
          )}
          <p className="text-xs text-subtle">Es gilt die höchste erreichte Stufe. Darunter ×1.</p>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <label className="space-y-1 text-xs text-muted"><span>Zuschlag je 1</span>
              <FactorInput label="Zuschlag je 1" min={-MAX_FACTOR} step="0.01" value={value.per} onChange={per => set({ per })} /></label>
            <label className="space-y-1 text-xs text-muted"><span>Zählt erst über</span>
              <NumberInput min={0} inputMode="decimal" value={value.above} onChange={e => set({ above: Math.max(0, Number(e.target.value) || 0) })} className={`${inputCls} text-center`} /></label>
            <label className="space-y-1 text-xs text-muted"><span>Höchstens ×</span>
              <FactorInput label="Höchster Faktor" value={value.max} onChange={max => set({ max })} /></label>
          </div>
          <p className="text-xs text-subtle">Beispiel: 0,02 je 1 ergibt bei 10 den Faktor ×1,2. Ein Minuswert zieht ab, z. B. −0,05 je Tod.</p>
        </div>
      )}
    </div>
  );
}

function RuleCard({ f, onChange, onRemove, statFields }: { f: ScoreFactor; onChange: (f: ScoreFactor) => void; onRemove: () => void; statFields: string[] }) {
  const set = (patch: Partial<ScoreFactor>) => onChange({ ...f, ...patch });
  // Umbenannte/entfernte Stats zählen hier nicht mehr als Auswahl
  const picked = (f.fields ?? []).filter(x => statFields.includes(x));
  const affected = picked.length > 0 ? picked : statFields;
  const values: FactorValue[] = f.kind === "yesno" ? Object.values(f.yesNo ?? {}) : f.kind === "choice" ? f.options : [];
  const perField = values.some(v => v.byField);
  const mapValues = (fn: (v: FactorValue) => FactorValue) => set(f.kind === "yesno"
    ? { yesNo: { yes: fn((f.yesNo ?? DEFAULT_YES_NO).yes), no: fn((f.yesNo ?? DEFAULT_YES_NO).no) } }
    : { options: f.options.map(o => ({ id: o.id, label: o.label, ...fn(o) })) });
  const setOption = (id: string, patch: Partial<ScoreFactorOption>) => set({ options: f.options.map(o => (o.id === id ? { ...o, ...patch } : o)) });
  const yesNo = f.yesNo ?? DEFAULT_YES_NO;
  const incomplete = sanitizeScoreFactors([f]).length === 0 || (f.kind === "choice" && f.options.some(o => !o.label.trim()));

  return (
    <div className="space-y-3 rounded-control border border-line bg-surface p-3">
      <div className="flex items-end gap-2">
        <label className="block min-w-0 flex-1 space-y-1 text-xs text-muted">
          <span>Wovon hängt der Multiplikator ab?</span>
          <input value={f.name} maxLength={40} onChange={e => set({ name: e.target.value })} placeholder="z. B. Rolle, Wellen, Charakter" className={inputCls} />
        </label>
        <button type="button" onClick={onRemove} aria-label={`Regel ${f.name || "ohne Namen"} entfernen`}
          className="grid size-10 shrink-0 place-items-center rounded-control text-subtle hover:bg-danger-soft hover:text-danger"><Trash2 className="size-4" /></button>
      </div>

      <div className="space-y-1.5">
        <div className="flex flex-wrap gap-1.5">
          {KINDS.map(k => (
            <button key={k.kind} type="button" aria-pressed={f.kind === k.kind} className={chipCls(f.kind === k.kind)}
              onClick={() => set({ kind: k.kind, ...(k.kind === "number" && !f.number && { number: DEFAULT_NUMBER_RULE }), ...(k.kind === "yesno" && !f.yesNo && { yesNo: DEFAULT_YES_NO }), ...(k.kind === "choice" && f.options.length === 0 && { options: [option(), option()] }) })}>
              {k.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-subtle">{KINDS.find(k => k.kind === f.kind)?.hint}</p>
      </div>

      {f.kind === "number" && <NumberFields value={f.number ?? DEFAULT_NUMBER_RULE} onChange={number => set({ number })} statFields={statFields} />}

      {f.kind === "yesno" && (["yes", "no"] as const).map(k => (
        <div key={k} className={perField ? "space-y-2" : "flex items-center gap-2"}>
          <span className="w-16 text-sm text-fg">{k === "yes" ? "Ja" : "Nein"}</span>
          <ValueInputs label={k === "yes" ? "Ja" : "Nein"} value={yesNo[k]} perField={perField} fields={affected} onChange={v => set({ yesNo: { ...yesNo, [k]: v } })} />
        </div>
      ))}

      {f.kind === "choice" && (
        <div className="space-y-2">
          <div className="flex gap-2 text-xs text-muted">
            <span className="flex-1">Option</span>{!perField && <span className="w-20">Faktor</span>}<span className="w-9" />
          </div>
          {f.options.map((o, i) => (
            <div key={o.id} className={perField ? "space-y-2 border-b border-line pb-3 last:border-0" : ""}>
              <div className="flex items-center gap-2">
                <input value={o.label} maxLength={40} aria-label={`Option ${i + 1}`} onChange={e => setOption(o.id, { label: e.target.value })}
                  placeholder={`Option ${i + 1}`} className={`${inputCls} min-w-0 flex-1`} />
                {!perField && <ValueInputs label={o.label || `Option ${i + 1}`} value={o} perField={false} fields={affected} onChange={v => setOption(o.id, v)} />}
                <button type="button" aria-label={`Option ${i + 1} entfernen`} disabled={f.options.length <= 1}
                  onClick={() => set({ options: f.options.filter(x => x.id !== o.id) })}
                  className="grid size-9 shrink-0 place-items-center rounded-control text-subtle hover:bg-danger-soft hover:text-danger disabled:opacity-30"><X className="size-4" /></button>
              </div>
              {perField && <ValueInputs label={o.label || `Option ${i + 1}`} value={o} perField fields={affected} onChange={v => setOption(o.id, v)} />}
            </div>
          ))}
          {f.options.length < MAX_FACTOR_OPTIONS && (
            <button type="button" onClick={() => set({ options: [...f.options, perField ? { ...option(), byField: Object.fromEntries(affected.map(s => [s, 1])) } : option()] })}
              className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-primary-fg hover:text-fg"><Plus className="size-4" /> Option</button>
          )}
        </div>
      )}

      {statFields.length > 1 && (
        <div className="space-y-2 border-t border-line pt-3">
          <p className="text-xs text-muted">Gilt für {picked.length === 0 ? "alle Statistiken" : "nur"}</p>
          <div className="flex flex-wrap gap-1.5">
            {statFields.map(s => {
              const on = picked.includes(s);
              return (
                <button key={s} type="button" aria-pressed={on} className={chipCls(on)}
                  onClick={() => { const next = on ? picked.filter(x => x !== s) : [...picked, s]; set({ fields: next.length ? next : undefined }); }}>{s}</button>
              );
            })}
          </div>
          {f.kind !== "number" && affected.length > 1 && (
            <label className="flex cursor-pointer select-none items-center gap-2 text-sm text-fg">
              <input type="checkbox" checked={perField} className="shrink-0 rounded"
                onChange={e => mapValues(v => (e.target.checked ? { factor: v.factor, byField: Object.fromEntries(affected.map(s => [s, v.factor])) } : { factor: v.factor }))} />
              Faktor je Statistik verschieden
            </label>
          )}
        </div>
      )}
      {incomplete && <p className="text-xs text-warning">Noch unvollständig: Regeln und Optionen ohne Namen oder Wert werden nicht gespeichert.</p>}
    </div>
  );
}

/**
 * Multiplikator-Regeln einrichten (lib/score-factor.ts). Genutzt beim Anlegen und Bearbeiten von Events
 * und Reihen. Beliebig viele Regeln, je Regel frei wählbar, wovon sie abhängt und wofür sie gilt.
 */
export default function ScoreFactorEditor({ value, onChange, statFields, warning, hint, tableScoring = false }: {
  value: ScoreFactor[];
  onChange: (v: ScoreFactor[]) => void;
  /** Stats, die ein Multiplikator betreffen kann */
  statFields: string[];
  /** Warum die Multiplikatoren gerade nichts bewirken würden (z.B. ein Stat entscheidet den Sieg) */
  warning?: string | null;
  hint?: string;
  /** Festes Spiel: Multiplikatoren wirken auf die Tabellenpunkte */
  tableScoring?: boolean;
}) {
  const cap = totalCap(value);
  const update = (next: ScoreFactor[], nextCap = cap) => onChange(withTotalCap(next, nextCap));
  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm text-fg">Multiplikatoren</p>
        <p className="text-xs text-subtle">
          Multiplizieren die {tableScoring ? "Tabellenpunkte" : "Eventpunkte"} eines Spielers, je nachdem, was er gespielt oder erreicht hat. Du legst selbst fest, wovon das abhängt.
          {" "}{tableScoring ? "Sie zählen auch in der Reihentabelle." : "Die Reihentabelle rechnet ohne sie."}{hint && <> {hint}</>}
        </p>
      </div>

      {value.length > 0 && warning && <p className="rounded-control bg-warning-soft px-3 py-2 text-xs text-warning">{warning}</p>}
      {value.map(f => (
        <RuleCard key={f.id} f={f} statFields={statFields}
          onChange={next => update(value.map(x => (x.id === f.id ? next : x)))}
          onRemove={() => update(value.filter(x => x.id !== f.id))} />
      ))}

      {value.length < MAX_FACTOR_RULES && (
        <div className="space-y-1.5">
          <p className="text-xs text-muted">{value.length > 0 ? "Weitere Regel" : "Regel hinzufügen"} (Vorlagen lassen sich frei anpassen)</p>
          <div className="flex flex-wrap gap-1.5">
            {TEMPLATES.map(t => (
              <button key={t.label} type="button" onClick={() => update([...value, t.make(statFields)])}
                className={`${chipCls(false)} inline-flex items-center gap-1`}><Plus className="size-3" /> {t.label}</button>
            ))}
          </div>
        </div>
      )}

      {(value.length > 1 || cap !== null) && value.length > 0 && (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex cursor-pointer select-none items-center gap-2 text-sm text-fg">
              <input type="checkbox" checked={cap !== null} onChange={e => update(value, e.target.checked ? 3 : null)} className="shrink-0 rounded" />
              Alle zusammen höchstens ×
            </label>
            {cap !== null && <div className="w-20"><FactorInput label="Obergrenze für alle Multiplikatoren" min={0.1} value={cap} onChange={n => update(value, n)} /></div>}
          </div>
          <p className="text-xs text-subtle">Mehrere Regeln werden miteinander multipliziert: ×1,5 und ×1,2 ergeben ×1,8.</p>
        </div>
      )}
    </div>
  );
}
