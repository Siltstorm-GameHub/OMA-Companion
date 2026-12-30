"use client";

import { useState, type DragEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus } from "@/components/icons";
import type { SeriesId } from "@/lib/content/series";
import type { ContentSettings, ContentSlide } from "@/lib/content/types";
import { formatBerlinDate, toDatetimeLocalBerlin } from "@/lib/time";
import { contentApi, messageOf } from "./api";
import ScaledSeries from "./ScaledSeries";

export interface PlanEntry {
  id: string; series: SeriesId; title: string; first: ContentSlide | null; count: number;
  /** YYYY-MM-DD und HH:MM in Berliner Zeit, null = ohne Termin */
  day: string | null; time: string | null;
  /** Farbklasse des Punkts und Stand in Worten */
  dot: string; status: string;
  movable: boolean; auto: boolean;
}

const dayName = (day: string) => formatBerlinDate(new Date(`${day}T12:00:00Z`), { weekday: "long", day: "numeric", month: "long" });

/**
 * Beiträge ohne Termin und der Monat. Am Computer lassen sich Beiträge auf einen anderen Tag ziehen, die Uhrzeit bleibt.
 * Auf dem Handy und per Tastatur geht dasselbe über das Feld „Termin“ im Beitrag.
 */
export default function PlanCalendar({ entries, cells, lead, today, time, settings, nav }: {
  entries: PlanEntry[]; cells: string[]; lead: number; today: string;
  /** Uhrzeit für Beiträge, die noch keinen Termin haben */
  time: string;
  settings: ContentSettings; nav: React.ReactNode;
}) {
  const router = useRouter();
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const byDay = (day: string) => entries.filter(e => e.day === day).sort((a, b) => a.time!.localeCompare(b.time!));
  const loose = entries.filter(e => !e.day);
  const allowed = (day: string) => day >= today;

  async function save(e: PlanEntry, scheduledAt: string | null, message: string, undo: boolean) {
    setBusy(e.id);
    try {
      await contentApi(`/${e.id}`, "PATCH", { scheduledAt });
      toast.success(message, undo ? { action: { label: "Rückgängig", onClick: () => { void save(e, e.day ? `${e.day}T${e.time}` : null, `„${e.title}“ ist wieder am alten Platz`, false); } } } : undefined);
      router.refresh();
    } catch (err) { toast.error(messageOf(err)); }
    finally { setBusy(null); }
  }
  function drop(day: string) {
    const e = entries.find(x => x.id === drag);
    setDrag(null); setOver(null);
    if (!e || e.day === day || !allowed(day)) return;
    const at = `${day}T${e.time ?? time}`;
    if (at <= toDatetimeLocalBerlin(new Date())) { toast.error(`${e.time ?? time} Uhr ist heute schon vorbei. Wähle im Beitrag eine spätere Uhrzeit.`); return; }
    void save(e, at, `„${e.title}“ steht jetzt am ${dayName(day)}${e.auto ? ". Er gilt damit als eigener Beitrag, den alten Tag füllt der Autopilot neu." : ""}`, true);
  }

  const entry = (e: PlanEntry, wide: boolean) => (
    <Link key={e.id} href={`/admin/redaktion/${e.id}`} draggable={e.movable && !busy} aria-busy={busy === e.id}
      onDragStart={(ev: DragEvent) => { ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", e.title); setDrag(e.id); }} onDragEnd={() => { setDrag(null); setOver(null); }}
      className={`flex min-h-11 items-start gap-2 rounded-control bg-surface-2 p-1.5 hover:bg-surface-3 ${e.movable ? "lg:cursor-grab" : ""} ${drag === e.id || busy === e.id ? "opacity-50" : ""}`}>
      {e.first && <span aria-hidden className={`pointer-events-none block shrink-0 ${wide ? "w-14" : "w-9"}`}><ScaledSeries series={e.series} slide={e.first} format="post" position={{ index: 0, total: e.count }} settings={settings} className="rounded" /></span>}
      <span className="min-w-0 flex-1">
        <span className={`block break-words font-semibold text-fg ${wide ? "text-sm" : "line-clamp-3 text-xs"}`}>{e.title}</span>
        <span className="block text-xs text-muted"><span className={`mr-1 inline-block size-2 rounded-full ${e.dot}`} aria-hidden />{e.time ? `${e.time} · ` : ""}{e.status}</span>
      </span>
    </Link>
  );

  return (
    <>
      {loose.length > 0 && (
        <section aria-labelledby="ohne-termin" className="space-y-2">
          <h2 id="ohne-termin" className="text-lg font-bold text-fg">Ohne Termin</h2>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">{loose.map(e => entry(e, true))}</div>
        </section>
      )}
      <section aria-labelledby="monat" className="space-y-3">
        {nav}
        <p className="hidden text-sm text-muted lg:block">Zieh einen Beitrag auf einen anderen Tag, um ihn zu verschieben.</p>
        <div className="hidden overflow-hidden rounded-card border border-line bg-line lg:block">
          <div className="grid grid-cols-7 gap-px">
            {["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map(d => <div key={d} className="bg-surface px-2 py-1.5 text-xs font-semibold text-muted">{d}</div>)}
            {Array.from({ length: lead }, (_, i) => <div key={`l${i}`} className="bg-surface-2" />)}
            {cells.map((day, i) => (
              <div key={day} data-day={day} onDragOver={ev => { if (!drag || !allowed(day)) return; ev.preventDefault(); ev.dataTransfer.dropEffect = "move"; if (over !== day) setOver(day); }}
                onDragLeave={ev => { if (!ev.currentTarget.contains(ev.relatedTarget as Node | null)) setOver(o => (o === day ? null : o)); }} onDrop={ev => { ev.preventDefault(); drop(day); }}
                className={`min-h-28 min-w-0 space-y-1 p-1.5 ${over === day ? "bg-primary/15 outline-2 -outline-offset-2 outline-primary" : drag && !allowed(day) ? "bg-surface-2" : "bg-surface"}`}>
                <div className="flex items-center justify-between">
                  <span className={`grid size-6 place-items-center rounded-full text-xs font-semibold ${day === today ? "bg-primary text-primary-ink" : "text-muted"}`}>{i + 1}</span>
                  {allowed(day) && <Link href={`/admin/redaktion/ideen?tag=${day}`} aria-label={`Beitrag für ${dayName(day)} anlegen`} className="grid size-7 place-items-center rounded-control text-subtle hover:bg-surface-2 hover:text-fg"><Plus className="size-4" /></Link>}
                </div>
                {byDay(day).map(e => entry(e, false))}
              </div>
            ))}
            {Array.from({ length: (7 - ((lead + cells.length) % 7)) % 7 }, (_, i) => <div key={`r${i}`} className="bg-surface-2" />)}
          </div>
        </div>
        <ul className="space-y-3 lg:hidden">
          {cells.filter(d => byDay(d).length).map(d => (
            <li key={d} className="space-y-1">
              <h3 className="text-sm font-semibold text-muted">{dayName(d)}</h3>
              {byDay(d).map(e => entry(e, true))}
            </li>
          ))}
          {!cells.some(d => byDay(d).length) && <li className="text-sm text-muted">In diesem Monat ist noch nichts geplant.</li>}
        </ul>
      </section>
    </>
  );
}
