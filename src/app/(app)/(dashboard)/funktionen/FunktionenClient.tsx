"use client";

// Übersicht /funktionen: Suche über allem, darunter die Reiter Neu (Wochen), Entdecken (Fragen und Bereiche), In Arbeit.

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, ChevronRight, Lightbulb, Search, X } from "@/components/icons";
import { Card } from "@/components/ui";
import { FEATURE_AREAS, FEATURES, isFeatureNew, NEW_FEATURE_SLUG, type FeatureDef } from "@/lib/funktionen/catalog";
import { CHANGELOG } from "@/lib/funktionen/changelog";
import { groupByWeek } from "@/lib/funktionen/weeks";
import { markRoadmapVisit, readRoadmapVisit } from "@/components/community/RoadmapNewDot";
import { AreaIcon, EntryList, WeekBlock } from "@/components/funktionen/Changes";
import { NewBadge } from "@/components/funktionen/ui";
import WorkInProgress, { type WorkItem } from "@/components/funktionen/WorkInProgress";
import type { FunktionenTab } from "./tabs";

const WEEKS_FIRST = 2;
const SEARCH_CHANGES = 15;
const WEEKS = groupByWeek(CHANGELOG);
const QUESTIONS = FEATURES.filter((f) => f.question);

type Counts = Record<string, { problems: number; wishes: number }>;

export default function FunktionenClient({ counts, work, isTeam, initialTab }: { counts: Counts; work: WorkItem[]; isTeam: boolean; initialTab: FunktionenTab }) {
  const [now] = useState(() => Date.now());
  const [tab, setTab] = useState(initialTab);
  const [q, setQ] = useState("");
  const [lastVisit, setLastVisit] = useState<number | null>(null);
  const [weeks, setWeeks] = useState(WEEKS_FIRST);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage gibt es erst im Browser
    setLastVisit(readRoadmapVisit());
    markRoadmapVisit();
  }, []);

  function choose(t: FunktionenTab) {
    setTab(t);
    setQ("");
    // Adresse mitziehen, damit Zurück und geteilte Links im selben Reiter landen
    window.history.replaceState(null, "", t === "neu" ? "/funktionen" : `/funktionen?tab=${t}`);
  }

  const query = q.trim().toLowerCase();
  const matches = useMemo(() => {
    if (!query) return null;
    return {
      features: FEATURES.filter((f) => `${f.title} ${f.summary} ${f.question ?? ""} ${f.body}`.toLowerCase().includes(query)),
      changes: CHANGELOG.filter((e) => `${e.title} ${e.text}`.toLowerCase().includes(query)),
    };
  }, [query]);

  const today = new Date(now).toISOString().slice(0, 10);
  const isNew = (date: string) => lastVisit !== null && lastVisit > 0 && Date.parse(`${date}T23:59:59Z`) > lastVisit;
  const newCount = lastVisit ? CHANGELOG.filter((e) => isNew(e.date)).length : 0;

  const tabs: { key: FunktionenTab; label: string; count?: number }[] = [
    { key: "neu", label: "Neu", count: newCount },
    { key: "entdecken", label: "Entdecken" },
    { key: "arbeit", label: "In Arbeit", count: work.length },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div role="tablist" aria-label="Funktionen" className="flex gap-1 rounded-control bg-surface-2 p-1">
          {tabs.map((t) => {
            const on = !matches && tab === t.key;
            return (
              <button key={t.key} role="tab" aria-selected={on} onClick={() => choose(t.key)}
                className={`flex min-h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-4 text-sm font-semibold ${on ? "bg-surface text-fg shadow-card" : "text-muted hover:text-fg"}`}>
                {t.label}
                {!!t.count && <span className="rounded-full bg-primary-soft px-1.5 text-xs text-primary-fg">{t.count}</span>}
              </button>
            );
          })}
        </div>
        <div className="relative sm:ml-auto sm:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
          <input
            value={q} onChange={(e) => setQ(e.target.value)} placeholder="Suchen, z. B. Overlay oder Münzen" aria-label="Funktionen und Neuerungen durchsuchen"
            className="w-full rounded-control border border-line bg-surface-2 py-2.5 pl-9 pr-10 text-sm text-fg placeholder:text-subtle focus:border-primary focus:outline-none"
          />
          {q && (
            <button onClick={() => setQ("")} className="absolute right-1 top-1/2 -translate-y-1/2 rounded p-2 text-subtle hover:text-fg" aria-label="Suche leeren">
              <X className="size-4" />
            </button>
          )}
        </div>
      </div>

      {matches ? (
        <div className="space-y-6">
          {matches.features.length === 0 && matches.changes.length === 0 && <p className="text-sm text-muted">Nichts gefunden.</p>}
          {matches.features.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-bold text-fg">Funktionen</h2>
              <Card padded={false} className="overflow-hidden"><FeatureRows features={matches.features} counts={counts} now={now} /></Card>
            </section>
          )}
          {matches.changes.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-bold text-fg">Neuerungen</h2>
              <Card padded={false} className="overflow-hidden"><EntryList key={query} entries={matches.changes.slice(0, SEARCH_CHANGES)} withFeature withDate /></Card>
              {matches.changes.length > SEARCH_CHANGES && (
                <p className="text-xs text-subtle">Die neuesten {SEARCH_CHANGES} von {matches.changes.length} Treffern. Mit einem genaueren Begriff findest du ältere.</p>
              )}
            </section>
          )}
          <WishCta text="Nicht dabei, was du suchst?" />
        </div>
      ) : tab === "neu" ? (
        <div className="space-y-8">
          {WEEKS.slice(0, weeks).map((w) => <WeekBlock key={w.start} week={w} today={today} isNew={isNew} />)}
          {weeks < WEEKS.length && (
            <button onClick={() => setWeeks((n) => n + WEEKS_FIRST)}
              className="min-h-11 w-full rounded-control border border-line bg-surface text-sm font-semibold text-primary-fg hover:bg-surface-2">
              Ältere Wochen anzeigen
            </button>
          )}
        </div>
      ) : tab === "entdecken" ? (
        <div className="space-y-6">
          <nav aria-label="Häufige Fragen" className="-mx-4 flex gap-2 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:flex-wrap sm:px-0">
            {QUESTIONS.map((f) => (
              <Link key={f.slug} href={`/funktionen/${f.slug}`}
                className="inline-flex min-h-10 shrink-0 items-center whitespace-nowrap rounded-full border border-line bg-surface px-4 text-sm font-semibold text-fg hover:border-line-strong hover:bg-surface-2">
                {f.question}
              </Link>
            ))}
          </nav>
          <div className="grid items-start gap-5 lg:grid-cols-2">
            {FEATURE_AREAS.filter((a) => a.key !== "grundlagen").map((a) => {
              const list = FEATURES.filter((f) => f.area === a.key && f.kind === "feature");
              return (
                <section key={a.key} className="overflow-hidden rounded-card border border-line bg-surface shadow-card">
                  <div className="relative flex h-32 items-end sm:h-40" style={{ borderBottom: `3px solid ${a.color}` }}>
                    <Image src={a.image} alt="" fill sizes="(min-width: 1024px) 560px, 100vw" className="object-cover object-[50%_15%]" />
                    <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
                    <div className="relative p-4">
                      <h2 className="text-xl font-extrabold leading-tight text-white">{a.label}</h2>
                      <p className="text-sm text-white/80">{a.tagline}</p>
                    </div>
                  </div>
                  <FeatureRows features={list} counts={counts} now={now} />
                </section>
              );
            })}
          </div>
          <WishCta text="Dir fehlt etwas in der App?" />
        </div>
      ) : (
        <div className="space-y-6">
          {work.length === 0 && !isTeam && <p className="text-sm text-muted">Gerade ist nichts eingetragen.</p>}
          <WorkInProgress items={work} isTeam={isTeam} />
          <WishCta text="Was sollen wir als Nächstes bauen?" />
        </div>
      )}
    </div>
  );
}

function FeatureRows({ features, counts, now }: { features: FeatureDef[]; counts: Counts; now: number }) {
  return (
    <ul className="divide-y divide-line">
      {features.map((f) => {
        const problems = counts[f.slug]?.problems ?? 0;
        return (
          <li key={f.slug}>
            <Link href={`/funktionen/${f.slug}`} className="flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-surface-2">
              <AreaIcon slug={f.slug} />
              <span className="min-w-0 font-bold text-fg">{f.title}</span>
              {isFeatureNew(f, now) && <NewBadge />}
              {problems > 0 && <span className="ml-auto shrink-0 text-xs text-subtle">{problems} {problems === 1 ? "Problem" : "Probleme"} offen</span>}
              <ChevronRight className={`size-4 shrink-0 text-subtle ${problems > 0 ? "" : "ml-auto"}`} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function WishCta({ text }: { text: string }) {
  return (
    <Link href={`/funktionen/${NEW_FEATURE_SLUG}`} className="block">
      <Card interactive className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-coin-soft text-coin"><Lightbulb className="size-5" /></span>
        <div className="min-w-0">
          <p className="font-bold text-fg">{text}</p>
          <p className="text-sm text-muted">Wünsch dir eine neue Funktion.</p>
        </div>
        <ArrowRight className="ml-auto size-4 shrink-0 text-subtle" />
      </Card>
    </Link>
  );
}
