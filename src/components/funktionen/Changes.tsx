"use client";

// Neuerungen auf /funktionen: Wochen mit Highlights, einer Zeile je Funktion und gesammelten Fehlern.
// Überall steht zuerst nur der Kurztitel, der Text erscheint beim Antippen.

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ChevronDown, Sparkles, Wrench } from "@/components/icons";
import { buttonClasses, Card, Modal } from "@/components/ui";
import MarkdownLite from "@/components/community-jobs/MarkdownLite";
import { featureArea, featureBySlug, featureImage } from "@/lib/funktionen/catalog";
import { CHANGELOG_GENERAL, type ChangelogEntry } from "@/lib/funktionen/changelog";
import { weekLabel, type ChangeWeek, type FeatureChanges } from "@/lib/funktionen/weeks";
import { CHANGE_KIND_STYLE, FeatureIcon, FoldRow, formatDay } from "./ui";

const GENERAL_LABEL = "Ganze App";
const GENERAL_COLOR = "#a6a6bd";
const LIST_FIRST = 5;

const label = (slug: string) => (slug === CHANGELOG_GENERAL ? GENERAL_LABEL : featureBySlug(slug)?.title ?? slug);
const color = (slug: string) => { const f = featureBySlug(slug); return f ? featureArea(f.area).color : GENERAL_COLOR; };
const image = (e: ChangelogEntry) => { const f = featureBySlug(e.feature); return e.image ?? (f ? featureImage(f) : "/funktionen/community.webp"); };

/** Icon einer Funktion in der Farbe ihres Bereichs */
export function AreaIcon({ slug, className = "size-9" }: { slug: string; className?: string }) {
  const f = featureBySlug(slug);
  const c = color(slug);
  return (
    <span className={`grid shrink-0 place-items-center rounded-xl ${className}`} style={{ color: c, backgroundColor: `${c}22` }}>
      {f ? <FeatureIcon name={f.icon} className="size-1/2" /> : <Sparkles className="size-1/2" />}
    </span>
  );
}

export function WeekBlock({ week, today, isNew }: { week: ChangeWeek; today: string; isNew: (date: string) => boolean }) {
  const [open, setOpen] = useState<ChangelogEntry | null>(null);
  const h = week.highlights;
  const tiles = h.length === 1 ? "" : h.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3 sm:grid-rows-2";
  const openFeature = open ? featureBySlug(open.feature) : undefined;
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <h2 className="text-lg font-bold text-fg">{weekLabel(week.start, today)}</h2>
        <p className="text-sm text-muted">
          {week.total} {week.total === 1 ? "Änderung" : "Änderungen"}{h.length > 0 && `, ${h.length} ${h.length === 1 ? "Highlight" : "Highlights"}`}
        </p>
      </div>

      {h.length > 0 && (
        <div className={`grid gap-3 ${tiles}`}>
          {h.map((e, i) => {
            const big = i === 0 && h.length !== 2;
            return (
              <button key={e.title} onClick={() => setOpen(e)}
                className={`group relative flex items-end overflow-hidden rounded-card border border-line text-left shadow-card hover:border-line-strong ${
                  big ? `min-h-56 ${h.length === 3 ? "sm:col-span-2 sm:row-span-2 sm:min-h-80" : "sm:min-h-72"}` : "min-h-36"}`}>
                <Image src={image(e)} alt="" fill sizes={big ? "(min-width: 640px) 760px, 100vw" : "(min-width: 640px) 380px, 100vw"}
                  className="object-cover object-[50%_15%] transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none" />
                <span className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
                <span className="relative w-full p-4">
                  <span className="flex w-fit items-center gap-1.5 rounded-full bg-black/70 px-2 py-0.5 text-xs font-semibold" style={{ color: color(e.feature) }}>
                    {label(e.feature)}
                    {isNew(e.date) && <NewDot />}
                  </span>
                  <span className={`mt-1.5 block font-extrabold leading-tight text-white ${big ? "text-xl sm:text-2xl" : "text-base"}`}>{e.title}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}

      {(week.features.length > 0 || week.fixes.length > 0) && (
        <Card padded={false} className="overflow-hidden">
          <div className="divide-y divide-line">
            {week.features.map((f) => (
              <Bundle key={f.feature} icon={<AreaIcon slug={f.feature} />} title={label(f.feature)} info={countText(f)}
                isNew={f.entries.some((e) => isNew(e.date))}>
                <EntryList entries={f.entries} isNew={isNew} />
                {f.feature !== CHANGELOG_GENERAL && (
                  <Link href={`/funktionen/${f.feature}`} className="flex min-h-11 items-center gap-1 px-4 text-sm font-semibold text-primary-fg hover:underline">
                    Zur Funktion <ArrowRight className="size-3.5" />
                  </Link>
                )}
              </Bundle>
            ))}
            {week.fixes.length > 0 && (
              <Bundle icon={<span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-3 text-muted"><Wrench className="size-1/2" /></span>}
                title={`${week.fixes.length} Fehler behoben`} isNew={week.fixes.some((e) => isNew(e.date))}>
                <EntryList entries={week.fixes} isNew={isNew} withFeature />
              </Bundle>
            )}
          </div>
        </Card>
      )}

      <Modal open={open !== null} onClose={() => setOpen(null)} title={open?.title} size="lg">
        {open && (
          <div className="space-y-4">
            <div className="relative aspect-[12/5] overflow-hidden rounded-xl">
              <Image src={image(open)} alt="" fill sizes="640px" className="object-cover object-[50%_15%]" />
            </div>
            <p className="text-sm leading-relaxed text-fg">{open.text}</p>
            {open.details && <MarkdownLite text={open.details} className="text-sm text-muted" />}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-subtle">{formatDay(open.date)}</span>
              {openFeature && (
                <Link href={`/funktionen/${openFeature.slug}`} className={buttonClasses("secondary", "sm", "ml-auto")}>
                  Mehr zu {openFeature.title} <ArrowRight className="size-4" />
                </Link>
              )}
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
}

function countText(f: FeatureChanges): string {
  return [f.neu > 0 && `${f.neu} neu`, f.update > 0 && `${f.update} verbessert`].filter(Boolean).join(", ");
}

function NewDot() {
  return <span role="img" className="size-2 shrink-0 rounded-full bg-primary" aria-label="Neu seit deinem letzten Besuch" />;
}

function Bundle({ icon, title, info, isNew, children }: { icon: React.ReactNode; title: string; info?: string; isNew: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left hover:bg-surface-2">
        {icon}
        <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:gap-3">
          <span className="flex items-center gap-2 font-bold text-fg">{title}{isNew && <NewDot />}</span>
          {info && <span className="text-xs text-muted sm:ml-auto">{info}</span>}
        </span>
        <ChevronDown className={`size-4 shrink-0 text-subtle transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div className="border-t border-line bg-canvas/40">{children}</div>}
    </div>
  );
}

/** Liste aus Kurztiteln, Text beim Antippen. limit: erst nur die neuesten zeigen */
export function EntryList({ entries, isNew, withFeature, withDate, limit }: {
  entries: ChangelogEntry[]; isNew?: (date: string) => boolean; withFeature?: boolean; withDate?: boolean; limit?: boolean;
}) {
  const [all, setAll] = useState(!limit || entries.length <= LIST_FIRST + 1);
  const shown = all ? entries : entries.slice(0, LIST_FIRST);
  return (
    <>
      <ul className="divide-y divide-line">
        {shown.map((e, i) => (
          <li key={`${e.date}-${i}`}>
            <FoldRow aside={withDate ? formatDay(e.date) : undefined}
              title={
                <span className="flex items-center gap-2.5">
                  <span className={`size-1.5 shrink-0 rounded-full ${CHANGE_KIND_STYLE[e.kind].dot}`} role="img" aria-label={CHANGE_KIND_STYLE[e.kind].label} />
                  <span className="min-w-0">
                    {withFeature && <span className="block text-xs font-semibold text-subtle">{label(e.feature)}</span>}
                    {e.title}
                  </span>
                  {isNew?.(e.date) && <span className="sr-only">Neu seit deinem letzten Besuch</span>}
                </span>
              }>
              <div className="px-4 pb-4 pl-8 text-sm text-muted">
                <p>{e.text}</p>
                {e.details && <MarkdownLite text={e.details} className="mt-2" />}
              </div>
            </FoldRow>
          </li>
        ))}
      </ul>
      {!all && (
        <button onClick={() => setAll(true)} className="min-h-11 w-full border-t border-line px-4 text-sm font-semibold text-primary-fg hover:bg-surface-2">
          Alle {entries.length} Änderungen anzeigen
        </button>
      )}
    </>
  );
}
