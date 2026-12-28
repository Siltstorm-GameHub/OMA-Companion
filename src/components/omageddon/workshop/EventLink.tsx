"use client";
// OMAgeddon-Workshop — Event auswählen und seine Fakten beim Schreiben daneben haben

import { useEffect, useState } from "react";
import { ChevronDown } from "@/components/icons";
import { Select } from "@/components/ui/Select";
import type { StoryFacts } from "@/lib/omageddon/story-events";
import { formatBerlinDate } from "@/lib/time";

export interface EventOption { id: string; title: string; date: string }

export function EventSelect({ value, events, onChange }: { value: string | undefined; events: EventOption[]; onChange: (id: string | undefined) => void }) {
  const missing = value && !events.some((e) => e.id === value);
  return (
    <div>
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-fg">Echtes Event (freiwillig)
        <Select size="md" className="h-11 w-full font-normal" value={value ?? ""} onChange={(e) => onChange(e.target.value || undefined)}>
          <option value="">Kein Event</option>
          {missing && <option value={value}>Event ist nicht mehr zu sehen</option>}
          {events.map((e) => <option key={e.id} value={e.id}>{e.title}, {e.date}</option>)}
        </Select>
      </label>
      <p className="mt-1.5 text-xs text-subtle">Nach dem Veröffentlichen steht auf der Event-Seite „Diese Geschichte spielen“, und die Geschichte verlinkt zum Event. Zur Auswahl stehen gespielte Events.</p>
    </div>
  );
}

/** Lädt die Fakten zum gewählten Event. undefined: lädt noch, null: nicht verfügbar */
export function useStoryFacts(id: string | undefined): StoryFacts | null | undefined {
  const [got, setGot] = useState<{ id: string; facts: StoryFacts | null } | null>(null);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    fetch(`/api/admin/omageddon/campaigns/event?id=${encodeURIComponent(id)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((facts) => { if (alive) setGot({ id, facts }); });
    return () => { alive = false; };
  }, [id]);
  return got?.id === id ? got?.facts : undefined;
}

export function FactsPanel({ facts }: { facts: StoryFacts | null | undefined }) {
  if (facts === undefined) return <p className="rounded-card border border-line bg-surface p-4 text-sm text-muted">Fakten zum Event werden geladen …</p>;
  if (!facts) return <p className="rounded-card border border-line bg-surface p-4 text-sm text-muted">Zu diesem Event gibt es gerade keine Fakten. Vielleicht ist es ausgeblendet oder gelöscht.</p>;
  const rows: [string, string][] = [
    ["Wann", `${formatBerlinDate(facts.startAt, { day: "numeric", month: "long", year: "numeric" })}${facts.game ? `, ${facts.game}` : ""}`],
    ["Ergebnis", facts.ranking.map((r) => `${r.place}. ${r.name}`).join(", ")],
    ["MVP", facts.mvp ?? ""],
    ["Mit dabei", facts.participants.length ? `${facts.participants.join(", ")}${facts.participantsCount > facts.participants.length ? ` und ${facts.participantsCount - facts.participants.length} weitere` : ""}` : ""],
    ["Zusammenfassung", facts.summary?.trim() ?? ""],
  ];
  return (
    <details open className="group rounded-card border border-line bg-surface-2 text-sm">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 font-semibold text-fg [&::-webkit-details-marker]:hidden"><span className="min-w-0 [overflow-wrap:anywhere]">Fakten: {facts.title}</span><ChevronDown className="ml-auto size-4 shrink-0 text-subtle transition-transform group-open:rotate-180" /></summary>
      <div className="space-y-3 px-4 pb-4">
        <dl className="grid gap-x-4 gap-y-1.5 sm:grid-cols-[8rem_1fr]">
          {rows.filter(([, v]) => v).map(([k, v]) => <div key={k} className="contents"><dt className="font-semibold text-muted">{k}</dt><dd className="mb-1 whitespace-pre-line text-fg [overflow-wrap:anywhere] sm:mb-0">{v}</dd></div>)}
        </dl>
        {facts.quotes.length > 0 && <div className="space-y-1"><h3 className="font-semibold text-muted">Beliebte Kommentare</h3>{facts.quotes.map((q, i) => <p key={i} className="text-fg [overflow-wrap:anywhere]">„{q.text}“ <span className="text-muted">({q.name})</span></p>)}</div>}
        <p className="text-xs text-muted">Nur als Hilfe beim Schreiben. Frag nach, bevor du echte Mitglieder beim Namen nennst. <a href={facts.url} target="_blank" className="font-semibold text-primary-fg hover:underline">Event öffnen</a></p>
      </div>
    </details>
  );
}
