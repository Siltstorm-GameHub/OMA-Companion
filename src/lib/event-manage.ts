import { isPeriodEvent } from "./event-period";

/*
 * Events → Reiter "Verwalten": reine Logik (ohne DB) — was eine Aktion braucht, Status in Klartext,
 * Phasen, Fortschritt von Eventreihen und Suche.
 */

export type ManageEvent = {
  id: string;
  title: string;
  status: string;
  startAt: Date;
  endAt: Date | null;
  game: string | null;
  maxPlayers: number | null;
  /** Anmeldungen als Spieler */
  players: number;
  tournamentStatus: string | null;
  hidden: boolean;
  /** null = von Mods angelegt; "pending" | "approved" = Community-Event */
  approvalStatus: string | null;
  completed: boolean;
  /** Abgeschlossen als "Fand nicht statt" (lib/event-completion.ts → isNotHeld) */
  notHeld?: boolean;
  /** Gespielte Matches (ohne Freilose); fehlt = unbekannt */
  playedMatches?: number;
  series: { id: string; name: string; icon: string | null; index: number; total: number } | null;
  /** Ersteller bei Community-Events (für Mods), sonst null */
  createdBy: string | null;
  /** Challenge: Meldefrist nach dem Ende (lib/challenge.ts) — fehlt = keine */
  reportUntil?: Date | null;
  /** Challenge: Zeitpunkt des automatischen Abschlusses (lib/challenge.ts) — fehlt = wird von Hand abgeschlossen */
  autoCompleteAt?: Date | null;
  /** Automatischer Abschluss steht: warum — fehlt = läuft */
  autoHold?: string | null;
  /** Community-Ziel (eigen oder von der Reihe): Fortschritt in %, erreicht, abgerechnet — fehlt = kein Ziel */
  goal?: { percent: number; reached: boolean; settled: boolean } | null;
  /** Umfragephase: Ende der (letzten) Umfrage — fehlt = unbekannt */
  pollEndsAt?: Date | null;
  /** Anmeldungen, die auf Bestätigung warten (lib/registration-requests.ts), und seit wann die älteste */
  openRequests?: { count: number; since: Date } | null;
  /** Steht noch an, ist sichtbar und freigegeben, aber ohne Discord-Ankündigung (missingAnnouncement) */
  notAnnounced?: boolean;
};

export type ManageAction = { kind: "tournament" | "poll" | "complete"; label: string; button: string; href: string; since: Date | null; late: boolean };

// Client-sicher (keine Server-Importe): wird auch von der Suche im Browser genutzt.
// Achtung: "closed" heißt "voll / Anmeldung geschlossen" — das Event steht noch an und ist NICHT beendet.
const CLOSED = ["finished", "archived", "cancelled"];
/** Ab 2 Tagen gilt ein vorbeigegangenes, nicht abgeschlossenes Event als überfällig */
const LATE_MS = 2 * 24 * 60 * 60 * 1000;
const isLate = (since: Date, now: Date) => now.getTime() - since.getTime() >= LATE_MS;
const isEnded = (e: Pick<ManageEvent, "startAt" | "endAt">, now: Date) => (e.endAt ? e.endAt < now : e.startAt < now);

/**
 * Laufende Runde eines Dauer-Events (Zeitraum-Turnier, Challenge mit Zyklen): erst in den letzten 24 Std
 * vor dem Rundenende mit Aufgabe — vorher läuft es nur mit.
 * Gleiche Regel in lib/admin-inbox.ts (Zähler am Reiter "Verwalten").
 */
export const ROUND_ENDING_MS = 24 * 60 * 60 * 1000;
export function roundEndingSoon(e: Pick<ManageEvent, "startAt" | "endAt">, now: Date): boolean {
  if (!e.endAt || e.startAt > now) return true;
  return e.endAt.getTime() - now.getTime() <= ROUND_ENDING_MS;
}

/** "noch 5 Std" / "noch 2 Tage" / "noch 20 Min" */
export function leftLabel(until: Date, now: Date): string {
  const ms = until.getTime() - now.getTime();
  const min = Math.max(1, Math.round(ms / 60_000));
  if (min < 60) return `noch ${min} Min`;
  const h = Math.round(min / 60);
  if (h < 48) return `noch ${h} Std`;
  return `noch ${Math.round(h / 24)} Tage`;
}

/** Braucht dieses Event gerade eine Handlung? (Turnier, Umfragephase, vorbei und nicht abgeschlossen) */
export function actionFor(e: ManageEvent, now: Date = new Date()): ManageAction | null {
  if (CLOSED.includes(e.status)) return null;
  // Challenge vorbei, aber Teilnehmer dürfen noch melden: nicht drängen, bis die Meldefrist um ist
  const reportUntil = isPeriodEvent(e) && isEnded(e, now) && e.status !== "umfrage" ? e.reportUntil ?? null : null;
  if (reportUntil && reportUntil > now) {
    return {
      kind: "complete", button: "Abschließen", href: `/events/verwalten/${e.id}/complete`, since: e.endAt, late: false,
      label: `Challenge vorbei, Ergebnisse können noch gemeldet werden (${leftLabel(reportUntil, now)})`,
    };
  }
  // Automatischer Abschluss: Prüfzeit läuft (nichts drängt) oder er steht und braucht jemanden
  if (reportUntil && e.autoCompleteAt) {
    if (!e.autoHold) {
      return {
        kind: "complete", button: "Ansehen", href: `/events/verwalten/${e.id}`, since: null, late: false,
        label: e.autoCompleteAt > now ? `Prüfzeit, wird automatisch abgeschlossen (${leftLabel(e.autoCompleteAt, now)})` : "Wird in Kürze automatisch abgeschlossen",
      };
    }
    return {
      kind: "complete", button: "Ansehen", href: `/events/verwalten/${e.id}`, since: reportUntil, late: isLate(reportUntil, now),
      label: `Automatischer Abschluss angehalten: ${e.autoHold}`,
    };
  }
  // Turnier, aber vorbei und kein einziges Match gespielt: abschließen ("Fand nicht statt")
  if ((e.tournamentStatus === "active" || e.tournamentStatus === "pending") && e.playedMatches === 0 && isEnded(e, now)) {
    const since = reportUntil ?? e.endAt ?? e.startAt;
    return {
      kind: "complete", button: "Abschließen", href: `/events/verwalten/${e.id}/complete`, since, late: isLate(since, now),
      label: "Vorbei, kein Match eingetragen",
    };
  }
  // Dauer-Event nach dem Ende des Zeitraums: Ergebnisse stehen, der Abschluss fehlt
  if ((e.tournamentStatus === "active" || e.tournamentStatus === "pending") && isPeriodEvent(e) && isEnded(e, now)) {
    return {
      kind: "complete", button: "Abschließen", href: `/events/verwalten/${e.id}/complete`, since: reportUntil ?? e.endAt, late: isLate(reportUntil ?? e.endAt!, now),
      label: "Zeitraum vorbei, noch nicht abgeschlossen",
    };
  }
  if (e.tournamentStatus === "active" || e.tournamentStatus === "pending") {
    // Dauer-Event mitten in der Runde: noch nichts zu tun
    if (!roundEndingSoon(e, now)) return null;
    const runningRound = !!e.endAt && e.startAt <= now && e.endAt > now;
    return {
      kind: "tournament", button: "Spielplan", href: `/events/verwalten/${e.id}/bracket`, since: null, late: false,
      label: runningRound
        ? `Runde endet bald (${leftLabel(e.endAt!, now)}), Ergebnisse eintragen`
        : e.tournamentStatus === "active" ? "Läuft, Ergebnisse eintragen" : "Spielplan bereit zum Start",
    };
  }
  if (e.status === "umfrage") {
    // Laufende Umfrage: mit Restzeit; danach abschließen
    const open = !!e.pollEndsAt && e.pollEndsAt > now;
    return {
      kind: "poll", button: open ? "Ansehen" : "Abschließen", href: open ? `/tournament/${e.id}` : `/events/verwalten/${e.id}/complete`,
      since: open ? null : e.pollEndsAt ?? null, late: !open && !!e.pollEndsAt && isLate(e.pollEndsAt, now),
      label: open ? `Umfrage läuft, ${leftLabel(e.pollEndsAt!, now)} · danach abschließen` : e.pollEndsAt ? "Umfrage vorbei, jetzt abschließen" : "Umfragephase, danach abschließen",
    };
  }
  if (!e.tournamentStatus && isEnded(e, now)) {
    const since = e.endAt ?? e.startAt;
    const late = isLate(since, now);
    // Community-Ziel: noch nicht abgerechnet → passiert mit dem Abschluss
    const goalNote = e.goal && !e.goal.settled ? ` · Ziel ${Math.floor(e.goal.percent)} %, wird mit dem Abschluss abgerechnet` : "";
    return {
      kind: "complete", button: "Abschließen", href: `/events/verwalten/${e.id}/complete`, since, late,
      label: (late ? "Vorbei, Belohnungen stehen aus" : "Vorbei, noch nicht abgeschlossen") + goalNote,
    };
  }
  return null;
}

/**
 * Warten hier Anmeldungen auf Bestätigung? Unabhängig von actionFor. Gleiche Regel wie der Zähler am Reiter (lib/admin-inbox.ts → loadManageAttentionCount).
 */
export function registrationsWaiting(e: ManageEvent, now: Date = new Date()): boolean {
  return !!e.openRequests && e.openRequests.count > 0 && ["open", "active", "closed"].includes(e.status) && !isEnded(e, now);
}

/**
 * Fehlt die Discord-Ankündigung? Nur bei anstehenden Events, die schon angekündigt sein müssten: nicht
 * ausgeblendet, nicht in Freigabe oder abgelehnt (dann kommt sie erst später bzw. nie, lib/event-publish.ts).
 */
export function missingAnnouncement(
  e: { status: string; startAt: Date; hidden: boolean; approvalStatus: string | null; discordMessageId: string | null; series: { hidden: boolean; approvalStatus: string | null } | null },
  now: Date = new Date(),
): boolean {
  const blocked = (s: string | null | undefined) => s === "pending" || s === "rejected";
  return !e.discordMessageId && e.startAt > now && !CLOSED.includes(e.status) && !e.hidden && !e.series?.hidden
    && !blocked(e.approvalStatus) && !blocked(e.series?.approvalStatus);
}

/**
 * Beendet, aber ohne Ergebnisse? Ausgefallene Events und solche ohne Teilnehmende haben keine, dort fehlt nichts.
 */
export function resultsMissing(e: Pick<ManageEvent, "status" | "completed" | "players" | "playedMatches">): boolean {
  return !e.completed && e.status !== "cancelled" && (e.players > 0 || (e.playedMatches ?? 0) > 0);
}

/** Status in Klartext statt Admin-Begriffen (open/active/closed …) */
export function statusText(e: ManageEvent, now: Date = new Date()): string {
  if (e.status === "cancelled") return "Fällt aus";
  if (e.status === "finished" || e.status === "archived") return e.notHeld ? "Fand nicht statt" : e.completed ? "Abgeschlossen" : "Beendet";
  if (e.status === "umfrage") return "Umfragephase";
  if (e.startAt <= now && !isEnded(e, now)) return "Läuft";
  if (e.status === "closed" || (e.maxPlayers != null && e.players >= e.maxPlayers)) return "Voll";
  if (isEnded(e, now)) return "Vorbei";
  return "Anmeldung offen";
}

/** Phase eines nicht beendeten Events — die Kacheln oben auf der Verwalten-Seite */
export type ManagePhase = "signup" | "running" | "poll" | "finish";
export const PHASES: { key: ManagePhase; label: string }[] = [
  { key: "signup", label: "Anmeldung" },
  { key: "running", label: "Läuft" },
  { key: "poll", label: "Umfrage" },
  { key: "finish", label: "Abschluss" },
];
/** Was in einem Event zu tun ist; ein Event kann mehreres gleichzeitig brauchen */
export type ManageTask = { kind: ManageAction["kind"] | "approval" | "registrations"; label: string; button: string; href: string; since: Date | null; late: boolean };
export type ManageRow = { ev: ManageEvent; phase: ManagePhase; tasks: ManageTask[]; late: boolean };

const pollOpen = (e: ManageEvent, now: Date) => !!e.pollEndsAt && e.pollEndsAt > now;

function phaseOf(e: ManageEvent, action: ManageAction | null, now: Date): ManagePhase {
  // Umfrage vorbei: das Event wartet auf den Abschluss
  if (e.status === "umfrage") return e.pollEndsAt && !pollOpen(e, now) ? "finish" : "poll";
  if (action?.kind === "complete") return "finish";
  return e.startAt <= now || e.status === "active" ? "running" : "signup";
}

/** Nächster Zeitpunkt, an dem sich etwas tut: Start, Ende des Zeitraums oder Ende der Umfrage */
function nextMoment({ ev, phase }: ManageRow): number {
  return ((phase === "running" ? ev.endAt : phase === "poll" ? ev.pollEndsAt : null) ?? ev.startAt).getTime();
}

/**
 * Eine Liste für alle nicht beendeten Events: Überfälliges zuerst (am längsten wartend), dann alles mit
 * Aufgaben (nach Start), dann der Rest nach dem nächsten Zeitpunkt. Eine laufende Umfrage braucht nichts.
 * `toApprove`: Events, die der Betrachter freigeben darf (nur Mods). "past" = beendet, neueste zuerst.
 */
export function groupManageEvents(events: ManageEvent[], now: Date = new Date(), toApprove: ReadonlySet<string> = new Set()): { rows: ManageRow[]; past: ManageEvent[] } {
  const rows: ManageRow[] = [];
  const past: ManageEvent[] = [];
  for (const ev of events) {
    const action = actionFor(ev, now);
    const tasks: ManageTask[] = [];
    if (action && !(action.kind === "poll" && pollOpen(ev, now))) tasks.push(action);
    if (toApprove.has(ev.id)) tasks.push({ kind: "approval", label: "Wartet auf Freigabe", button: "Freigeben", href: `/events/verwalten/${ev.id}`, since: null, late: false });
    if (registrationsWaiting(ev, now)) {
      const n = ev.openRequests!.count;
      tasks.push({ kind: "registrations", label: n === 1 ? "1 Anmeldung prüfen" : `${n} Anmeldungen prüfen`, button: "Anmeldungen", href: `/events/verwalten/${ev.id}?tab=participants`, since: ev.openRequests!.since, late: false });
    }
    if (!action && !tasks.length && (CLOSED.includes(ev.status) || isEnded(ev, now))) { past.push(ev); continue; }
    rows.push({ ev, phase: phaseOf(ev, action, now), tasks, late: tasks.some((t) => t.late) });
  }
  const rank = (r: ManageRow) => (r.late ? 0 : r.tasks.length ? 1 : 2);
  rows.sort((a, b) => rank(a) - rank(b)
    || (rank(a) === 2 ? nextMoment(a) - nextMoment(b) : a.ev.startAt.getTime() - b.ev.startAt.getTime()));
  past.sort((a, b) => b.startAt.getTime() - a.startAt.getTime());
  return { rows, past };
}

export type PhaseCount = { total: number; needs: number; late: number };
/** Zahlen für die Phasen-Kacheln */
export function phaseCounts(rows: ManageRow[]): Record<ManagePhase, PhaseCount> {
  const out = Object.fromEntries(PHASES.map((p) => [p.key, { total: 0, needs: 0, late: 0 }])) as Record<ManagePhase, PhaseCount>;
  for (const r of rows) {
    out[r.phase].total++;
    if (r.tasks.length) out[r.phase].needs++;
    if (r.late) out[r.phase].late++;
  }
  return out;
}

export type SeriesProgress = { played: number; total: number; next: Date | null; seasonDone: boolean };

/** Fortschritt einer Eventreihe; "seasonDone" = alle Termine gespielt, Endwertung noch offen */
export function seriesProgress(
  events: { startAt: Date; endAt: Date | null; status: string }[],
  seriesCompleted: boolean,
  now: Date = new Date(),
): SeriesProgress {
  const total = events.length;
  const played = events.filter((e) => CLOSED.includes(e.status) || isEnded(e, now)).length;
  const next = events.filter((e) => !CLOSED.includes(e.status) && e.startAt >= now).sort((a, b) => a.startAt.getTime() - b.startAt.getTime())[0]?.startAt ?? null;
  return { played, total, next, seasonDone: total > 0 && played === total && !seriesCompleted };
}

/** Suche über Titel, Spiel, Reihe und Ersteller (ohne Groß/Klein und Akzente) */
export function matchesQuery(e: ManageEvent, query: string): boolean {
  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const q = norm(query.trim());
  if (!q) return true;
  return [e.title, e.game ?? "", e.series?.name ?? "", e.createdBy ?? ""].some((s) => norm(s).includes(q));
}

/** Ablauf-Leiste der Bearbeitungsseite */
export const LIFECYCLE_STEPS = ["Anmeldung offen", "Läuft", "Abschluss", "Abgeschlossen"] as const;

/**
 * Wo steht das Event im Ablauf? 0 = Anmeldung offen (vor dem Start), 1 = läuft, 2 = Abschluss fällig
 * (Umfragephase oder vorbei, aber nicht abgeschlossen), 3 = abgeschlossen.
 */
export function lifecycleStep(e: { status: string; startAt: Date; endAt: Date | null }, now: Date = new Date()): 0 | 1 | 2 | 3 {
  if (e.status === "finished" || e.status === "archived") return 3;
  if (e.status === "umfrage") return 2;
  const ended = e.endAt ? e.endAt < now : false;
  if (ended) return 2;
  if (e.status === "active" || e.startAt <= now) return e.endAt || e.status === "active" ? 1 : 2;
  return 0;
}
