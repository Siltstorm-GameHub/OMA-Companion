"use client";

// Übersicht /funktionen: Suche, "So funktioniert OMA", Jetzt in Arbeit, Was sich getan hat, alle Funktionen nach Bereich.

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Lightbulb, Search, X } from "@/components/icons";
import { Card } from "@/components/ui";
import MarkdownLite from "@/components/community-jobs/MarkdownLite";
import { FEATURE_AREAS, FEATURES, isFeatureNew, featureBySlug, NEW_FEATURE_SLUG } from "@/lib/funktionen/catalog";
import { CHANGELOG, CHANGELOG_GENERAL, changelogKey, type ChangelogKind } from "@/lib/funktionen/changelog";
import { markRoadmapVisit, readRoadmapVisit } from "@/components/community/RoadmapNewDot";
import { ChangeKindChip, FeatureIcon, formatDay, formatMonth, NewBadge } from "@/components/funktionen/ui";
import WorkInProgress, { type WorkItem } from "@/components/funktionen/WorkInProgress";

const CHANGES_FIRST = 6;
const CHANGES_PAGE = 30;

type Counts = Record<string, { problems: number; wishes: number }>;

export default function FunktionenClient({ counts, work, isTeam }: { counts: Counts; work: WorkItem[]; isTeam: boolean }) {
  const [now] = useState(() => Date.now());
  const [q, setQ] = useState("");
  const [lastVisit, setLastVisit] = useState<number | null>(null);
  const [kind, setKind] = useState<ChangelogKind | "all">("all");
  const [limit, setLimit] = useState(CHANGES_FIRST);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage gibt es erst im Browser
    setLastVisit(readRoadmapVisit());
    markRoadmapVisit();
  }, []);

  const query = q.trim().toLowerCase();
  const matches = useMemo(() => {
    if (!query) return null;
    return FEATURES.filter((f) => `${f.title} ${f.summary} ${f.body}`.toLowerCase().includes(query));
  }, [query]);

  const isNewChange = (date: string) => lastVisit !== null && lastVisit > 0 && Date.parse(`${date}T23:59:59Z`) > lastVisit;
  const newSinceVisit = lastVisit ? CHANGELOG.filter((e) => isNewChange(e.date)).length : 0;
  const changes = CHANGELOG.map((e, i) => ({ e, key: changelogKey(e, i) })).filter(({ e }) => kind === "all" || e.kind === kind);
  const shown = changes.slice(0, limit);

  const guides = FEATURES.filter((f) => f.kind === "guide");

  return (
    <div className="space-y-8">
      {/* Suche */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
        <input
          value={q} onChange={(e) => setQ(e.target.value)} placeholder="Funktion suchen — z. B. Overlay, Münzen, Turnier"
          className="w-full rounded-control border border-line bg-surface-2 py-2.5 pl-9 pr-9 text-sm text-fg placeholder:text-subtle focus:border-primary focus:outline-none"
        />
        {q && (
          <button onClick={() => setQ("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-subtle hover:text-fg" aria-label="Suche leeren">
            <X className="size-4" />
          </button>
        )}
      </div>

      {matches ? (
        <section className="space-y-3">
          <p className="text-sm text-muted">{matches.length === 0 ? "Nichts gefunden." : `${matches.length} Treffer`}</p>
          <FeatureGrid features={matches} counts={counts} now={now} />
          <WishCta text="Nicht dabei, was du suchst?" />
        </section>
      ) : (
        <>
          {/* So funktioniert OMA */}
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-fg">So funktioniert OMA</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {guides.map((g) => (
                <Link key={g.slug} href={`/funktionen/${g.slug}`} className="group">
                  <Card interactive className="h-full">
                    <div className="flex items-center gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-coin-soft text-coin"><FeatureIcon name={g.icon} className="size-5" /></span>
                      <span className="font-bold text-fg">{g.title}</span>
                    </div>
                    <p className="mt-2 text-sm text-muted">{g.summary}</p>
                    <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary-fg group-hover:underline">Erklärung lesen <ArrowRight className="size-3" /></span>
                  </Card>
                </Link>
              ))}
            </div>
          </section>

          <WorkInProgress items={work} isTeam={isTeam} />

          {/* Was sich getan hat */}
          <section id="verlauf" className="scroll-mt-20 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-fg">Was sich getan hat</h2>
              {newSinceVisit > 0 && <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary-fg">{newSinceVisit} neu seit deinem letzten Besuch</span>}
              <div className="ml-auto flex w-fit gap-1 rounded-control bg-surface-2 p-1 text-xs">
                {([["all", "Alles"], ["neu", "Neu"], ["update", "Updates"], ["fix", "Bugfixes"]] as const).map(([k, label]) => (
                  <button key={k} onClick={() => { setKind(k); setLimit(k === "all" ? CHANGES_FIRST : CHANGES_PAGE); }}
                    className={`rounded px-2.5 py-1 font-semibold ${kind === k ? "bg-surface text-fg shadow-card" : "text-muted hover:text-fg"}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <Card padded={false}>
              {shown.length === 0 && <p className="p-4 text-sm text-muted">Noch nichts eingetragen.</p>}
              <ul className="divide-y divide-line">
                {shown.map(({ e, key }, i) => {
                  const f = e.feature === CHANGELOG_GENERAL ? null : featureBySlug(e.feature);
                  const monthBreak = i === 0 || formatMonth(shown[i - 1].e.date) !== formatMonth(e.date);
                  return (
                    <li key={key}>
                      {monthBreak && limit > CHANGES_FIRST && <p className="bg-surface-2 px-4 py-1.5 text-xs font-bold uppercase tracking-wide text-subtle">{formatMonth(e.date)}</p>}
                      <ChangeRow date={e.date} kind={e.kind} text={e.text} details={e.details} isNew={isNewChange(e.date)}
                        feature={f ? { slug: f.slug, title: f.title } : null} />
                    </li>
                  );
                })}
              </ul>
              {changes.length > shown.length && (
                <button onClick={() => setLimit((l) => Math.max(l, CHANGES_FIRST) + CHANGES_PAGE)}
                  className="w-full border-t border-line px-4 py-2.5 text-sm font-semibold text-primary-fg hover:bg-surface-2">
                  {limit === CHANGES_FIRST ? "Alle Änderungen anzeigen" : "Ältere anzeigen"}
                </button>
              )}
            </Card>
          </section>

          {/* Alle Funktionen */}
          {FEATURE_AREAS.filter((a) => a.key !== "grundlagen").map((a) => {
            const list = FEATURES.filter((f) => f.area === a.key && f.kind === "feature");
            if (list.length === 0) return null;
            return (
              <section key={a.key} className="space-y-3">
                <h2 className="text-lg font-bold text-fg">{a.label}</h2>
                <FeatureGrid features={list} counts={counts} now={now} />
              </section>
            );
          })}

          <WishCta text="Dir fehlt etwas in der App?" />
        </>
      )}
    </div>
  );
}

function FeatureGrid({ features, counts, now }: { features: typeof FEATURES; counts: Counts; now: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {features.map((f) => {
        const c = counts[f.slug];
        return (
          <Link key={f.slug} href={`/funktionen/${f.slug}`}>
            <Card interactive className="flex h-full gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-fg"><FeatureIcon name={f.icon} className="size-5" /></span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-fg">{f.title}</span>
                  {isFeatureNew(f, now) && <NewBadge />}
                </div>
                <p className="mt-0.5 text-sm text-muted">{f.summary}</p>
                {c && (c.problems > 0 || c.wishes > 0) && (
                  <p className="mt-1.5 text-xs text-subtle">
                    {[c.problems > 0 && `${c.problems} offene${c.problems === 1 ? "s Problem" : " Probleme"}`, c.wishes > 0 && `${c.wishes} ${c.wishes === 1 ? "Wunsch" : "Wünsche"}`].filter(Boolean).join(" · ")}
                  </p>
                )}
              </div>
            </Card>
          </Link>
        );
      })}
    </div>
  );
}

export function ChangeRow({ date, kind, text, details, isNew, feature }: {
  date: string; kind: ChangelogKind; text: string; details?: string; isNew?: boolean; feature: { slug: string; title: string } | null;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="px-4 py-3">
      <div className="flex flex-wrap items-center gap-2 text-xs text-subtle">
        <ChangeKindChip kind={kind} />
        {feature && <Link href={`/funktionen/${feature.slug}`} className="font-semibold text-muted hover:text-fg hover:underline">{feature.title}</Link>}
        <span>{formatDay(date)}</span>
        {isNew && <span className="size-2 rounded-full bg-primary" aria-label="Neu seit deinem letzten Besuch" />}
      </div>
      <p className="mt-1 text-sm text-fg">{text}</p>
      {details && (
        open
          ? <MarkdownLite text={details} className="mt-1 text-sm text-muted" />
          : <button onClick={() => setOpen(true)} className="mt-1 text-xs font-semibold text-primary-fg hover:underline">Mehr dazu</button>
      )}
    </div>
  );
}

function WishCta({ text }: { text: string }) {
  return (
    <Link href={`/funktionen/${NEW_FEATURE_SLUG}`} className="block">
      <Card interactive className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-coin-soft text-coin"><Lightbulb className="size-5" /></span>
        <div className="min-w-0">
          <p className="font-bold text-fg">{text}</p>
          <p className="text-sm text-muted">Wünsch dir eine neue Funktion — andere können „Will ich auch“ sagen.</p>
        </div>
        <ArrowRight className="ml-auto size-4 shrink-0 text-subtle" />
      </Card>
    </Link>
  );
}
