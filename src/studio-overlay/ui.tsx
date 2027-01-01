import { useEffect, useRef, type ReactNode } from "react";
import { ChevronDown, RotateCcw } from "@/components/icons";
import { PAUSE_TEXT_MAX } from "@/components/overlay/layout";
import { SCALE_STEPS, snapScale } from "@/components/overlay/types";

/** Kleine Bausteine des Overlay-Editors. */

export function Pills<K extends string>({ options, value, onChange, label }: { options: readonly { key: K; label: string }[]; value: K; onChange: (v: K) => void; label: string }) {
  return (
    <div className="ed-pills" role="radiogroup" aria-label={label}>
      {options.map(o => <button key={o.key} type="button" role="radio" aria-checked={value === o.key} onClick={() => onChange(o.key)}>{o.label}</button>)}
    </div>
  );
}

export function Card({ title, hint, action, children }: { title?: string; hint?: ReactNode; action?: ReactNode; children?: ReactNode }) {
  return (
    <section className="glass ed-card">
      {(title || action) && <div className="ed-card-head">{title && <h2>{title}</h2>}{action}</div>}
      {hint && <p className="ed-hint">{hint}</p>}
      {children}
    </section>
  );
}

/** Eingeklappter Abschnitt. In der Kopfzeile steht, was gerade gilt; ein Punkt zeigt, dass es eigens eingestellt ist. */
export function Fold({ id, title, value, changed = false, open, onOpen, action, children }: {
  id: string; title: string; value?: ReactNode; changed?: boolean; open: string | null; onOpen: (id: string | null) => void; action?: ReactNode; children: ReactNode;
}) {
  const isOpen = open === id;
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { if (isOpen) ref.current?.scrollIntoView({ block: "nearest" }); }, [isOpen]);
  return (
    <section ref={ref} className="glass ed-fold" data-open={isOpen || undefined}>
      <button type="button" className="ed-fold-head" aria-expanded={isOpen} onClick={() => onOpen(isOpen ? null : id)}>
        <strong>{title}</strong>
        {changed && <i className="ed-dot" title="Eigens eingestellt" />}
        <span className="ed-fold-value">{value}</span>
        <ChevronDown className="ed-ico w-4 h-4" />
      </button>
      {isOpen && <div className="ed-fold-in">{children}{action}</div>}
    </section>
  );
}

export const ResetButton = ({ onClick, label = "Zurücksetzen" }: { onClick: () => void; label?: string }) => (
  <button type="button" className="ed-link" onClick={onClick}><RotateCcw className="w-3.5 h-3.5" /> {label}</button>
);

export function Toggle({ checked, onChange, label, hint, disabled = false }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: ReactNode; disabled?: boolean }) {
  return (
    <label className="ed-check">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} />
      <span><strong>{label}</strong>{hint && <small>{hint}</small>}</span>
    </label>
  );
}

export function Switch({ checked, onChange, label, disabled = false }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return <button type="button" role="switch" className="ed-switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)} />;
}

export function TextRow({ label, value, placeholder, onChange }: { label: string; value: string; placeholder: string; onChange: (v: string) => void }) {
  return (
    <label className="ed-field"><span>{label}</span>
      <input className="input-glass" value={value} maxLength={PAUSE_TEXT_MAX} placeholder={placeholder} onChange={e => onChange(e.target.value)} />
    </label>
  );
}

export function Range({ label, value, unit, min, max, step = 1, onChange, disabled = false }: { label: string; value: number; unit: string; min: number; max: number; step?: number; onChange: (v: number) => void; disabled?: boolean }) {
  return (
    <label className="ed-field"><span className="ed-range-label">{label} <em>{value} {unit}</em></span>
      <input type="range" min={min} max={max} step={step} value={value} disabled={disabled} onChange={e => onChange(Number(e.target.value))} className="w-full" />
    </label>
  );
}

export function SizeRow({ value, onChange }: { value: number | undefined; onChange: (scale: number) => void }) {
  return (
    <div className="ed-field"><span>Größe</span>
      <div className="ed-seg" role="radiogroup" aria-label="Größe">
        {SCALE_STEPS.map(s => <button key={s.value} type="button" role="radio" aria-checked={snapScale(value) === s.value} title={s.title} onClick={() => onChange(s.value)}>{s.label}</button>)}
      </div>
    </div>
  );
}
