"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CalendarPlus } from "@/components/icons";
import { ChevronLeft, ChevronRight } from "@/components/icons";
import { Repeat } from "@/components/icons";
import { RefreshCw, Save, Coins, ExternalLink, Archive, Vote, Trash2, EyeOff, Clock, Lock, CalendarClock, Settings, ChevronDown } from "@/components/icons";
import { toast } from "sonner";
import RankPointsIcon from "@/components/RankPointsIcon";
import SeriesIcon from "@/components/SeriesIcon";
import { formatBerlinDate } from "@/lib/time";
import { isNotHeld } from "@/lib/event-completion";
import { inputCls, SETTINGS_TABS, NOT_ACTIVE_STATUSES, needsAttention, eventDot, STATUS_CONFIG, EventHiddenToggle, type SeriesEvent, type SeriesDetailProps } from "./series-shared";
import { Podium } from "@/components/ui/Podium";
import { useSeriesDetail } from "./useSeriesDetail";
import PastSeasons from "./PastSeasons";
import SeriesTabGeneral from "./SeriesTabGeneral";
import EventSongCard from "@/components/events/EventSongCard";
import OverlayLookCard from "@/components/overlay/OverlayLookCard";
import SeriesTabSchedule from "./SeriesTabSchedule";
import SeriesTabScoring from "./SeriesTabScoring";
import SeriesTabExtras from "./SeriesTabExtras";

const BTN = "flex items-center gap-1.5 text-xs rounded-control border px-3 py-1.5 transition-all whitespace-nowrap shrink-0 max-lg:min-h-10";
const BTN_QUIET = `${BTN} text-subtle hover:text-fg/90 border-line hover:border-line-strong`;

/** "⋯"-Menü für seltene Schritte (nächste Saison vorbereiten, vorzeitig abschließen) */
function MoreMenu({ items }: { items: { href: string; label: string; icon: React.ReactNode }[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  if (items.length === 0) return null;
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(o => !o)} aria-label="Weitere Aktionen" aria-expanded={open}
        className={`${BTN_QUIET} px-2.5`}>⋯</button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-30 mt-1 w-56 overflow-hidden rounded-control border border-line-strong bg-surface-2 shadow-xl">
          {items.map((it, i) => (
            <Link key={it.href} role="menuitem" href={it.href}
              className={`flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-fg hover:bg-line ${i > 0 ? "border-t border-line" : ""}`}>
              {it.icon} {it.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

/** Kurzes Datum: "Sa 14.12. · 20:00", das Jahr nur, wenn es nicht das aktuelle ist */
function termDate(d: string | Date, thisYear: string): string {
  const sameYear = formatBerlinDate(d, { year: "numeric" }) === thisYear;
  const day = formatBerlinDate(d, { weekday: "short", day: "numeric", month: "numeric", ...(sameYear ? {} : { year: "numeric" }) });
  return `${day} · ${formatBerlinDate(d, { hour: "2-digit", minute: "2-digit" })}`;
}

/** Verwaltung einer Eventreihe: Kopf, Einstellungs-Reiter, Termine. Zustand und Aktionen in
 *  ./useSeriesDetail.tsx, die Reiter in ./SeriesTab*.tsx, gemeinsame Bausteine in ./series-shared.tsx. */
export default function SeriesDetailClient(props: SeriesDetailProps) {
  const ctx = useSeriesDetail(props);
  const { series, hasActiveSibling, isModerator, canUndoCompletion, isArchived, undoConfirm, setUndoConfirm, undoing, saving, activeSettingsTab, setActiveSettingsTab, settingsOpen, setSettingsOpen, generatingNext, showGenerateModal, setShowGenerateModal, generateDateStr, setGenerateDateStr, generateEndStr, setGenerateEndStr, deleteConfirm, setDeleteConfirm, deleting, deleteRevertCoins, setDeleteRevertCoins, deleteRevertRankPoints, setDeleteRevertRankPoints, name, description, icon, seriesColor, scheduleMode, schedule, hidden, registrationLocked, sortedSeriesEvents, saveSettings, openGenerateModal, generateNextEvent, undoCompletion, deleteSeries, ConfirmDialogElement, settingsDirty, discardSettings, confirm } = ctx;
  // Mitglieder dürfen ihre Reihe löschen, solange kein Termin abgeschlossen ist (api/admin/series/[id])
  // (12) Übersicht: Fortschritt, nächster Termin, offene Abschlüsse, Top 3
  const evs = series.events as (SeriesEvent & { startAt: string | Date; status: string })[];
  // "Fand nicht statt" (lib/event-completion.ts) zählt nicht als gespielt
  const doneCount = evs.filter(e => e.status === "finished" && !isNotHeld(e.completionData)).length;
  const [nowMs] = useState(() => Date.now());
  const nextEv = [...evs].filter(e => e.status !== "finished" && new Date(e.startAt).getTime() > nowMs)
    .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime())[0] ?? null;
  const attentionCount = evs.filter(e => needsAttention(e)).length;
  const top3 = props.top3 ?? [];
  const isPlanned = series.status === "planned";
  const { seasonLink, seasonEndsAt } = props;
  // Saisonende in Sicht (letzter Termin in ≤ 30 Tagen oder schon vorbei): Vorbereiten hervorheben
  const seasonEndingSoon = !!seasonEndsAt && new Date(seasonEndsAt).getTime() - nowMs < 30 * 24 * 60 * 60 * 1000;
  const [starting, setStarting] = useState(false);
  async function startPlannedNow() {
    if (!(await confirm({
      title: "Saison jetzt starten",
      description: `„${series.name}“ wird zur laufenden Saison: Ihre Termine entstehen und werden angekündigt (Discord, Push).`,
      confirmLabel: "Jetzt starten",
    }))) return;
    setStarting(true);
    const res = await fetch(`/api/admin/series/${series.id}/start`, { method: "POST" });
    setStarting(false);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { toast.error(data.error ?? "Start fehlgeschlagen"); return; }
    toast.success(`Saison gestartet${data.eventsCreated > 0 ? ` – ${data.eventsCreated} Termin${data.eventsCreated === 1 ? "" : "e"} angelegt` : ""}`);
    ctx.router.refresh();
  }
  // Saison zu Ende gespielt (alle Termine durch oder letzter Termin vorbei): dann ist "Reihe abschließen" der nächste Schritt
  const seasonDue = (evs.length > 0 && evs.every(e => NOT_ACTIVE_STATUSES.includes(e.status)))
    || (!!seasonEndsAt && new Date(seasonEndsAt).getTime() < nowMs);
  const canComplete = isModerator && series.status === "active";
  const menuItems = [
    ...(canComplete && !seasonLink?.planned && !seasonEndingSoon
      ? [{ href: `/events/verwalten/reihen/${series.id}/new-season`, label: "Nächste Saison vorbereiten", icon: <Repeat className="w-3.5 h-3.5 text-subtle" /> }] : []),
    ...(canComplete && !seasonDue
      ? [{ href: `/events/verwalten/reihen/${series.id}/complete`, label: "Reihe vorzeitig abschließen", icon: <Archive className="w-3.5 h-3.5 text-subtle" /> }] : []),
  ];
  const thisYear = formatBerlinDate(new Date(nowMs), { year: "numeric" });
  const openEvents = sortedSeriesEvents.filter(e => e.status !== "finished");
  const doneEvents = sortedSeriesEvents.filter(e => e.status === "finished");
  const [showDone, setShowDone] = useState(false);
  const statusTags = [
    isPlanned && "Vorbereitet · noch nicht gestartet",
    !isPlanned && hidden && "Ausgeblendet",
    !isPlanned && registrationLocked && "Anmeldung gesperrt",
  ].filter(Boolean) as string[];

  const eventRow = (ev: SeriesEvent, first: boolean) => {
    const st = STATUS_CONFIG[ev.status] ?? { label: ev.status, cls: "text-subtle" };
    const isFinished = ev.status === "finished";
    const notHeld = isNotHeld(ev.completionData);
    const attention = needsAttention(ev);
    const dot = eventDot(ev, !!attention);
    return (
      <div key={ev.id}
        className={`flex items-center gap-3 px-4 py-2.5 hover:bg-surface-2 transition-colors ${first ? "" : "border-t border-line"} ${
          isFinished || ev.hidden ? "opacity-70 hover:opacity-100" : ""}`}>
        <span className={`size-2.5 shrink-0 rounded-full ${dot.cls}`} title={dot.label} aria-label={dot.label} />
        <Link href={`/events/verwalten/${ev.id}`} className="flex-1 min-w-0 group">
          <p className="text-sm text-fg truncate group-hover:text-primary-fg">
            {ev.slotIndex != null && scheduleMode && (
              <span className="mr-1.5 text-xs font-semibold text-primary-fg">{scheduleMode === "runden" ? "Runde" : "Termin"} {ev.slotIndex + 1}</span>
            )}
            {ev.title}
          </p>
          <p className="text-xs text-subtle truncate">
            {termDate(ev.startAt, thisYear)} · {ev._count.registrations}{ev.maxPlayers ? `/${ev.maxPlayers}` : ""} Spieler
            {ev.hidden && <span className="ml-1.5 inline-flex items-center gap-1 text-amber-500"><EyeOff className="w-2.5 h-2.5" /> ausgeblendet</span>}
          </p>
        </Link>
        {attention ? (
          <Link href={attention.href} title={attention.label}
            className="flex items-center gap-1 text-xs font-semibold text-amber-400 bg-amber-500/10 border border-warning/30 rounded px-1.5 py-0.5 shrink-0 hover:bg-amber-500/20">
            <Clock className="w-2.5 h-2.5" /> {attention.label}
          </Link>
        ) : notHeld ? (
          <span className="text-xs px-2 py-0.5 rounded-full border border-dashed border-line-strong text-subtle shrink-0">Fand nicht statt</span>
        ) : !isFinished && (
          <span className={`text-xs px-2 py-0.5 rounded-full border shrink-0 ${st.cls}`}>{st.label}</span>
        )}
        <EventHiddenToggle id={ev.id} hidden={ev.hidden} />
      </div>
    );
  };

  const memberCanDelete = !isModerator && series.status === "active"
    && !(series.events as { status: string }[]).some(e => e.status === "finished" || e.status === "umfrage");

  return (
    <div className="space-y-4">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-subtle">
        <Link href="/events/verwalten" className="flex items-center gap-1 hover:text-fg/90 transition-colors">
          <ChevronLeft className="w-4 h-4" /> Eventreihen
        </Link>
        <span>/</span>
        <span className="text-fg/90">{series.name}</span>
      </div>

      {/* Neue-Saison-Hinweis (archiviert, aber noch keine aktive Folgesaison) */}
      {series.status === "archived" && !hasActiveSibling && (
        <div className="flex items-center gap-3 rounded-control px-4 py-3 border border-primary/20 bg-primary/[0.06]">
          <Repeat className="w-4 h-4 text-primary shrink-0" />
          <p className="flex-1 text-sm text-primary-fg">
            Diese Saison ist archiviert, es wurde aber noch keine neue Saison gestartet.
            {!isModerator && " Eine neue Saison richtet ein Mod ein."}
          </p>
          {isModerator && (
            <Link
              href={`/events/verwalten/reihen/${series.id}/new-season`}
              className="shrink-0 flex items-center gap-1.5 text-xs font-medium text-primary-fg hover:text-primary-fg border border-primary/30 hover:border-primary/50 rounded-control px-3 py-1.5 transition-all max-lg:min-h-10"
            >
              Neue Saison einrichten <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      )}

      {/* Vorbereitete Folgesaison (lib/series-planned-season.ts): startet mit dem Abschluss der laufenden */}
      {isPlanned && (
        <div className="flex items-center gap-3 rounded-control px-4 py-3 border border-primary/30 bg-primary/[0.06] flex-wrap">
          <CalendarClock className="w-4 h-4 text-primary shrink-0" />
          <p className="flex-1 min-w-[14rem] text-sm text-primary-fg">
            {seasonLink?.running ? (
              <>Diese Saison ist vorbereitet und startet automatisch, sobald du „{seasonLink.running.name}“ abschließt.
              Bis dahin hat sie keine Termine und ist nicht öffentlich sichtbar — alle Einstellungen, auch die Terminplanung, kannst du hier noch ändern.</>
            ) : (
              <>Diese Saison ist vorbereitet, aber es läuft keine Saison mehr, mit deren Abschluss sie starten könnte.</>
            )}
          </p>
          {seasonLink?.running ? (
            <Link href={`/events/verwalten/reihen/${seasonLink.running.id}`}
              className="shrink-0 flex items-center gap-1.5 text-xs font-medium text-primary-fg border border-primary/30 hover:border-primary/50 rounded-control px-3 py-1.5 transition-all max-lg:min-h-10">
              Zur laufenden Saison <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          ) : isModerator && (
            <button type="button" onClick={startPlannedNow} disabled={starting}
              className="shrink-0 text-xs font-semibold px-3 py-1.5 rounded-control bg-primary hover:bg-primary-hover text-primary-ink disabled:opacity-50 max-lg:min-h-10">
              {starting ? "Startet…" : "Jetzt starten"}
            </button>
          )}
        </div>
      )}

      {/* Laufende Saison: nächste Saison vorbereiten bzw. zur vorbereiteten */}
      {series.status === "active" && isModerator && (seasonLink?.planned || seasonEndingSoon) && (
        <div className="flex items-center gap-3 rounded-control px-4 py-3 border border-primary/20 bg-primary/[0.06] flex-wrap">
          <Repeat className="w-4 h-4 text-primary shrink-0" />
          <p className="flex-1 min-w-[14rem] text-sm text-primary-fg">
            {seasonLink?.planned
              ? <>Die nächste Saison „{seasonLink.planned.name}“ ist vorbereitet und startet mit dem Abschluss dieser Saison.</>
              : <>Das Ende dieser Saison naht{seasonEndsAt ? ` (letzter Termin am ${formatBerlinDate(seasonEndsAt, { day: "2-digit", month: "2-digit", year: "numeric" })})` : ""}. Bereite die nächste Saison schon jetzt vor — sie startet automatisch mit dem Abschluss.</>}
          </p>
          <Link href={seasonLink?.planned ? `/events/verwalten/reihen/${seasonLink.planned.id}` : `/events/verwalten/reihen/${series.id}/new-season`}
            className="shrink-0 flex items-center gap-1.5 text-xs font-medium text-primary-fg border border-primary/30 hover:border-primary/50 rounded-control px-3 py-1.5 transition-all max-lg:min-h-10">
            {seasonLink?.planned ? "Vorbereitete Saison bearbeiten" : "Nächste Saison vorbereiten"} <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Alte Planung: Ablaufart noch nicht festgelegt — bis dahin keine automatischen Termine */}
      {(series.status === "active" || isPlanned) && !scheduleMode && (
        <div className="flex items-center gap-3 rounded-control px-4 py-3 border border-warning/40 bg-warning-soft">
          <Clock className="w-4 h-4 text-warning shrink-0" />
          <p className="flex-1 text-sm text-fg/90">
            Lege fest, ob diese Reihe eine Eventreihe (feste Termine) oder eine Challenge-Reihe (lückenlose Runden) ist.
            Bis dahin entstehen keine neuen Termine automatisch.
          </p>
          <button type="button" onClick={() => setActiveSettingsTab("schedule")}
            className="shrink-0 text-xs font-semibold px-3 py-1.5 rounded-control bg-primary hover:bg-primary-hover text-primary-ink max-lg:min-h-10">
            Ablaufart festlegen
          </button>
        </div>
      )}

      {/* Header: Name, nur abweichender Status; rechts Einstellungen, Ansehen und der eine Schritt, der gerade dran ist */}
      <div className="relative flex items-start justify-between gap-4 flex-wrap pl-4">
        <div className="absolute left-0 top-0.5 bottom-0.5 w-1 rounded-r-full" style={{ background: seriesColor }} />
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-control flex items-center justify-center shrink-0 mt-0.5"
            style={{ background: `${seriesColor}1a`, border: `1px solid ${seriesColor}40` }}>
            <SeriesIcon name={icon} className="w-5 h-5" />
          </div>
          <div className="space-y-1 min-w-0">
            {/* Name, Beschreibung und Regeln bearbeitest du in den Einstellungen, Reiter "Allgemein" */}
            <h1 className="text-2xl font-bold break-words" style={{ color: seriesColor }}>{name || series.name}</h1>
            {description && <p className="text-sm text-subtle">{description}</p>}
            {statusTags.length > 0 && (
              <p className="flex flex-wrap gap-1">
                {statusTags.map(t => (
                  <span key={t} className="rounded-full border border-warning/30 bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning">{t}</span>
                ))}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button type="button" onClick={() => setSettingsOpen(!settingsOpen)} aria-pressed={settingsOpen}
            className={settingsOpen ? `${BTN} text-primary-fg border-primary/40 bg-primary-soft` : BTN_QUIET}>
            {settingsOpen ? <><ChevronLeft className="w-3.5 h-3.5" /> Zur Übersicht</> : <><Settings className="w-3.5 h-3.5" /> Einstellungen</>}
          </button>
          {!isPlanned && (
            <Link href={`/events/series/${series.id}`} className={BTN_QUIET}>
              <ExternalLink className="w-3.5 h-3.5" /> Öffentlich ansehen
            </Link>
          )}
          {/* Saisonabschluss (Endwertung, Auszahlung) machen nur Mods — sichtbar, sobald er dran ist */}
          {isModerator && series.status === "archived" ? (
            <Link href={`/events/verwalten/reihen/${series.id}/complete`} className={`${BTN} text-primary-fg border-primary/35`}>
              <Vote className="w-3.5 h-3.5" /> Abschluss bearbeiten
            </Link>
          ) : canComplete && seasonDue && (
            <Link href={`/events/verwalten/reihen/${series.id}/complete`} className={`${BTN} text-amber-400 hover:text-amber-300 border-warning/30`}>
              <Archive className="w-3.5 h-3.5" /> Reihe abschließen
            </Link>
          )}
          <MoreMenu items={menuItems} />
        </div>
      </div>

      {!settingsOpen && (<>
      {/* ── Übersicht ── */}
      <section aria-label="Übersicht" className="rounded-card border border-line bg-surface shadow-card p-3 sm:p-4">
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,16rem)] md:items-end">
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <div className="rounded-control border border-line bg-surface-2 px-3 py-2">
                <span className="block text-lg font-extrabold tabular-nums text-fg">{doneCount}/{evs.length}</span>
                <span className="block text-xs font-semibold text-subtle">Termine gespielt</span>
              </div>
              <div className="rounded-control border border-line bg-surface-2 px-3 py-2">
                <span className="block truncate text-lg font-extrabold tabular-nums text-fg">
                  {nextEv ? formatBerlinDate(nextEv.startAt, { weekday: "short", day: "numeric", month: "numeric" }) : "—"}
                </span>
                <span className="block text-xs font-semibold text-subtle">{nextEv ? `Nächster · ${formatBerlinDate(nextEv.startAt, { hour: "2-digit", minute: "2-digit" })} Uhr` : "Kein Termin geplant"}</span>
              </div>
              <div className={`col-span-2 sm:col-span-1 rounded-control border px-3 py-2 ${attentionCount > 0 ? "border-warning/40 bg-warning-soft" : "border-line bg-surface-2"}`}>
                <span className={`block text-lg font-extrabold tabular-nums ${attentionCount > 0 ? "text-warning" : "text-success"}`}>{attentionCount > 0 ? attentionCount : "✓"}</span>
                <span className="block text-xs font-semibold text-subtle">{attentionCount > 0 ? (attentionCount === 1 ? "Termin braucht dich" : "Termine brauchen dich") : "Nichts offen"}</span>
              </div>
            </div>
            {evs.length > 0 && (
              <div className="h-2 overflow-hidden rounded-full bg-surface-3" aria-hidden>
                <div className="h-full rounded-full" style={{ width: `${Math.round((doneCount / evs.length) * 100)}%`, background: seriesColor }} />
              </div>
            )}
          </div>
          {top3.length === 3 && (
            <div>
              <p className="mb-1 text-xs font-bold uppercase tracking-wide text-subtle">Tabelle · Top 3</p>
              <Podium size="sm" entries={top3.map(t => ({ id: t.id, name: t.name, image: t.image, value: `${t.points.toLocaleString("de-DE")} Pkt.` }))} />
            </div>
          )}
        </div>
      </section>

      {/* ── Termine: anstehende oben, gespielte eingeklappt ── */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-fg">Termine</h2>
          {isArchived ? (
            <span className="flex items-center gap-1.5 text-xs text-subtle">
              <Lock className="w-3 h-3" /> Saison abgeschlossen — keine neuen Termine
            </span>
          ) : isPlanned ? (
            <span className="text-xs text-subtle">Termine entstehen beim Saisonstart</span>
          ) : scheduleMode === "runden" ? (
            <span className="text-xs text-subtle">Runden entstehen automatisch</span>
          ) : (
            <button
              onClick={openGenerateModal} disabled={generatingNext}
              className="flex items-center gap-1.5 text-xs text-primary-fg hover:text-fg border border-primary/40 hover:bg-primary-hover rounded-control px-3 py-1.5 transition-all disabled:opacity-50 max-lg:min-h-10"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              {generatingNext ? "Erstellt…" : schedule?.rhythm ? "Sondertermin" : "Termin hinzufügen"}
            </button>
          )}
        </div>

        {series.events.length === 0 ? (
          <div className="text-center py-8 text-subtle text-sm border border-line rounded-control">
            {isPlanned ? "Die Termine entstehen, sobald die Saison startet" : "Noch keine Termine in dieser Reihe"}
          </div>
        ) : (
          <div className="rounded-control overflow-hidden border border-line">
            {openEvents.map((ev, i) => eventRow(ev, i === 0))}
            {openEvents.length === 0 && (
              <p className="px-4 py-3 text-sm text-subtle">Kein offener Termin.</p>
            )}
            {doneEvents.length > 0 && (
              <>
                <button type="button" onClick={() => setShowDone(v => !v)} aria-expanded={showDone}
                  className="flex w-full items-center gap-2 border-t border-line bg-surface-2/50 px-4 py-2.5 text-left text-xs font-semibold text-subtle hover:text-fg">
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showDone ? "rotate-180" : ""}`} />
                  {doneEvents.length} {doneEvents.length === 1 ? "vergangener Termin" : "vergangene Termine"}
                </button>
                {showDone && doneEvents.map(ev => eventRow(ev, false))}
              </>
            )}
          </div>
        )}
      </div>
      <PastSeasons seasons={props.pastSeasons ?? []} />
      </>)}

      {settingsOpen && (<>
      {/* ── Einstellungen ── */}
      <div className="space-y-4 max-w-3xl">
        <div className="flex gap-1 border-b border-line overflow-x-auto">
          {SETTINGS_TABS.map(tab => (
            <button key={tab.key} type="button" onClick={() => setActiveSettingsTab(tab.key)}
              className={`px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
                activeSettingsTab === tab.key
                  ? "text-primary-fg border-b-2 border-primary -mb-px"
                  : "text-subtle hover:text-fg/90"
              }`}>
              {tab.label}
            </button>
          ))}
        </div>

        {activeSettingsTab === "general" && <SeriesTabGeneral ctx={ctx} />}
        {activeSettingsTab === "schedule" && <SeriesTabSchedule ctx={ctx} />}
        {activeSettingsTab === "scoring" && <SeriesTabScoring ctx={ctx} />}
        {activeSettingsTab === "extras" && <SeriesTabExtras ctx={ctx} />}
        {activeSettingsTab === "overlay" && <div className="space-y-4"><EventSongCard seriesId={series.id} /><OverlayLookCard seriesId={series.id} /></div>}
      </div>

      {/* Danger Zone (in den Einstellungen) — Löschen bleibt Moderatoren/Admins vorbehalten, auch für Captains ihres eigenen Squads */}
      {(isModerator || memberCanDelete) && (
      <div className="rounded-control border border-red-900/30 bg-danger-soft p-4 space-y-3">
        <p className="text-xs font-semibold text-danger uppercase tracking-widest">Danger Zone</p>

        {isModerator && isArchived && (
          <div className="space-y-2 pb-3 border-b border-red-900/30">
            {!undoConfirm ? (
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm text-fg/90 font-medium">Abschluss rückgängig machen</p>
                  <p className="text-xs text-subtle mt-0.5">
                    {canUndoCompletion
                      ? "Die Saison wird wieder aktiv, Endplatzierungs- und Abstimmungs-Belohnungen werden zurückgebucht, der Eventreihen-Pokal entfällt."
                      : "Nicht mehr möglich — es gibt bereits eine spätere Saison."}
                  </p>
                </div>
                <button onClick={async () => {
                    if (await confirm({
                      title: "Saisonabschluss aufheben",
                      description: `Die Saison „${series.name}“ wird wieder aktiv. Alle Münzen und Rang-Punkte aus Endplatzierung und Saison-Abstimmung werden zurückgebucht, der Eventreihen-Pokal entfällt. Beim Abschluss gelöschte Termine kommen nicht zurück.`,
                      variant: "danger", confirmLabel: "Abschluss aufheben",
                    })) await undoCompletion();
                  }} disabled={!canUndoCompletion || undoing}
                  className="flex items-center gap-1.5 text-sm text-danger border border-red-800/40 hover:border-red-600/60 hover:bg-danger-soft px-3 py-1.5 rounded-control transition-colors shrink-0 disabled:opacity-40 disabled:pointer-events-none max-lg:min-h-10">
                  <RefreshCw className="w-3.5 h-3.5" /> Aufheben
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-sm text-danger">
                  Abschluss von <span className="font-semibold text-fg">„{series.name}“</span> wirklich aufheben? Alle Münzen und Rang-Punkte aus
                  Endplatzierung und Saison-Abstimmung werden den Usern wieder abgezogen. Beim Abschluss gelöschte Termine kommen nicht zurück.
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button onClick={() => setUndoConfirm(false)} disabled={undoing}
                    className="text-sm text-muted hover:text-fg px-3 py-1.5 rounded-control border border-line hover:border-line-strong transition-colors">
                    Abbrechen
                  </button>
                  <button onClick={undoCompletion} disabled={undoing}
                    className="text-sm font-semibold text-fg bg-red-700 hover:bg-red-600 px-3 py-1.5 rounded-control transition-colors disabled:opacity-50">
                    {undoing ? "Wird aufgehoben…" : "Ja, Abschluss aufheben"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {!deleteConfirm ? (
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm text-fg/90 font-medium">Eventreihe löschen</p>
              <p className="text-xs text-subtle mt-0.5">
                Löscht die Reihe und alle {series.events.length} zugehörigen Event(s) unwiderruflich.
              </p>
            </div>
            <button
              onClick={() => setDeleteConfirm(true)}
              className="flex items-center gap-1.5 text-sm text-danger border border-red-800/40 hover:border-red-600/60 hover:bg-danger-soft px-3 py-1.5 rounded-control transition-colors shrink-0 max-lg:min-h-10"
            >
              <Trash2 className="w-3.5 h-3.5" /> Löschen
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-danger">
              Bist du sicher? Die Reihe <span className="font-semibold text-fg">„{series.name}“</span> und
              alle <span className="font-semibold text-fg">{series.events.length} zugehörigen Events</span> (inkl.
              Anmeldungen, Turniere &amp; Matches) werden unwiderruflich gelöscht.
            </p>
            {isModerator && <div className="space-y-2 rounded-control border border-line bg-surface-2 p-3">
              <p className="text-xs text-subtle">
                Bereits vergebene Belohnungen aus abgeschlossenen Events dieser Reihe:
              </p>
              <label className="flex items-center gap-2 text-xs text-fg/90 cursor-pointer">
                <input
                  type="checkbox"
                  checked={deleteRevertCoins}
                  onChange={(e) => setDeleteRevertCoins(e.target.checked)}
                  className="rounded border-gray-600 bg-gray-800 text-red-600 focus:ring-red-600/50"
                />
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                Vergebene Münzen den Usern wieder abziehen
              </label>
              <label className="flex items-center gap-2 text-xs text-fg/90 cursor-pointer">
                <input
                  type="checkbox"
                  checked={deleteRevertRankPoints}
                  onChange={(e) => setDeleteRevertRankPoints(e.target.checked)}
                  className="rounded border-gray-600 bg-gray-800 text-red-600 focus:ring-red-600/50"
                />
                <RankPointsIcon size={12} />
                Vergebene Rang-Punkte den Usern wieder abziehen
              </label>
              <p className="text-xs text-subtle">
                Unangeklickt behalten User ihre bisher erhaltenen Münzen/Rang-Punkte aus dieser Reihe.
              </p>
            </div>}
            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => setDeleteConfirm(false)}
                className="text-sm text-muted hover:text-fg px-3 py-1.5 rounded-control border border-line hover:border-line-strong transition-colors"
              >
                Abbrechen
              </button>
              <button
                onClick={deleteSeries}
                disabled={deleting}
                className="text-sm font-semibold text-fg bg-red-700 hover:bg-red-600 px-3 py-1.5 rounded-control transition-colors disabled:opacity-50"
              >
                {deleting ? "Löschen…" : "Ja, endgültig löschen"}
              </button>
            </div>
          </div>
        )}
      </div>
      )}
      </>)}

      {showGenerateModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 px-4">
          <div className="w-full max-w-sm rounded-control border border-line bg-surface-2 p-4 space-y-3">
            <p className="text-sm font-semibold text-fg flex items-center gap-1.5">
              <CalendarPlus className="w-4 h-4 text-primary-fg" /> {schedule?.rhythm ? "Sondertermin hinzufügen" : "Termin hinzufügen"}
            </p>
            <p className="text-xs text-subtle">
              {schedule?.rhythm
                ? "Ein zusätzlicher Termin außerhalb der Regel. Die regulären Termine legt die Terminplanung selbst an — ein verschobener Termin wird dagegen im Termin selbst umgestellt."
                : "Wähle Start und optional Ende für den neuen Termin."}
            </p>
            <input
              type="datetime-local"
              value={generateDateStr}
              onChange={(e) => setGenerateDateStr(e.target.value)}
              className={inputCls}
              aria-label="Start"
            />
            <label className="block text-xs text-subtle">Ende (optional)
              <input type="datetime-local" value={generateEndStr} onChange={(e) => setGenerateEndStr(e.target.value)} className={`${inputCls} mt-1`} />
            </label>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                onClick={() => setShowGenerateModal(false)}
                disabled={generatingNext}
                className="text-sm text-muted hover:text-fg px-3 py-1.5 rounded-control border border-line hover:border-line-strong transition-colors disabled:opacity-50"
              >
                Abbrechen
              </button>
              <button
                onClick={generateNextEvent}
                disabled={generatingNext || !generateDateStr}
                className="text-sm font-semibold text-primary-ink bg-primary hover:bg-primary-hover px-3 py-1.5 rounded-control transition-colors disabled:opacity-50"
              >
                {generatingNext ? "Erstellt…" : "Termin erstellen"}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ── Speicherleiste: erscheint bei ungespeicherten Änderungen ── */}
      {settingsDirty && (
        <div className="sticky bottom-20 lg:bottom-4 z-30">
          <div className="flex items-center gap-3 rounded-control border border-amber-400/40 bg-surface-2/95 px-3 py-2.5 shadow-card">
            <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400" />
            <span className="flex-1 min-w-0 truncate text-sm text-fg">Ungespeicherte Änderungen an der Reihe</span>
            <button type="button" onClick={discardSettings} disabled={saving}
              className="shrink-0 rounded-control px-3 py-1.5 text-xs font-semibold text-fg/90 hover:text-fg hover:bg-line disabled:opacity-50">
              Verwerfen
            </button>
            <button type="button" onClick={saveSettings} disabled={saving}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-control bg-primary hover:bg-primary-hover px-3.5 py-1.5 text-xs font-semibold text-primary-ink disabled:opacity-50 max-lg:min-h-10">
              <Save className="w-3.5 h-3.5" /> {saving ? "Speichert…" : "Speichern"}
            </button>
          </div>
        </div>
      )}
      {ConfirmDialogElement}
      {ctx.settleElement}
    </div>
  );
}
