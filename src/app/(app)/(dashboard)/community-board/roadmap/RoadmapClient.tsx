"use client";
// ============================================
// Roadmap als Zeitleiste, von oben nach unten:
//  - "Für dich": eigene/unterstützte Ideen mit Fortschritt, Punkte, denen man folgt
//  - "Jetzt in Arbeit": Karten mit Vorschaubild (neuester Screenshot aus den Infos)
//  - "Als Nächstes": was das Team prüft, als kompakte Liste
//  - "Verlauf": umgesetzte Punkte (Karten) und Neuigkeiten (Bugfix/Update/Info, RoadmapNews.tsx) nach Monaten
//  - Abgelehnte eingeklappt mit Begründung, darunter "Idee einreichen"
// Jeder Punkt hat aufklappbare Infos mit Screenshots. Das Team (Mods/Admins) legt Punkte an, setzt sie auf
// umgesetzt, postet Infos und Neuigkeiten.
// ============================================

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { formatFixed } from "@/lib/format-number";
import { formatBerlinDate } from "@/lib/time";
import { IDEA_CATEGORIES, ideaCategoryLabel } from "@/lib/idea-lifecycle";
import type { RoadmapEntry, RoadmapForYouIdea } from "@/lib/roadmap-service";
import { newsMonthKey, ROADMAP_NEWS_KINDS, type RoadmapNewsDTO, type RoadmapNewsKind } from "@/lib/roadmap-news-shared";
import { buttonClasses } from "@/components/ui/button-styles";
import MarkdownLite from "@/components/community-jobs/MarkdownLite";
import FileDropZone from "@/components/FileDropZone";
import { ArrowRight, Bell, ChevronDown, ImagePlus, Lightbulb, Loader2, Plus, Star, Trash2, Upload, X } from "@/components/icons";
import { markRoadmapVisit, readRoadmapVisit } from "@/components/community/RoadmapNewDot";
import { NewsEntry, NewsForm, TimelineItem, uploadRoadmapImage } from "./RoadmapNews";

interface Update { id: string; bodyMarkdown: string; imageUrls: string[]; createdAt: string; author: { id: string; name: string; image: string | null } }

const FIELD = "w-full rounded-control border border-line bg-surface-2 px-3 py-2 text-sm text-fg placeholder:text-subtle focus:border-primary focus:outline-none";
const MAX_IMAGES = 6;
const RECENT_DAYS = 30;
/** So viele Einträge zeigt der Verlauf zunächst */
const TIMELINE_PAGE = 25;

async function api<T = unknown>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error ?? "Fehlgeschlagen");
  return data as T;
}

type TimelineFilter = "all" | "done" | RoadmapNewsKind;
type TimelineRow = { kind: "entry"; at: string; entry: RoadmapEntry } | { kind: "news"; at: string; news: RoadmapNewsDTO };

const STAGES = [
  { key: "REVIEW", label: "Prüfung" },
  { key: "PLANNED", label: "In Arbeit" },
  { key: "DONE", label: "Umgesetzt" },
] as const;

/** Hinspringen und kurz hervorheben (Element muss gerendert sein) */
function flash(anchor: string): boolean {
  const el = document.getElementById(anchor);
  if (!el) return false;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.classList.add("ring-2", "ring-primary", "rounded-card");
  setTimeout(() => el.classList.remove("ring-2", "ring-primary", "rounded-card"), 1600);
  return true;
}

function SectionTitle({ children, hint, id }: { children: ReactNode; hint?: string; id?: string }) {
  return (
    <div className="flex items-baseline gap-2 px-1">
      <h2 id={id} className="text-sm font-bold text-fg">{children}</h2>
      {hint && <span className="text-xs text-subtle">{hint}</span>}
    </div>
  );
}

export default function RoadmapClient({ entries, news, forYou, isTeam }: {
  entries: RoadmapEntry[]; news: RoadmapNewsDTO[]; forYou: RoadmapForYouIdea[]; isTeam: boolean;
}) {
  const [now] = useState(() => Date.now());
  const [filter, setFilter] = useState<TimelineFilter>("all");
  const [limit, setLimit] = useState(TIMELINE_PAGE);
  const [jumpTo, setJumpTo] = useState<string | null>(null);
  // "Neu seit deinem letzten Besuch": alten Besuch merken, dann den jetzigen speichern
  const [lastVisit, setLastVisit] = useState<number | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage gibt es erst im Browser
    setLastVisit(readRoadmapVisit());
    markRoadmapVisit();
    // Alte Links auf die frühere Neuigkeiten-Ansicht → zum Verlauf
    if (new URLSearchParams(window.location.search).get("ansicht") === "neuigkeiten") {
      document.getElementById("verlauf")?.scrollIntoView({ block: "start" });
    }
  }, []);
  // Sprung zu einem Punkt, der erst nach "Mehr anzeigen" / Filter zurücksetzen gerendert ist
  useEffect(() => {
    if (!jumpTo) return;
    flash(jumpTo);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- einmaliger Sprung, danach zurücksetzen
    setJumpTo(null);
  }, [jumpTo, limit, filter]);
  function jump(anchor: string) {
    if (flash(anchor)) return;
    setFilter("all");
    setLimit(Number.MAX_SAFE_INTEGER);
    setJumpTo(anchor);
  }

  const isNewAt = (iso: string | null) => !!iso && lastVisit !== null && lastVisit > 0 && new Date(iso).getTime() > lastVisit;
  const isNew = (e: RoadmapEntry) => isNewAt(e.at) || isNewAt(e.lastUpdateAt);
  const inWork = entries.filter(e => e.column === "PLANNED");
  const next = entries.filter(e => e.column === "REVIEW");
  const rejected = entries.filter(e => e.column === "REJECTED");
  const followed = entries.filter(e => e.following && (e.column === "PLANNED" || (e.column === "DONE" && e.at && now - new Date(e.at).getTime() < RECENT_DAYS * 86_400_000)));
  const newCount = entries.filter(e => e.column !== "REJECTED" && isNew(e)).length + news.filter(n => isNewAt(n.createdAt)).length;
  const teamItems = entries.filter(e => e.type === "item").map(e => ({ id: e.id, title: e.title }));

  const allRows: TimelineRow[] = [
    ...entries.filter(e => e.column === "DONE").map(e => ({ kind: "entry" as const, at: e.at ?? "", entry: e })),
    ...news.map(n => ({ kind: "news" as const, at: n.createdAt, news: n })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const matches = (r: TimelineRow) => filter === "all" || (filter === "done" ? r.kind === "entry" : r.kind === "news" && r.news.kind === filter);
  const filtered = allRows.filter(matches);
  const shown = filtered.slice(0, limit);
  const months: { key: string; rows: TimelineRow[] }[] = [];
  for (const r of shown) {
    const key = r.at ? newsMonthKey(r.at) : "Ohne Datum";
    const last = months[months.length - 1];
    if (last?.key === key) last.rows.push(r);
    else months.push({ key, rows: [r] });
  }
  const filters: { id: TimelineFilter; label: string; n: number }[] = [
    { id: "all", label: "Alles", n: allRows.length },
    { id: "done", label: "Umgesetzt", n: allRows.filter(r => r.kind === "entry").length },
    ...ROADMAP_NEWS_KINDS.map(k => ({ id: k.id as TimelineFilter, label: k.plural, n: news.filter(x => x.kind === k.id).length })),
  ];
  const [viewer, setViewer] = useState<string | null>(null);

  return (
    <div className="mx-auto w-full max-w-4xl space-y-8">
      {(isTeam || newCount > 0) && (
        <div className="flex flex-wrap items-start gap-2">
          {newCount > 0 && (
            <p className="mr-auto inline-flex min-h-10 items-center gap-2 text-sm text-muted">
              <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold tabular-nums text-primary-ink">{newCount}</span>
              neu seit deinem letzten Besuch
            </p>
          )}
          {isTeam && <NewItemForm />}
        </div>
      )}

      {(forYou.length > 0 || followed.length > 0) && (
        <section aria-labelledby="for-you-title" className="rounded-card border border-primary/40 bg-surface p-4 shadow-card">
          <h2 id="for-you-title" className="text-xs font-semibold uppercase tracking-widest text-primary-fg">Für dich</h2>
          <div className={`mt-3 grid gap-4 ${forYou.length > 0 && followed.length > 0 ? "md:grid-cols-2" : ""}`}>
            {forYou.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-subtle">Deine Ideen</p>
                {forYou.map(i => <ForYouIdea key={i.id} idea={i} isNew={isNewAt(i.at)} onJump={jump} />)}
              </div>
            )}
            {followed.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-subtle">Du folgst</p>
                {followed.slice(0, 4).map(e => (
                  <button key={e.id} type="button" onClick={() => jump(`item-${e.id}`)}
                    className="flex w-full items-center gap-3 rounded-control border border-line bg-surface-2 p-2 text-left hover:border-primary/40">
                    {e.cover
                      // eslint-disable-next-line @next/next/no-img-element -- Blob-Upload
                      ? <img src={e.cover} alt="" className="size-11 shrink-0 rounded-[0.5rem] object-cover" />
                      : <span className="grid size-11 shrink-0 place-items-center rounded-[0.5rem] bg-surface-3"><Bell className="size-4 text-subtle" /></span>}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-fg">{e.title}</span>
                      <span className="block text-xs text-subtle">
                        {e.column === "DONE" ? "Umgesetzt" : "In Arbeit"}
                        {e.lastUpdateAt && ` · neue Info ${formatBerlinDate(e.lastUpdateAt, { day: "2-digit", month: "2-digit" })}`}
                      </span>
                    </span>
                    {isNew(e) && <span className="shrink-0 rounded-full bg-primary px-1.5 text-xs font-bold text-primary-ink">Neu</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      <section aria-labelledby="in-work-title" className="space-y-3">
        <SectionTitle id="in-work-title" hint="Daran arbeitet das Team gerade">Jetzt in Arbeit</SectionTitle>
        {inWork.length === 0
          ? <p className="rounded-card border border-dashed border-line p-4 text-center text-sm text-subtle">Gerade nichts Großes in Arbeit — im Verlauf siehst du, was zuletzt passiert ist.</p>
          : <div className="grid items-start gap-3 sm:grid-cols-2">{inWork.map(e => <EntryCard key={`${e.type}-${e.id}`} entry={e} isTeam={isTeam} isNew={isNew(e)} />)}</div>}
      </section>

      {next.length > 0 && (
        <section aria-labelledby="next-title" className="space-y-3">
          <SectionTitle id="next-title" hint="Das Team schaut sich das an">Als Nächstes</SectionTitle>
          <ul className="divide-y divide-line rounded-card border border-line bg-surface shadow-card">
            {next.map(e => <NextRow key={`${e.type}-${e.id}`} entry={e} isTeam={isTeam} isNew={isNew(e)} />)}
          </ul>
        </section>
      )}

      <section id="verlauf" aria-labelledby="timeline-title" className="scroll-mt-24 space-y-3">
        <SectionTitle id="timeline-title" hint="Umgesetzt, Bugfixes, Updates">Verlauf</SectionTitle>
        {isTeam && <NewsForm items={teamItems} />}
        {allRows.length > 0 && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Verlauf filtern">
            {filters.filter(f => f.id === "all" || f.n > 0).map(f => (
              <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => { setFilter(f.id); setLimit(TIMELINE_PAGE); }}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors ${
                  filter === f.id ? "border-primary/40 bg-primary-soft text-primary-fg" : "border-line bg-surface text-muted hover:text-fg"
                }`}>
                {f.label} <span className="text-xs tabular-nums text-subtle">{f.n}</span>
              </button>
            ))}
          </div>
        )}
        {shown.length === 0 ? (
          <p className="rounded-card border border-dashed border-line p-6 text-center text-sm text-subtle">Hier steht bald, was umgesetzt und verbessert wurde.</p>
        ) : (
          <div className="space-y-5">
            {months.map(m => (
              <div key={m.key} className="space-y-2">
                <h3 className="px-1 text-xs font-semibold uppercase tracking-widest text-subtle">{m.key}</h3>
                <ol className="relative space-y-2.5 before:absolute before:bottom-2 before:left-[0.6rem] before:top-2 before:w-px before:bg-line">
                  {m.rows.map(r => r.kind === "entry" ? (
                    <TimelineItem key={`e-${r.entry.type}-${r.entry.id}`} dot="bg-success">
                      <EntryCard entry={r.entry} isTeam={isTeam} isNew={isNew(r.entry)} />
                    </TimelineItem>
                  ) : (
                    <NewsEntry key={`n-${r.news.id}`} news={r.news} items={teamItems} isTeam={isTeam} isNew={isNewAt(r.news.createdAt)}
                      onImage={setViewer} onShowItem={id => jump(`item-${id}`)} />
                  ))}
                </ol>
              </div>
            ))}
            {filtered.length > shown.length && (
              <button type="button" onClick={() => setLimit(l => l + TIMELINE_PAGE)} className={buttonClasses("secondary", "md", "w-full")}>
                Ältere anzeigen ({filtered.length - shown.length})
              </button>
            )}
          </div>
        )}
      </section>

      {rejected.length > 0 && (
        <details className="group rounded-card border border-line bg-surface p-4">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-muted">
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" /> Abgelehnt ({rejected.length}) — mit Begründung
          </summary>
          <ul className="mt-3 space-y-2">
            {rejected.map(e => (
              <li key={e.id} className="text-sm">
                {e.href ? <Link href={e.href} className="font-semibold text-fg hover:text-primary-fg">{e.title}</Link> : <span className="font-semibold text-fg">{e.title}</span>}
                {e.note && <span className="block text-xs text-muted">Team: {e.note}</span>}
              </li>
            ))}
          </ul>
        </details>
      )}

      <Link href="/community-board?neu=idee"
        className="flex items-center gap-3 rounded-card border border-dashed border-primary/40 p-4 text-sm text-fg transition-colors hover:bg-primary-soft">
        <Lightbulb className="size-5 shrink-0 text-primary-fg" />
        <span className="flex-1"><span className="font-semibold">Dir fehlt etwas?</span> <span className="text-muted">Reich deine Idee ein — die Community unterstützt, das Team setzt um.</span></span>
        <ArrowRight className="size-4 shrink-0 text-primary-fg" />
      </Link>

      {viewer && <Lightbox url={viewer} onClose={() => setViewer(null)} />}
    </div>
  );
}

function Lightbox({ url, onClose }: { url: string; onClose: () => void }) {
  return (
    <div role="dialog" aria-modal="true" aria-label="Screenshot" onClick={onClose}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-canvas/95 p-4">
      <button type="button" onClick={onClose} aria-label="Schließen" className="absolute right-3 top-3 grid size-11 place-items-center rounded-control text-muted hover:text-fg"><X className="size-5" /></button>
      {/* eslint-disable-next-line @next/next/no-img-element -- Blob-Upload */}
      <img src={url} alt="" className="max-h-full max-w-full rounded-control object-contain" />
    </div>
  );
}

// ── Für dich: eine eigene/unterstützte Idee mit Fortschritt ────────────────────

function ForYouIdea({ idea: i, isNew, onJump }: { idea: RoadmapForYouIdea; isNew: boolean; onJump: (anchor: string) => void }) {
  const step = STAGES.findIndex(s => s.key === i.stage);
  const text = i.stage === "DONE" ? "ist umgesetzt" : i.stage === "PLANNED" ? "wird gerade umgesetzt" : "wird vom Team geprüft";
  return (
    <button type="button" onClick={() => onJump(i.anchor)}
      className="block w-full rounded-control border border-line bg-surface-2 p-2.5 text-left hover:border-primary/40">
      <span className="flex items-start gap-2">
        <span className="min-w-0 flex-1 text-sm text-fg">
          {i.mine ? "Deine Idee" : "Unterstützt:"} <span className="font-semibold">{i.title}</span> {text}{i.stage === "DONE" ? " 🎉" : ""}
        </span>
        {isNew && <span className="shrink-0 rounded-full bg-primary px-1.5 text-xs font-bold text-primary-ink">Neu</span>}
      </span>
      <span className="mt-2 grid grid-cols-3 gap-1" aria-hidden>
        {STAGES.map((s, idx) => (
          <span key={s.key} className={`h-1 rounded-full ${idx < step ? "bg-success" : idx === step ? (i.stage === "DONE" ? "bg-success" : "bg-warning") : "bg-surface-3"}`} />
        ))}
      </span>
      <span className="mt-1 grid grid-cols-3 text-[0.7rem] text-subtle">
        {STAGES.map((s, idx) => <span key={s.key} className={`${idx === 1 ? "text-center" : idx === 2 ? "text-right" : ""} ${idx === step ? "font-semibold text-fg" : ""}`}>{s.label}</span>)}
      </span>
      {(i.via || i.supporters > 0) && (
        <span className="mt-1 block text-xs text-subtle">
          {i.via && <>Teil von „{i.via}“ · </>}{i.supporters} Unterstützer
        </span>
      )}
    </button>
  );
}

// ── Als Nächstes: kompakte Zeile ────────────────────────────────────────────────

function NextRow({ entry: e, isTeam, isNew }: { entry: RoadmapEntry; isTeam: boolean; isNew: boolean }) {
  const [open, setOpen] = useState(false);
  const anchor = `${e.type}-${e.id}`;
  const category = ideaCategoryLabel(e.category);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Hash gibt es erst im Browser
    if (window.location.hash === `#${anchor}`) setOpen(true);
  }, [anchor]);
  return (
    <li id={anchor} className="scroll-mt-24 px-3.5 py-2.5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {isNew && <span className="rounded-full bg-primary px-1.5 text-xs font-bold text-primary-ink">Neu</span>}
        {e.href ? <Link href={e.href} className="min-w-0 flex-1 basis-48 text-sm font-semibold text-fg hover:text-primary-fg">{e.title}</Link>
          : <span className="min-w-0 flex-1 basis-48 text-sm font-semibold text-fg">{e.title}</span>}
        {category && <span className="rounded-full bg-surface-3 px-2 py-0.5 text-xs text-muted">{category}</span>}
        {e.supporters > 0 && <span className="text-xs text-subtle">{e.supporters} Unterstützer</span>}
        {e.stars && <span className="inline-flex items-center gap-0.5 text-xs text-subtle">Ø {formatFixed(e.stars.average, 1)}<Star className="size-3 text-coin" /></span>}
        {(e.updates > 0 || isTeam) && (
          <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
            className="inline-flex min-h-8 items-center gap-1 rounded-control px-1.5 text-xs font-semibold text-primary-fg hover:bg-surface-2">
            <ChevronDown className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
            {e.updates > 0 ? `Infos (${e.updates})` : "Info hinzufügen"}
          </button>
        )}
        {isTeam && e.href && <Link href={e.href} className="text-xs font-semibold text-subtle hover:text-fg">Status ändern</Link>}
      </div>
      {open && <Updates type={e.type} id={e.id} isTeam={isTeam} />}
    </li>
  );
}

// ── Ein Punkt der Roadmap ──────────────────────────────────────────────────────

function EntryCard({ entry: e, isTeam, isNew }: { entry: RoadmapEntry; isTeam: boolean; isNew: boolean }) {
  const anchor = `${e.type}-${e.id}`;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const category = ideaCategoryLabel(e.category);

  // Link aus einer Benachrichtigung (#idea-…): Punkt aufklappen
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Hash gibt es erst im Browser
    if (window.location.hash === `#${anchor}`) setOpen(true);
  }, [anchor]);

  async function setItemStatus(status: "PLANNED" | "DONE") {
    setBusy(true);
    try { await api(`/api/roadmap/items/${e.id}`, { method: "PATCH", body: JSON.stringify({ status }) }); router.refresh(); }
    catch (err) { toast.error(err instanceof Error ? err.message : "Fehlgeschlagen"); }
    finally { setBusy(false); }
  }
  async function removeItem() {
    if (!window.confirm(`„${e.title}“ samt Infos von der Roadmap löschen?`)) return;
    try { await api(`/api/roadmap/items/${e.id}`, { method: "DELETE" }); router.refresh(); }
    catch (err) { toast.error(err instanceof Error ? err.message : "Fehlgeschlagen"); }
  }

  return (
    <article id={anchor} className="scroll-mt-24 overflow-hidden rounded-card border border-line bg-surface p-3.5 shadow-card">
      {e.cover && (
        <button type="button" onClick={() => setOpen(true)} aria-label="Infos mit Screenshots öffnen"
          className="-mx-3.5 -mt-3.5 mb-3 block w-[calc(100%+1.75rem)] border-b border-line">
          {/* eslint-disable-next-line @next/next/no-img-element -- Blob-Upload */}
          <img src={e.cover} alt="" loading="lazy" className="aspect-[16/7] max-h-44 w-full object-cover" />
        </button>
      )}
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        {e.column === "DONE" && <span className="rounded-full bg-success-soft px-2 py-0.5 font-semibold text-success">Umgesetzt</span>}
        {category && <span className="rounded-full bg-surface-3 px-2 py-0.5 text-muted">{category}</span>}
        {e.type === "item" && <span className="rounded-full bg-primary-soft px-2 py-0.5 text-primary-fg">Team</span>}
        {isNew && <span className="rounded-full bg-primary px-2 py-0.5 font-bold text-primary-ink">Neu</span>}
        {e.at && (
          <span className="ml-auto tabular-nums text-subtle">
            {e.column === "DONE" ? "am " : "seit "}{formatBerlinDate(e.at, { day: "2-digit", month: "2-digit", year: "2-digit" })}
          </span>
        )}
      </div>
      <h3 className="mt-1.5 text-sm font-bold leading-snug text-fg">
        {e.href ? <Link href={e.href} className="hover:text-primary-fg">{e.title}</Link> : e.title}
      </h3>
      {e.description && <p className="mt-1 line-clamp-3 text-sm text-muted">{e.description}</p>}
      {e.note && <p className="mt-1.5 rounded-control bg-surface-2 px-2.5 py-1.5 text-xs text-fg/90">Team: {e.note}</p>}
      {e.type === "item" && (e.linkedIdeas?.length ?? 0) > 0 && (
        <div className="mt-2 space-y-1 rounded-control bg-surface-2 p-2">
          <p className="text-xs font-semibold text-subtle">Aus Ideen der Community</p>
          {e.linkedIdeas!.map(i => (
            <div key={i.id} className="flex items-center gap-2 text-xs">
              <Link href={`/community-board/idea/${i.id}`} className="min-w-0 flex-1 truncate text-fg hover:text-primary-fg">{i.title}</Link>
              <span className="shrink-0 text-subtle">{i.author ? `von ${i.author}` : ""}</span>
              {isTeam && <UnlinkButton itemId={e.id} ideaId={i.id} />}
            </div>
          ))}
        </div>
      )}
      {isTeam && e.type === "item" && <LinkIdeas itemId={e.id} />}
      <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-subtle">
        {e.author && <span>Idee von {e.author}</span>}
        {e.supporters > 0 && <span>{e.supporters} Unterstützer</span>}
        {e.stars && <span className="inline-flex items-center gap-0.5">Ø {formatFixed(e.stars.average, 1)}<Star className="size-3 text-coin" /></span>}
      </p>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {(e.updates > 0 || isTeam) && (
          <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
            className="inline-flex min-h-9 items-center gap-1 rounded-control px-2 text-xs font-semibold text-primary-fg hover:bg-surface-2">
            <ChevronDown className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
            {e.updates > 0 ? `Infos (${e.updates})` : "Infos hinzufügen"}
          </button>
        )}
        {e.type === "item" && <FollowButton itemId={e.id} following={!!e.following} />}
        {isTeam && e.type === "item" && (
          <>
            {e.column === "PLANNED"
              ? <button type="button" disabled={busy} onClick={() => setItemStatus("DONE")} className={buttonClasses("ghost", "sm")}>Als umgesetzt markieren</button>
              : <button type="button" disabled={busy} onClick={() => setItemStatus("PLANNED")} className={buttonClasses("ghost", "sm")}>Zurück auf „in Arbeit“</button>}
            <button type="button" onClick={removeItem} aria-label="Punkt löschen" className="ml-auto grid size-9 place-items-center rounded-control text-subtle hover:text-danger"><Trash2 className="size-4" /></button>
          </>
        )}
        {isTeam && e.type === "idea" && e.href && <Link href={e.href} className={buttonClasses("ghost", "sm", "ml-auto")}>Status ändern</Link>}
      </div>

      {open && <Updates type={e.type} id={e.id} isTeam={isTeam} />}
    </article>
  );
}

// ── Infos mit Screenshots ──────────────────────────────────────────────────────

function Updates({ type, id, isTeam }: { type: "idea" | "item"; id: string; isTeam: boolean }) {
  const [items, setItems] = useState<Update[] | null>(null);
  const [viewer, setViewer] = useState<string | null>(null);
  const router = useRouter();

  const load = () => api<{ updates: Update[] }>(`/api/roadmap/updates?type=${type}&id=${id}`).then(d => setItems(d.updates)).catch(() => setItems([]));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- einmal beim Aufklappen laden
  useEffect(() => { load(); }, []);

  async function remove(updateId: string) {
    if (!window.confirm("Diese Info löschen?")) return;
    try { await api(`/api/roadmap/updates/${updateId}`, { method: "DELETE" }); await load(); router.refresh(); }
    catch (err) { toast.error(err instanceof Error ? err.message : "Fehlgeschlagen"); }
  }

  return (
    <div className="mt-2 space-y-3 border-t border-line pt-3">
      {isTeam && <UpdateForm type={type} id={id} onDone={() => { load(); router.refresh(); }} />}
      {items === null ? (
        <div className="flex justify-center py-2"><Loader2 className="size-4 animate-spin text-primary" /></div>
      ) : items.length === 0 ? (
        !isTeam && <p className="text-xs text-subtle">Noch keine Infos.</p>
      ) : (
        <ol className="space-y-3">
          {items.map(u => (
            <li key={u.id} className="space-y-1.5">
              <p className="flex items-center gap-2 text-xs text-subtle">
                <span className="font-semibold text-fg">{u.author.name}</span>
                <span>{formatBerlinDate(u.createdAt, { day: "2-digit", month: "2-digit", year: "numeric" })}</span>
                {isTeam && (
                  <button type="button" onClick={() => remove(u.id)} aria-label="Info löschen" className="ml-auto text-subtle hover:text-danger"><Trash2 className="size-3.5" /></button>
                )}
              </p>
              {u.bodyMarkdown && <MarkdownLite text={u.bodyMarkdown} className="text-sm text-fg/90" />}
              {u.imageUrls.length > 0 && (
                <div className="grid grid-cols-2 gap-1.5">
                  {u.imageUrls.map(url => (
                    <button key={url} type="button" onClick={() => setViewer(url)} className="block overflow-hidden rounded-control border border-line" aria-label="Screenshot vergrößern">
                      {/* eslint-disable-next-line @next/next/no-img-element -- Blob-Upload */}
                      <img src={url} alt="" loading="lazy" className="aspect-video w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
      {viewer && (
        <div role="dialog" aria-modal="true" aria-label="Screenshot" onClick={() => setViewer(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-canvas/95 p-4">
          <button type="button" onClick={() => setViewer(null)} aria-label="Schließen" className="absolute right-3 top-3 grid size-11 place-items-center rounded-control text-muted hover:text-fg"><X className="size-5" /></button>
          {/* eslint-disable-next-line @next/next/no-img-element -- Blob-Upload */}
          <img src={viewer} alt="" className="max-h-full max-w-full rounded-control object-contain" />
        </div>
      )}
    </div>
  );
}

function UpdateForm({ type, id, onDone }: { type: "idea" | "item"; id: string; onDone: () => void }) {
  const [text, setText] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);

  async function add(files: FileList | File[] | null) {
    if (!files) return;
    setUploading(true);
    try {
      for (const f of Array.from(files).slice(0, MAX_IMAGES - images.length)) {
        const url = await uploadRoadmapImage(f);
        setImages(cur => [...cur, url].slice(0, MAX_IMAGES));
      }
    } catch (err) { toast.error(err instanceof Error ? err.message : "Upload fehlgeschlagen"); }
    finally { setUploading(false); }
  }
  async function submit() {
    setBusy(true);
    try {
      await api("/api/roadmap/updates", { method: "POST", body: JSON.stringify({ type, id, body: text, imageUrls: images }) });
      setText(""); setImages([]);
      toast.success("Info veröffentlicht");
      onDone();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Fehlgeschlagen"); }
    finally { setBusy(false); }
  }

  return (
    <FileDropZone onFiles={add} disabled={uploading || images.length >= MAX_IMAGES} label="Screenshots hier ablegen" className="rounded-control">
    <div className="space-y-2 rounded-control border border-line bg-surface-2 p-2.5">
      <textarea value={text} onChange={e => setText(e.target.value)} rows={3} maxLength={4000}
        placeholder="Stand der Arbeit oder Details zum Feature — Screenshots einfach hierher ziehen oder mit Strg+V einfügen" className={`${FIELD} resize-y bg-surface`} />
      {images.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {images.map(url => (
            <span key={url} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element -- Blob-Upload */}
              <img src={url} alt="" className="h-16 w-24 rounded-[0.5rem] object-cover" />
              <button type="button" onClick={() => setImages(cur => cur.filter(u => u !== url))} aria-label="Screenshot entfernen"
                className="absolute -right-1.5 -top-1.5 grid size-6 place-items-center rounded-full bg-canvas text-muted hover:text-fg"><X className="size-3" /></button>
            </span>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {images.length < MAX_IMAGES && (
          <label className={`${buttonClasses("secondary", "sm")} cursor-pointer ${uploading ? "pointer-events-none opacity-60" : ""}`}>
            {uploading ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />} Screenshots
            <input type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden" onChange={ev => { add(ev.target.files); ev.target.value = ""; }} />
          </label>
        )}
        <span className="text-xs text-subtle">{images.length}/{MAX_IMAGES}</span>
        <button type="button" disabled={busy || uploading || (!text.trim() && images.length === 0)} onClick={submit}
          className={buttonClasses("primary", "sm", "ml-auto")}>{busy ? "Speichert …" : "Info posten"}</button>
      </div>
    </div>
    </FileDropZone>
  );
}

// ── Team: eigenen Punkt anlegen ────────────────────────────────────────────────

function NewItemForm() {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("app");
  const [status, setStatus] = useState<"PLANNED" | "DONE">("PLANNED");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function submit() {
    setBusy(true);
    try {
      await api("/api/roadmap/items", { method: "POST", body: JSON.stringify({ title, description, category, status }) });
      setTitle(""); setDescription(""); setOpen(false);
      toast.success("Punkt auf der Roadmap");
      router.refresh();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Fehlgeschlagen"); }
    finally { setBusy(false); }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={buttonClasses("secondary", "md")}>
        <Plus className="size-4" /> Punkt hinzufügen
      </button>
    );
  }
  return (
    <section aria-label="Punkt hinzufügen" className="space-y-2.5 rounded-card border border-primary/40 bg-surface p-4 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-sm font-bold text-fg"><ImagePlus className="size-4 text-primary-fg" /> Woran arbeitet das Team? Was ist neu?</h2>
        <button type="button" onClick={() => setOpen(false)} aria-label="Schließen" className="grid size-9 place-items-center rounded-control text-muted hover:text-fg"><X className="size-4" /></button>
      </div>
      <input value={title} onChange={e => setTitle(e.target.value)} maxLength={120} placeholder="Titel, z. B. „Neue Eventliste“" className={FIELD} />
      <textarea value={description} onChange={e => setDescription(e.target.value)} rows={3} maxLength={2000} placeholder="Kurz beschreiben (optional) — Details und Screenshots danach unter „Infos“" className={`${FIELD} resize-y`} />
      <div className="flex flex-wrap items-center gap-2">
        <select value={category} onChange={e => setCategory(e.target.value)} className={`${FIELD} w-auto`} aria-label="Kategorie">
          {IDEA_CATEGORIES.filter(c => c.id !== "event").map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <select value={status} onChange={e => setStatus(e.target.value as "PLANNED" | "DONE")} className={`${FIELD} w-auto`} aria-label="Status">
          <option value="PLANNED">Wird umgesetzt</option>
          <option value="DONE">Umgesetzt</option>
        </select>
        <button type="button" disabled={busy || !title.trim()} onClick={submit} className={buttonClasses("primary", "md", "ml-auto")}>Hinzufügen</button>
      </div>
    </section>
  );
}

// ── Folgen ("Auf dem Laufenden bleiben") ───────────────────────────────────────

function FollowButton({ itemId, following }: { itemId: string; following: boolean }) {
  const [on, setOn] = useState(following);
  const [busy, setBusy] = useState(false);
  async function toggle() {
    const next = !on;
    setOn(next); setBusy(true);
    try {
      await api(`/api/roadmap/items/${itemId}/follow`, { method: "POST", body: JSON.stringify({ on: next }) });
      toast.success(next ? "Du bekommst Bescheid, wenn es Neues gibt" : "Du folgst dem Punkt nicht mehr");
    } catch (err) { setOn(!next); toast.error(err instanceof Error ? err.message : "Fehlgeschlagen"); }
    finally { setBusy(false); }
  }
  return (
    <button type="button" onClick={toggle} disabled={busy} aria-pressed={on}
      title={on ? "Nicht mehr folgen" : "Auf dem Laufenden bleiben: neue Infos und die Umsetzung als Benachrichtigung"}
      className={`inline-flex min-h-9 items-center gap-1 rounded-control px-2 text-xs font-semibold transition-colors ${on ? "text-primary-fg" : "text-muted hover:bg-surface-2 hover:text-fg"}`}>
      <Bell className="size-3.5" /> {on ? "Folgst du" : "Folgen"}
    </button>
  );
}

// ── Team: Ideen mit einem Punkt verknüpfen ─────────────────────────────────────

function LinkIdeas({ itemId }: { itemId: string }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<{ id: string; title: string; lifecycle: string; supporters: number }[]>([]);
  const router = useRouter();
  useEffect(() => {
    if (!open || q.trim().length < 2) return;
    const t = setTimeout(() => {
      api<{ ideas: typeof results }>(`/api/roadmap/ideas?q=${encodeURIComponent(q.trim())}`).then(d => setResults(d.ideas)).catch(() => {});
    }, 250);
    return () => clearTimeout(t);
  }, [q, open]);
  async function link(ideaId: string) {
    try {
      await api(`/api/roadmap/items/${itemId}/ideas`, { method: "POST", body: JSON.stringify({ ideaId }) });
      toast.success("Idee verknüpft — sie wandert jetzt mit diesem Punkt");
      setQ(""); setResults([]); setOpen(false);
      router.refresh();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Fehlgeschlagen"); }
  }
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-1.5 inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-subtle hover:text-fg">
        <Plus className="size-3.5" /> Idee verknüpfen
      </button>
    );
  }
  return (
    <div className="mt-2 space-y-1.5 rounded-control border border-line bg-surface-2 p-2">
      <div className="flex items-center gap-1.5">
        <input value={q} onChange={e => setQ(e.target.value)} autoFocus placeholder="Idee suchen (Titel)…" className={`${FIELD} min-h-9 py-1`} />
        <button type="button" onClick={() => setOpen(false)} aria-label="Schließen" className="grid size-9 shrink-0 place-items-center text-muted hover:text-fg"><X className="size-4" /></button>
      </div>
      {q.trim().length >= 2 && results.map(r => (
        <button key={r.id} type="button" onClick={() => link(r.id)}
          className="flex w-full items-center gap-2 rounded-control px-2 py-1.5 text-left text-xs hover:bg-surface-3">
          <span className="min-w-0 flex-1 truncate text-fg">{r.title}</span>
          <span className="shrink-0 text-subtle">{r.supporters} Unterst.</span>
        </button>
      ))}
    </div>
  );
}

function UnlinkButton({ itemId, ideaId }: { itemId: string; ideaId: string }) {
  const router = useRouter();
  async function unlink() {
    try { await api(`/api/roadmap/items/${itemId}/ideas?ideaId=${ideaId}`, { method: "DELETE" }); router.refresh(); }
    catch (err) { toast.error(err instanceof Error ? err.message : "Fehlgeschlagen"); }
  }
  return (
    <button type="button" onClick={unlink} aria-label="Verknüpfung lösen" title="Verknüpfung lösen" className="shrink-0 text-subtle hover:text-danger"><X className="size-3.5" /></button>
  );
}
