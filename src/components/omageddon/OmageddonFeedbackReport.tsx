"use client";
// OMAgeddon — Auswertung der Rückmeldungen im Admin-Bereich: Themen im Überblick, darunter die einzelnen Antworten

import { useState } from "react";
import { Lightbulb, ThumbsDown, ThumbsUp } from "lucide-react";
import { countTopics, topicLabel, type FeedbackDraft } from "@/lib/omageddon/feedback-shared";

export interface FeedbackEntry extends FeedbackDraft { id: string; userId: string; name: string; date: string; run: string; version: number }

const FILTERS = [
  { key: "all", label: "Alle", test: () => true },
  { key: "liked", label: "Gefallen", test: (e: FeedbackEntry) => e.likedTopics.length > 0 || !!e.liked },
  { key: "disliked", label: "Nicht gefallen", test: (e: FeedbackEntry) => e.dislikedTopics.length > 0 || !!e.disliked },
  { key: "ideas", label: "Ideen", test: (e: FeedbackEntry) => !!e.ideas },
] as const;

export default function OmageddonFeedbackReport({ entries }: { entries: FeedbackEntry[] }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");
  if (entries.length === 0) return <p className="rounded-card border border-line bg-surface p-5 text-sm text-muted">Noch keine Rückmeldungen. Sie erscheinen hier, sobald jemand nach einem Lauf etwas sendet.</p>;
  const counts = countTopics(entries);
  const max = Math.max(1, ...counts.map((c) => Math.max(c.liked, c.disliked)));
  const shown = entries.filter(FILTERS.find((f) => f.key === filter)!.test);
  const members = new Set(entries.map((e) => e.userId)).size;
  return (
    <div className="space-y-5">
      <section aria-labelledby="og-fb-topics" className="rounded-card border border-line bg-surface p-4 shadow-card sm:p-5">
        <h2 id="og-fb-topics" className="font-bold text-fg">Themen im Überblick</h2>
        <p className="mb-3 text-sm text-muted">{entries.length} {entries.length === 1 ? "Rückmeldung" : "Rückmeldungen"} von {members} {members === 1 ? "Mitglied" : "Mitgliedern"}</p>
        {counts.length === 0 ? <p className="text-sm text-muted">Bisher hat niemand Themen angetippt.</p> : (
          <table className="w-full text-sm">
            <thead><tr className="text-left text-muted"><th className="pb-1 font-semibold">Thema</th><th className="w-2/5 pb-1 font-semibold">Gefallen</th><th className="w-2/5 pb-1 font-semibold">Nicht gefallen</th></tr></thead>
            <tbody>
              {counts.map((c) => (
                <tr key={c.id}>
                  <th scope="row" className="py-1 pr-3 text-left font-medium text-fg">{topicLabel(c.id)}</th>
                  <Bar n={c.liked} max={max} color="bg-success" />
                  <Bar n={c.disliked} max={max} color="bg-danger" />
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <section aria-label="Einzelne Rückmeldungen" className="space-y-3">
        <div className="flex w-fit flex-wrap gap-1 rounded-control bg-surface-2 p-1 text-sm">
          {FILTERS.map((f) => (
            <button key={f.key} type="button" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}
              className={`rounded px-3 py-1.5 font-semibold ${filter === f.key ? "bg-surface text-fg shadow-card" : "text-muted hover:text-fg"}`}>
              {f.label} ({entries.filter(f.test).length})
            </button>
          ))}
        </div>
        {shown.length === 0 && <p className="text-sm text-muted">Dazu gibt es noch nichts.</p>}
        <ul className="space-y-3">
          {shown.map((e) => (
            <li key={e.id} className="space-y-2 rounded-card border border-line bg-surface p-4 text-sm">
              <p className="text-muted"><b className="text-fg">{e.name}</b>, {e.date}. {e.run} (Spielversion {e.version})</p>
              <Answer icon={<ThumbsUp size={15} className="text-success" aria-label="Gefallen" />} topics={e.likedTopics} text={e.liked} />
              <Answer icon={<ThumbsDown size={15} className="text-danger" aria-label="Nicht gefallen" />} topics={e.dislikedTopics} text={e.disliked} />
              <Answer icon={<Lightbulb size={15} className="text-coin" aria-label="Idee" />} topics={[]} text={e.ideas} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Bar({ n, max, color }: { n: number; max: number; color: string }) {
  return (
    <td className="py-1 pr-3">
      <div className="flex items-center gap-2">
        <span className="w-6 text-right font-semibold tabular-nums text-fg">{n}</span>
        <div className="h-2.5 grow"><div className={`h-full rounded-full ${color}`} style={{ width: `${(n / max) * 100}%` }} /></div>
      </div>
    </td>
  );
}

function Answer({ icon, topics, text }: { icon: React.ReactNode; topics: string[]; text: string }) {
  if (!topics.length && !text) return null;
  return (
    <div className="flex gap-2">
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div className="min-w-0">
        {topics.length > 0 && <p className="font-semibold text-fg">{topics.map(topicLabel).join(", ")}</p>}
        {text && <p className="whitespace-pre-wrap break-words text-fg">{text}</p>}
      </div>
    </div>
  );
}
