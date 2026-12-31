"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  Check, ChevronDown, Copy, Edit2, ExternalLink, Eye, EyeOff, Loader2, Search, X,
} from "@/components/icons";
import SeriesIcon from "@/components/SeriesIcon";
import { Card } from "@/components/ui/Card";
import { Glyph } from "@/components/ui/Glyph";
import { buttonClasses } from "@/components/ui/button-styles";
import { FIELD_CLASSES } from "@/components/ui/field-styles";
import { resolveSeriesColor } from "@/lib/series-icons";
import { dateBlock } from "@/lib/event-display";
import {
  groupManageEvents, leftLabel, matchesQuery, phaseCounts, PHASES, resultsMissing, statusText, type ManageEvent, type ManagePhase, type ManageRow, type PhaseCount,
} from "@/lib/event-manage";
import { remainingLabel } from "@/lib/event-period";
import { formatBerlinDate } from "@/lib/time";
import { RejectControl } from "./ApprovalBanner";

export type ManageEventDTO = Omit<ManageEvent, "startAt" | "endAt" | "reportUntil" | "autoCompleteAt" | "pollEndsAt" | "openRequests"> & {
  startAt: string; endAt: string | null; reportUntil?: string | null; autoCompleteAt?: string | null; pollEndsAt?: string | null; openRequests?: { count: number; since: string } | null;
};
export type ManageSeriesDTO = {
  id: string; name: string; icon: string | null; hidden: boolean; awaitingApproval: boolean; rejected: boolean;
  played: number; total: number; next: string | null; seasonDone: boolean; createdBy: string | null;
  /** Saison abgeschlossen, keine Folgesaison */
  archived: boolean;
  /** Laufende Saison: die nächste ist schon vorbereitet (startet mit dem Abschluss) */
  nextSeasonPlanned?: boolean;
};
/** Freigabe-Eintrag; `facts` = das Wichtigste auf einen Blick (Termin, Art, Anmeldungen, Belohnungen) */
export type ManageApproval = { kind: "events" | "series"; id: string; title: string; by: string; since: string; facts: string[]; href: string };
/** Ansicht-Chip für Mods (Alle / Meine / Von Mitgliedern) */
export type ManageView = { key: string; label: string; href: string; count: number; active: boolean };

/** So viele Events ohne Aufgabe zeigt die Liste zuerst */
const QUIET_VISIBLE = 12;
/** So viele Events mit Aufgabe stehen direkt in einer Phasen-Kachel */
const TILE_VISIBLE = 4;
const PAST_VISIBLE = 10;

function since(d: Date | string, now: Date): string {
  const ms = Math.max(0, now.getTime() - new Date(d).getTime());
  const h = Math.floor(ms / 3_600_000);
  if (h < 1) return "seit kurzem";
  if (h < 24) return `seit ${h} Std`;
  const days = Math.floor(h / 24);
  return `seit ${days} ${days === 1 ? "Tag" : "Tagen"}`;
}

const ICON_BTN = "grid size-10 lg:size-8 shrink-0 place-items-center rounded-control text-subtle hover:bg-surface-3 hover:text-fg transition-colors";

/** Drei Punkte (Pictoicons haben kein "Mehr"-Symbol) */
function MoreDots({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor">
      <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
    </svg>
  );
}

function Section({ title, count, extra, children, id, className = "" }: {
  title: ReactNode; count?: number; extra?: ReactNode; children: ReactNode; id?: string; className?: string;
}) {
  return (
    <Card id={id} aria-label={typeof title === "string" ? title : undefined} className={`min-w-0 ${className}`}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-fg">
          {title}
          {count != null && (
            <span className="rounded-full bg-surface-3 px-2 text-xs font-bold leading-5 tabular-nums text-muted">{count}</span>
          )}
        </h2>
        {extra}
      </div>
      {children}
    </Card>
  );
}

const FILTER_CHIP = "inline-flex min-h-8 items-center gap-1.5 rounded-full border border-primary/40 bg-primary-soft px-3 text-xs font-semibold text-primary-fg hover:text-fg";

function Tag({ children, tone = "gray", title }: { children: ReactNode; tone?: "gray" | "amber" | "rose" | "teal"; title?: string }) {
  const cls = {
    gray: "bg-surface-3 text-muted",
    amber: "bg-warning-soft text-warning",
    rose: "bg-danger-soft text-danger",
    teal: "bg-primary-soft text-primary-fg",
  }[tone];
  return <span title={title} className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${cls}`}>{children}</span>;
}

/** Status-Markierungen einer Event-Zeile — auf dem Handy unter dem Titel, ab Tablet rechts daneben */
function EventTags({ ev, status }: { ev: ManageEvent; status: string }) {
  return (
    <>
      {ev.approvalStatus === "pending" && <Tag tone="amber" title="Discord-Ankündigung und Push erst nach der Freigabe">Freigabe offen</Tag>}
      {ev.approvalStatus === "rejected" && <Tag tone="rose" title="Von einem Mod nicht freigegeben">Abgelehnt</Tag>}
      {ev.hidden && ev.approvalStatus !== "rejected" && <Tag tone="rose">Ausgeblendet</Tag>}
      {ev.notAnnounced && <Tag tone="amber" title="Für dieses Event gibt es noch keine Ankündigung im Discord">Nicht im Discord angekündigt</Tag>}
      {status !== "Anmeldung offen" && <Tag tone={status === "Läuft" ? "teal" : "gray"}>{status}</Tag>}
      {ev.goal && (
        <Tag tone={ev.goal.reached ? "teal" : ev.goal.settled ? "rose" : "gray"}
          title={ev.goal.settled ? (ev.goal.reached ? "Community-Ziel geschafft" : "Community-Ziel verfehlt") : "Community-Ziel: Stand"}>
          <Glyph name="target" className="size-3.5" />
          {ev.goal.settled && !ev.goal.reached ? "verfehlt" : ev.goal.reached ? "geschafft" : `${Math.floor(ev.goal.percent)} %`}
        </Tag>
      )}
    </>
  );
}

/** Mehr-Menü einer Event-Zeile: öffentliche Seite, duplizieren, ein-/ausblenden */
function RowMenu({ ev }: { ev: ManageEvent }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  async function toggleHidden() {
    setBusy(true);
    const res = await fetch("/api/admin/events", {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ eventId: ev.id, hidden: !ev.hidden }),
    });
    setBusy(false);
    setOpen(false);
    if (res.ok) { toast.success(ev.hidden ? "Wieder für alle sichtbar" : "Ausgeblendet, nur noch in der Verwaltung sichtbar"); router.refresh(); }
    else toast.error((await res.json().catch(() => null))?.error ?? "Das hat nicht geklappt");
  }

  const item = "flex min-h-10 w-full items-center gap-2.5 px-3 text-left text-sm text-fg hover:bg-surface-3 transition-colors";
  return (
    <div ref={ref} className="relative shrink-0">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-label="Weitere Aktionen" aria-expanded={open} className={ICON_BTN}>
        <MoreDots className="size-4" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-30 mt-1 w-56 overflow-hidden rounded-control border border-line-strong bg-surface-2 py-1 shadow-card">
          <Link role="menuitem" href={`/tournament/${ev.id}`} className={item}><ExternalLink className="size-4 text-subtle" /> Öffentliche Seite</Link>
          <Link role="menuitem" href={`/events/verwalten/neu?from=${ev.id}`} className={item}><Copy className="size-4 text-subtle" /> Duplizieren</Link>
          <button role="menuitem" type="button" onClick={toggleHidden} disabled={busy} className={`${item} border-t border-line`}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : ev.hidden ? <Eye className="size-4 text-subtle" /> : <EyeOff className="size-4 text-subtle" />}
            {ev.hidden ? "Wieder einblenden" : "Ausblenden"}
          </button>
        </div>
      )}
    </div>
  );
}

/** Kalenderblock wie auf der Events-Seite */
function DateTile({ date, now }: { date: Date; now: Date }) {
  const b = dateBlock(date, now);
  return (
    <span className="w-12 shrink-0 rounded-control border border-line bg-surface-2 py-1 text-center leading-tight">
      <span className="block text-[0.65rem] font-bold uppercase tracking-wide text-subtle">{b.weekday}</span>
      <span className="block text-base font-extrabold text-fg tabular-nums">{b.day}</span>
      <span className="block text-[0.65rem] font-semibold text-muted tabular-nums">{b.time}</span>
    </span>
  );
}

function EventLine({ ev, now, right }: { ev: ManageEvent; now: Date; right?: ReactNode }) {
  const status = statusText(ev, now);
  const color = ev.series ? resolveSeriesColor(ev.series.icon) : null;
  return (
    <li className="flex items-center gap-3 py-2.5">
      <DateTile date={ev.startAt} now={now} />
      <Link href={`/events/verwalten/${ev.id}`} className="group min-w-0 flex-1">
        <span className="flex items-center gap-1.5 min-w-0">
          {color && <span className="w-1 h-3.5 rounded-full shrink-0" style={{ background: color }} />}
          <span className="truncate text-sm font-bold text-fg group-hover:text-primary-fg">{ev.title}</span>
        </span>
        <span className="block truncate text-xs text-subtle">
          {ev.series ? `${ev.series.name} · Termin ${ev.series.index} von ${ev.series.total}` : ev.game ?? "Kein Spiel festgelegt"}
          {ev.createdBy && ` · von ${ev.createdBy}`}
        </span>
        <span className="mt-1 flex flex-wrap gap-1 sm:hidden empty:hidden"><EventTags ev={ev} status={status} /></span>
      </Link>
      <span className="hidden sm:flex items-center gap-1"><EventTags ev={ev} status={status} /></span>
      <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${
        ev.players === 0 ? "bg-warning-soft text-warning" : "bg-surface-3 text-muted"
      }`} title={ev.players === 0 ? "Noch niemand angemeldet" : "Anmeldungen als Spieler"}>
        {ev.maxPlayers ? `${ev.players}/${ev.maxPlayers}` : ev.players}
      </span>
      {right ?? (
        <span className="flex shrink-0 items-center">
          {/* Am Handy reicht der Titel als Link — so bleibt mehr Platz für den Namen */}
          <Link href={`/events/verwalten/${ev.id}`} aria-label="Bearbeiten" className={`${ICON_BTN} max-sm:hidden`}><Edit2 className="size-4" /></Link>
          <RowMenu ev={ev} />
        </span>
      )}
    </li>
  );
}

const ICON_TILE = "grid size-10 shrink-0 place-items-center rounded-control";

/** Wann und wie viele: "Sa., 26.12., 20:00 · 4 von 16 dabei", laufend "Noch 87 Tage · 9 dabei" */
function whenText({ ev, phase }: ManageRow, now: Date): string {
  const people = ev.players === 0 ? "noch niemand dabei" : `${ev.maxPlayers ? `${ev.players} von ${ev.maxPlayers}` : ev.players} dabei`;
  const time = phase === "poll" ? (ev.pollEndsAt ? `Umfrage läuft, ${leftLabel(ev.pollEndsAt, now)}` : "Umfragephase")
    : phase === "running" && ev.endAt && ev.endAt > now ? remainingLabel(ev.endAt.getTime() - now.getTime())
    : formatBerlinDate(ev.startAt, { weekday: "short", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });
  return `${time} · ${people}`;
}

/** Kachel einer Phase: Anzahl, darin die Events mit Aufgabe (jede Aufgabe ein Link); "Alle anzeigen" klappt die Liste auf */
function PhaseTile({ label, count, needs, open, onToggle }: { label: string; count: PhaseCount; needs: ManageRow[]; open: boolean; onToggle: () => void }) {
  const { total, late } = count;
  const n = needs.length;
  const note = late > 0 && late === n ? `${late} überfällig` : n > 0 ? `${n} ${n === 1 ? "braucht" : "brauchen"} dich` : total > 0 ? "Nichts zu tun" : "Kein Event";
  const more = n - TILE_VISIBLE;
  return (
    <section aria-label={label} className={`flex min-w-0 flex-col rounded-card border bg-surface px-4 py-3 ${open ? "border-primary/60" : "border-line"}`}>
      <div className="flex items-baseline gap-2">
        <h2 className="text-sm font-semibold text-muted">{label}</h2>
        <span className={`text-xl font-extrabold tabular-nums ${total ? "text-fg" : "text-subtle"}`}>{total}</span>
        <span className={`ml-auto text-xs font-semibold ${late ? "text-danger" : n ? "text-warning" : "text-subtle"}`}>{note}</span>
      </div>
      {n > 0 && (
        <ul className="mt-1.5 divide-y divide-line border-t border-line">
          {needs.slice(0, TILE_VISIBLE).map(({ ev, tasks }) => (
            <li key={ev.id} className="py-2">
              <Link href={`/events/verwalten/${ev.id}`} className="block truncate text-sm font-bold text-fg hover:text-primary-fg">{ev.title}</Link>
              {tasks.map((t) => (
                <Link key={t.kind} href={t.href} className={`block py-0.5 text-xs font-semibold hover:underline max-lg:py-1.5 ${t.late ? "text-danger" : "text-warning"}`}>{t.label}</Link>
              ))}
            </li>
          ))}
        </ul>
      )}
      {more > 0 && <p className="text-xs text-subtle">und {more} {more === 1 ? "weiteres" : "weitere"}</p>}
      {total > 0 && (
        <button type="button" onClick={onToggle} aria-expanded={open} aria-controls="eventliste"
          className="mt-auto inline-flex min-h-9 items-center gap-1 self-start pt-1 text-xs font-semibold text-primary-fg hover:text-fg">
          {open ? "Einklappen" : "Alle anzeigen"} <ChevronDown className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      )}
    </section>
  );
}

/** Freigeben und Ablehnen mit den wichtigsten Angaben (Event-Zeile und Reihe) */
function ApprovalActions({ a, busy, onApprove }: { a: ManageApproval; busy: boolean; onApprove: () => void }) {
  return (
    <div className="flex basis-full flex-wrap items-center gap-2">
      <span className="flex basis-full flex-wrap gap-1">
        <Tag>von {a.by}</Tag>
        {a.facts.map((f) => <Tag key={f}>{f}</Tag>)}
      </span>
      <button type="button" onClick={onApprove} disabled={busy} className={buttonClasses("primary", "sm")}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Freigeben
      </button>
      <RejectControl kind={a.kind} id={a.id} compact />
    </div>
  );
}

/** Zeile der Eventliste: Punkt (rot überfällig, gelb zu tun), Titel, Aufgaben, Phase und Knöpfe */
function ManageLine({ row, now, approval, approving, onApprove }: {
  row: ManageRow; now: Date; approval?: ManageApproval; approving: boolean; onApprove: (a: ManageApproval) => void;
}) {
  const { ev, phase, tasks, late } = row;
  const color = ev.series ? resolveSeriesColor(ev.series.icon) : null;
  const buttons = tasks.filter((t) => t.kind !== "approval");
  const tags = (
    <>
      <EventTags ev={approval ? { ...ev, approvalStatus: "approved" } : ev} status={phase === "signup" && statusText(ev, now) === "Voll" ? "Voll" : "Anmeldung offen"} />
      <Tag>{PHASES.find((p) => p.key === phase)!.label}</Tag>
    </>
  );
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
      <span aria-hidden className={`size-2 shrink-0 rounded-full ${late ? "bg-danger" : tasks.length ? "bg-warning" : "bg-line-strong"}`} />
      <Link href={`/events/verwalten/${ev.id}`} className="group min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-1.5">
          {color && <span className="h-3.5 w-1 shrink-0 rounded-full" style={{ background: color }} />}
          <span className="truncate text-sm font-bold text-fg group-hover:text-primary-fg">{ev.title}</span>
        </span>
        {tasks.map((t) => (
          <span key={t.kind} className={`block text-xs font-semibold ${t.late ? "text-danger" : "text-warning"}`}>
            {t.label}{t.since && ` · ${since(t.since, now)}`}
          </span>
        ))}
        <span className="block truncate text-xs text-subtle">
          {whenText(row, now)} · {ev.series ? `${ev.series.name}, Termin ${ev.series.index} von ${ev.series.total}` : ev.game ?? "Kein Spiel festgelegt"}
          {ev.createdBy && !approval && ` · von ${ev.createdBy}`}
        </span>
        <span className="mt-1 flex flex-wrap gap-1 sm:hidden">{tags}</span>
      </Link>
      <span className="hidden items-center gap-1 sm:flex">{tags}</span>
      <span className="flex shrink-0 items-center sm:order-1">
        <Link href={`/events/verwalten/${ev.id}`} aria-label={`${ev.title} bearbeiten`} className={`${ICON_BTN} max-sm:hidden`}><Edit2 className="size-4" /></Link>
        <RowMenu ev={ev} />
      </span>
      {buttons.length > 0 && (
        <span className="flex flex-wrap gap-2 max-sm:basis-full max-sm:pl-5">
          {buttons.map((t) => <Link key={t.kind} href={t.href} className={buttonClasses(t.late ? "primary" : "secondary", "sm")}>{t.button}</Link>)}
        </span>
      )}
      {approval && <div className="order-2 basis-full pl-5"><ApprovalActions a={approval} busy={approving} onApprove={() => onApprove(approval)} /></div>}
    </li>
  );
}

/**
 * Events → Verwalten: Kopf (Anlegen, Ansichten), Kacheln je Phase (Anmeldung, Läuft, Umfrage, Abschluss)
 * mit den Events, die etwas brauchen, eine ausklappbare Liste aller Events (Aufgaben zuerst), Eventreihen mit Freigabe und
 * Saisonabschluss (Klick filtert die Liste) und Beendete — mit gemeinsamer Suche.
 * Logik in lib/event-manage.ts.
 */
export default function ManageClient({ isStaff, nowIso, events, series, approvals, pastLimit, createActions, views, limits, notice = null }: {
  /** Hinweis oben, z.B. Reihen, deren Ablaufart noch festgelegt werden muss */
  notice?: ReactNode;
  isStaff: boolean; nowIso: string; events: ManageEventDTO[]; series: ManageSeriesDTO[]; approvals: ManageApproval[];
  /** gesetzt, wenn bei Beendeten nur die letzten N geladen sind */
  pastLimit: number | null;
  /** Knöpfe "Neues Event" / "Neue Eventreihe" (auch in der Leer-Ansicht) */
  createActions: ReactNode;
  /** Mods: Ansichten mit Anzahl offener Events */
  views: ManageView[] | null;
  /** Mitglieder: Limit-Karte */
  limits: ReactNode;
}) {
  const router = useRouter();
  const now = new Date(nowIso);
  const [query, setQuery] = useState("");
  const [pastOpen, setPastOpen] = useState(false);
  const [showAllPast, setShowAllPast] = useState(false);
  const [approving, setApproving] = useState<string | null>(null);
  // Filter der Liste nach Reihe und Phase ("" = alles) — gesetzt per Klick auf Reihe bzw. Kachel
  const [seriesFilter, setSeriesFilter] = useState("");
  const [phase, setPhase] = useState<ManagePhase | "">("");
  // Liste aller Events: zu, bis man sie öffnet, filtert oder sucht
  const [listOpen, setListOpen] = useState(false);
  const [showAllQuiet, setShowAllQuiet] = useState(false);
  // Abgeschlossene Saisons stehen eingeklappt unter den laufenden Reihen
  const [showArchived, setShowArchived] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const all: ManageEvent[] = events.map((e) => ({ ...e, startAt: new Date(e.startAt), endAt: e.endAt ? new Date(e.endAt) : null, reportUntil: e.reportUntil ? new Date(e.reportUntil) : null, autoCompleteAt: e.autoCompleteAt ? new Date(e.autoCompleteAt) : null, pollEndsAt: e.pollEndsAt ? new Date(e.pollEndsAt) : null, openRequests: e.openRequests ? { ...e.openRequests, since: new Date(e.openRequests.since) } : null }));
  const q = query.trim().toLowerCase();
  const found = all.filter((e) => matchesQuery(e, query));
  // Freigaben (nur Mods): am Event bzw. an der Reihe
  const approvalFor = (kind: ManageApproval["kind"], id: string) => approvals.find((a) => a.kind === kind && a.id === id);
  const groups = groupManageEvents(found, now, new Set(approvals.filter((a) => a.kind === "events").map((a) => a.id)));
  const seriesShown = series.filter((s) => !q || s.name.toLowerCase().includes(q) || (s.createdBy ?? "").toLowerCase().includes(q));
  // Saisonabschluss (Endwertung, Auszahlung) machen nur Mods — Mitglieder sehen den Stand in der Reihen-Liste
  const seriesNeeds = (s: ManageSeriesDTO) => (isStaff && s.seasonDone) || !!approvalFor("series", s.id);
  const seriesOpen = seriesShown.filter(seriesNeeds).length;
  const attentionCount = groups.rows.filter((r) => r.tasks.length > 0).length + seriesOpen;
  const filterSeries = series.find((s) => s.id === seriesFilter) ?? null;
  const inSeries = groups.rows.filter((r) => !filterSeries || r.ev.series?.id === filterSeries.id);
  const counts = phaseCounts(inSeries);
  const rows = inSeries.filter((r) => !phase || r.phase === phase);
  const needRows = rows.filter((r) => r.tasks.length > 0);
  const quietRows = rows.filter((r) => r.tasks.length === 0);
  const quietShown = showAllQuiet || q || phase ? quietRows : quietRows.slice(0, QUIET_VISIBLE);
  const listShown = listOpen || !!phase || !!filterSeries || !!q;
  const pastShown = showAllPast || q ? groups.past : groups.past.slice(0, PAST_VISIBLE);

  async function approve(a: ManageApproval) {
    setApproving(a.id);
    try {
      const res = await fetch(`/api/admin/${a.kind}/${a.id}/approve`, { method: "POST" });
      if (res.ok) { toast.success("Freigegeben, Discord-Post und Push gehen raus"); router.refresh(); }
      else toast.error("Freigabe hat nicht geklappt");
    } finally {
      setApproving(null);
    }
  }

  function toggleList() {
    if (listShown) { setListOpen(false); setPhase(""); setSeriesFilter(""); }
    else setListOpen(true);
  }

  function pickPhase(p: ManagePhase) {
    if (phase === p) { setPhase(""); setListOpen(false); return; }
    setPhase(p);
    // Erst nach dem Aufklappen hat die Liste ihre Höhe
    requestAnimationFrame(() => listRef.current?.scrollIntoView({
      behavior: "smooth", block: window.matchMedia("(max-width: 1023px)").matches ? "start" : "nearest",
    }));
  }

  function pickSeries(id: string) {
    const next = seriesFilter === id ? "" : id;
    setSeriesFilter(next);
    // Auf dem Handy steht die Liste über den Reihen — dorthin scrollen, damit man das Ergebnis sieht
    if (next && window.matchMedia("(max-width: 1023px)").matches) {
      listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  const empty = all.length === 0 && series.length === 0 && approvals.length === 0;
  const summary = [
    attentionCount > 0 ? `${attentionCount} ${attentionCount === 1 ? "braucht" : "brauchen"} dich` : "Nichts offen",
    `${groups.rows.length} ${groups.rows.length === 1 ? "Event" : "Events"}`,
    series.length > 0 ? `${series.filter((s) => !s.archived).length} ${series.filter((s) => !s.archived).length === 1 ? "Reihe" : "Reihen"}` : null,
  ].filter(Boolean).join(" · ");

  return (
    <div className="space-y-5">
      {/* ── Kopf: Titel, Stand, Anlegen; Mods: Ansichten ── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-xl font-extrabold tracking-tight text-fg">Events verwalten</h2>
          {!empty && <p className="mt-0.5 text-sm text-muted">{summary}</p>}
          {seriesOpen > 0 && (
            <a href="#reihen" className="text-sm font-semibold text-warning hover:text-fg lg:hidden">{seriesOpen === 1 ? "1 Reihe braucht dich" : `${seriesOpen} Reihen brauchen dich`}</a>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">{createActions}</div>
      </div>

      {notice}
      {limits}

      {(views || !empty) && (
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          {views && (
            <nav aria-label="Ansicht" className="flex gap-1.5 overflow-x-auto scrollbar-none">
              {views.map((v) => (
                <Link key={v.key} href={v.href} aria-current={v.active ? "true" : undefined}
                  className={`shrink-0 inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors ${
                    v.active ? "border-primary/40 bg-primary-soft text-primary-fg" : "border-line bg-surface text-muted hover:border-line-strong hover:bg-surface-2 hover:text-fg"
                  }`}>
                  {v.label}
                  <span className={`text-xs tabular-nums ${v.active ? "text-primary-fg/80" : "text-subtle"}`}>{v.count}</span>
                </Link>
              ))}
            </nav>
          )}
          {!empty && (
            <div className="relative w-full sm:ml-auto sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-subtle" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Titel, Spiel, Reihe oder Person"
                aria-label="Events durchsuchen" className={`${FIELD_CLASSES} min-h-10 pl-9`} />
            </div>
          )}
        </div>
      )}

      {empty && (
        <Card className="flex flex-col items-center gap-3 py-10 text-center">
          <span className={`${ICON_TILE} bg-primary-soft text-primary-fg`}><Glyph name="calendar" className="size-5" /></span>
          <div>
            <p className="text-base font-extrabold text-fg">{isStaff ? "In dieser Ansicht gibt es keine Events" : "Du hast noch kein Event angelegt"}</p>
            <p className="mt-1 text-sm text-muted">Leg ein Event oder eine Eventreihe an. Danach bearbeitest und schließt du es hier ab.</p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">{createActions}</div>
        </Card>
      )}

      {/* ── Phasen ── */}
      {!empty && (
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {PHASES.map((p) => (
            <PhaseTile key={p.key} label={p.label} count={counts[p.key]} open={phase === p.key} onToggle={() => pickPhase(p.key)}
              needs={inSeries.filter((r) => r.phase === p.key && r.tasks.length > 0)} />
          ))}
        </div>
      )}

      {/* ── Eventliste und Reihen — große Bildschirme nebeneinander, am Handy die Liste zuerst ── */}
      {!empty && (
        <div className={`grid gap-5 items-start ${seriesShown.length > 0 ? "lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]" : ""}`}>
          <div ref={listRef} id="eventliste" className={`min-w-0 scroll-mt-36 ${seriesShown.length > 0 ? "lg:col-start-2" : ""}`}>
            <Section title={phase ? PHASES.find((p) => p.key === phase)!.label : "Alle Events"} count={rows.length}
              extra={
                <span className="ml-auto flex flex-wrap items-center gap-1.5">
                  {filterSeries && (
                    <button type="button" onClick={() => setSeriesFilter("")} className={FILTER_CHIP}>Nur {filterSeries.name} <X className="size-3.5" /></button>
                  )}
                  {phase && <button type="button" onClick={() => { setPhase(""); setListOpen(true); }} className={FILTER_CHIP}>Alle Phasen <X className="size-3.5" /></button>}
                  {!q && (
                    <button type="button" onClick={toggleList} aria-expanded={listShown}
                      className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-primary-fg hover:text-fg">
                      {listShown ? "Einklappen" : "Alle anzeigen"} <ChevronDown className={`size-3.5 transition-transform ${listShown ? "rotate-180" : ""}`} />
                    </button>
                  )}
                </span>
              }>
              {!listShown ? null : rows.length === 0 ? (
                <p className="mt-2 text-sm text-muted">
                  {q ? "Kein laufendes oder geplantes Event gefunden." : phase ? "In dieser Phase ist gerade kein Event." : filterSeries ? "Für diese Reihe ist kein Termin geplant." : "Kein Event geplant."}
                </p>
              ) : (
                <ul className="mt-1 divide-y divide-line">
                  {[...needRows, ...quietShown].map((row) => {
                    const a = approvalFor("events", row.ev.id);
                    return <ManageLine key={row.ev.id} row={row} now={now} approval={a} approving={approving === row.ev.id} onApprove={approve} />;
                  })}
                </ul>
              )}
              {listShown && quietShown.length < quietRows.length && (
                <button type="button" onClick={() => setShowAllQuiet(true)} className="mt-2 text-sm font-semibold text-primary-fg hover:text-fg">
                  {quietRows.length - quietShown.length} weitere anzeigen
                </button>
              )}
            </Section>
          </div>

          {seriesShown.length > 0 && (
            <Section title="Eventreihen" count={seriesShown.length} id="reihen" className="scroll-mt-36 lg:sticky lg:top-[5.5rem] lg:col-start-1 lg:row-start-1"
              extra={<span className="ml-auto text-xs text-subtle">{seriesOpen > 0 ? <span className="font-semibold text-warning">{seriesOpen} {seriesOpen === 1 ? "braucht" : "brauchen"} dich</span> : "Klick filtert die Termine"}</span>}>
              {(() => {
                const row = (s: ManageSeriesDTO) => {
                  const color = resolveSeriesColor(s.icon);
                  const pct = s.total > 0 ? Math.round((s.played / s.total) * 100) : 0;
                  const on = seriesFilter === s.id;
                  // Rechts in der Zeile: der nächste Termin oder, was als Nächstes ansteht
                  const side = s.archived ? `${s.total} Termine`
                    : s.seasonDone ? (isStaff ? "Endwertung offen" : "Saison gespielt")
                    : s.next ? formatBerlinDate(s.next, { weekday: "short", day: "numeric", month: "numeric" })
                    : s.total > 0 ? "kein Termin" : "noch leer";
                  const approval = approvalFor("series", s.id);
                  return (
                    <li key={s.id} className={`flex flex-wrap items-center gap-1 rounded-control border transition-colors ${
                      on ? "border-primary/40 bg-primary-soft" : "border-transparent hover:bg-surface-2"
                    }`}>
                      <button type="button" onClick={() => pickSeries(s.id)} aria-pressed={on}
                        className="flex min-w-0 flex-1 items-center gap-2.5 px-2 py-1.5 text-left">
                        <SeriesIcon name={s.icon} className="size-4 shrink-0" />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline gap-2 min-w-0">
                            <span className={`truncate text-sm font-bold ${on ? "text-primary-fg" : "text-fg"}`}>{s.name}</span>
                            <span className={`ml-auto shrink-0 text-xs tabular-nums ${s.seasonDone && isStaff ? "font-semibold text-warning" : "text-subtle"}`}>{side}</span>
                          </span>
                          {!s.archived && s.total > 0 && (
                            <span className="mt-1 block h-1 w-full rounded-full bg-surface-3 overflow-hidden" aria-label={`${s.played} von ${s.total} gespielt`}>
                              <span className="block h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
                            </span>
                          )}
                          {/* Tags nur bei Handlungsbedarf */}
                          {((s.awaitingApproval && !approval) || s.rejected) && (
                            <span className="mt-1 flex flex-wrap gap-1">
                              {s.awaitingApproval && !approval && <Tag tone="amber">Freigabe offen</Tag>}
                              {s.rejected && <Tag tone="rose">Abgelehnt</Tag>}
                            </span>
                          )}
                        </span>
                      </button>
                      <Link href={`/events/verwalten/reihen/${s.id}`} aria-label={`${s.name} bearbeiten`} className={`${ICON_BTN} mr-1`}>
                        <Edit2 className="size-4" />
                      </Link>
                      {seriesNeeds(s) && (
                        <div className="flex basis-full flex-col items-start gap-2 px-2 pb-2">
                          {approval && (
                            <>
                              <span className="text-xs font-semibold text-warning">Wartet auf Freigabe · {since(approval.since, now)}</span>
                              <ApprovalActions a={approval} busy={approving === s.id} onApprove={() => approve(approval)} />
                            </>
                          )}
                          {isStaff && s.seasonDone && <Link href={`/events/verwalten/reihen/${s.id}/complete`} className={buttonClasses("secondary", "sm")}>Saison abschließen</Link>}
                        </div>
                      )}
                    </li>
                  );
                };
                const running = seriesShown.filter((s) => !s.archived);
                const archived = seriesShown.filter((s) => s.archived);
                // Bei einer Suche alles zeigen, sonst die abgeschlossenen eingeklappt
                const archivedOpen = showArchived || !!q || archived.some((s) => s.id === seriesFilter);
                return (
                  <>
                    <ul className="mt-2 space-y-0.5">{running.map(row)}</ul>
                    {running.length === 0 && <p className="mt-2 text-sm text-muted">Keine laufende Reihe.</p>}
                    {archived.length > 0 && (
                      <>
                        <button type="button" onClick={() => setShowArchived((v) => !v)} aria-expanded={archivedOpen}
                          className="mt-2 flex w-full items-center gap-1.5 px-2 py-1 text-left text-xs font-semibold text-subtle hover:text-fg">
                          <ChevronDown className={`size-3.5 transition-transform ${archivedOpen ? "rotate-180" : ""}`} />
                          {archived.length} {archived.length === 1 ? "abgeschlossene Reihe" : "abgeschlossene Reihen"}
                        </button>
                        {archivedOpen && <ul className="mt-1 space-y-0.5 opacity-80">{archived.map(row)}</ul>}
                      </>
                    )}
                  </>
                );
              })()}
            </Section>
          )}

        </div>
      )}

      {/* ── Beendet ── */}
      {groups.past.length > 0 && (
        <Card aria-label="Beendet">
          <button type="button" onClick={() => setPastOpen((o) => !o)} aria-expanded={pastOpen || !!q}
            className="flex w-full items-center gap-2 text-left">
            <span className="text-base font-extrabold text-fg">Beendet</span>
            <span className="rounded-full bg-surface-3 px-2 text-xs font-bold leading-5 tabular-nums text-muted">{groups.past.length}</span>
            {pastLimit && !q && <span className="text-xs text-subtle">letzte {pastLimit}</span>}
            {groups.past.some(resultsMissing) && <Tag tone="amber">Ergebnisse fehlen</Tag>}
            <ChevronDown className={`ml-auto size-4 text-subtle transition-transform ${pastOpen || q ? "rotate-180" : ""}`} />
          </button>
          {(pastOpen || !!q) && (
            <>
              <ul className="mt-1 divide-y divide-line">
                {pastShown.map((ev) => (
                  <EventLine key={ev.id} ev={ev} now={now}
                    right={
                      <span className="flex shrink-0 items-center gap-1">
                        {resultsMissing(ev) && <Link href={`/events/verwalten/${ev.id}/complete`} className={buttonClasses("secondary", "sm")}>Ergebnisse</Link>}
                        <RowMenu ev={ev} />
                      </span>
                    } />
                ))}
              </ul>
              {!showAllPast && !q && groups.past.length > PAST_VISIBLE && (
                <button type="button" onClick={() => setShowAllPast(true)} className="mt-2 text-sm font-semibold text-primary-fg hover:text-fg">
                  Alle {groups.past.length} anzeigen
                </button>
              )}
            </>
          )}
        </Card>
      )}
    </div>
  );
}
