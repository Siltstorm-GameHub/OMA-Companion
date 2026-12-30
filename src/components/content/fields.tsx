"use client";

import { FIELD_CLASSES } from "@/components/ui/field-styles";
import type { Field } from "@/lib/content/series";
import { CHANNELS, cleanChannels, type ChannelId } from "@/lib/content/types";

export const input = `${FIELD_CLASSES} min-h-11`;

/** Eingabe zu einem Feld aus der Serienbeschreibung (lib/content/series.ts) */
export function FieldInput({ field, value, onChange }: { field: Field; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-semibold text-fg">{field.label}</span>
      {field.options ? (
        <select className={input} value={value || field.options[0].value} onChange={e => onChange(e.target.value)}>{field.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
      ) : field.multiline ? (
        <textarea className={`${FIELD_CLASSES} py-2.5`} rows={3} maxLength={field.max} value={value} onChange={e => onChange(e.target.value)} />
      ) : (
        <input className={input} maxLength={field.max} value={value} onChange={e => onChange(e.target.value)} />
      )}
    </label>
  );
}

/** Kanäle zum Ankreuzen, mindestens einer bleibt an */
export function ChannelPicker({ value, onChange, disabled }: { value: ChannelId[]; onChange: (v: ChannelId[]) => void; disabled?: boolean }) {
  return (
    <fieldset disabled={disabled} className="space-y-1.5">
      <legend className="text-sm font-semibold text-fg">Kanäle</legend>
      <div className="flex flex-wrap gap-x-5">
        {CHANNELS.map(c => {
          const on = value.includes(c.id);
          return <label key={c.id} className="flex min-h-11 items-center gap-2 text-sm text-fg"><input type="checkbox" className="size-5 accent-[var(--color-primary)]" checked={on} disabled={on && value.length === 1}
            onChange={() => onChange(on ? value.filter(x => x !== c.id) : cleanChannels([...value, c.id]))} /> {c.label}</label>;
        })}
      </div>
    </fieldset>
  );
}
