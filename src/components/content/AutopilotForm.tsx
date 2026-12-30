"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { FIELD_CLASSES } from "@/components/ui/field-styles";
import { WEEKDAYS } from "@/lib/content/autopilot";
import { contentApi, messageOf } from "./api";

interface Values { on: boolean; days: number[]; time: string; games: boolean }

/** Autopilot ein- und ausschalten, Tage und Uhrzeit wählen */
export default function AutopilotForm({ initial, approved }: { initial: Values; approved: number }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [busy, setBusy] = useState<"toggle" | "save" | null>(null);
  const dirty = JSON.stringify(v) !== JSON.stringify(saved);

  async function save(next: Values, what: "toggle" | "save") {
    setBusy(what);
    try {
      const r = await contentApi<{ created: number }>("/autopilot", "PATCH", next);
      setV(next); setSaved(next);
      toast.success(!next.on ? "Autopilot ist aus" : r.created ? `${r.created === 1 ? "Ein Beitrag" : `${r.created} Beiträge`} für die nächsten zwei Wochen geplant` : "Gespeichert");
      router.refresh();
    } catch (err) { toast.error(messageOf(err)); }
    finally { setBusy(null); }
  }

  return (
    <section aria-labelledby="autopilot" className="space-y-4 rounded-card border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 id="autopilot" className="text-lg font-bold text-fg">Autopilot ist {saved.on ? "an" : "aus"}</h2>
          <p className="text-sm text-muted">{saved.on ? "Er plant zwei Wochen im Voraus. Am Tag vor jedem Beitrag bekommst du eine Vorschau." : approved > 0 ? "Schalte ihn ein, dann plant er sofort die nächsten zwei Wochen." : "Gib zuerst im Textvorrat Themen frei. Ohne sie kann er nur Gratis-Spiele posten."}</p>
        </div>
        <Button size="lg" variant={saved.on ? "secondary" : "primary"} loading={busy === "toggle"} disabled={!!busy} onClick={() => save({ ...v, on: !saved.on }, "toggle")}>{saved.on ? "Ausschalten" : "Einschalten"}</Button>
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-fg">Tage</legend>
        <div className="flex flex-wrap gap-2">
          {WEEKDAYS.map((name, i) => {
            const day = i + 1, on = v.days.includes(day);
            return <button key={name} type="button" aria-pressed={on} onClick={() => setV({ ...v, days: on ? v.days.filter(d => d !== day) : [...v.days, day].sort() })}
              className={`size-11 rounded-control border text-sm font-semibold ${on ? "border-primary bg-primary text-primary-ink" : "border-line bg-surface-2 text-muted hover:text-fg"}`}>{name}</button>;
          })}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-end gap-4">
        <label className="block space-y-1.5"><span className="text-sm font-semibold text-fg">Uhrzeit</span>
          <input type="time" required className={`${FIELD_CLASSES} min-h-11`} value={v.time} onChange={e => setV({ ...v, time: e.target.value })} /></label>
        <label className="flex min-h-11 items-center gap-2 text-sm text-fg"><input type="checkbox" className="size-5 accent-[var(--color-primary)]" checked={v.games} onChange={e => setV({ ...v, games: e.target.checked })} /> Auch Gratis-Spiele aus den Shops posten, höchstens einmal pro Woche</label>
      </div>
      {dirty && <div className="flex flex-wrap items-center gap-3"><Button size="lg" loading={busy === "save"} disabled={!!busy || !v.days.length || !v.time} onClick={() => save(v, "save")}>Speichern</Button>
        {saved.on && <p className="text-sm text-muted">Noch nicht angekündigte Beiträge werden dann neu geplant.</p>}</div>}
    </section>
  );
}
