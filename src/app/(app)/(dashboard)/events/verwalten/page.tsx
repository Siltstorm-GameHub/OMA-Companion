import Link from "next/link";
import { isNotHeld } from "@/lib/event-completion";
import { requireEventArea, eventScopeWhere, seriesScopeWhere } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { Plus, Repeat } from "@/components/icons";
import { buttonClasses } from "@/components/ui/button-styles";
import { syncDueEventActivations } from "@/lib/event-lifecycle";
import { APPROVAL_PENDING, APPROVAL_REJECTED, getCreatorUsage, pendingApprovalEventWhere } from "@/lib/community-events";
import { getCommunityLimits } from "@/lib/community-event-limits";
import { missingAnnouncement, seriesProgress } from "@/lib/event-manage";
import { autoCompleteAt, CHALLENGE_SELECT, holdState, reportDeadline } from "@/lib/challenge";
import { getNotificationRule } from "@/lib/notify-dispatch";
import { MODE_LABEL, describeSchedule, parseSchedule } from "@/lib/series-schedule";
import { eventPayout } from "@/lib/placement-rewards";
import { parseEventKind } from "@/lib/event-placement";
import { formatBerlinDateTime } from "@/lib/time";
import { GOAL_MATCH_SELECT } from "@/lib/community-goal";
import { mayHaveGoalWhere, resolveEventGoal } from "@/lib/event-goal";
import { parseGoalState } from "@/lib/goal-state";
import { goalProgressSummary } from "@/lib/goal-status";
import ManageClient, { type ManageApproval, type ManageEventDTO, type ManageSeriesDTO } from "./ManageClient";
import LimitMeter from "./LimitMeter";

type View = "alle" | "meine" | "community";
const VIEWS: { key: View; label: string; href: string }[] = [
  { key: "alle", label: "Alle", href: "/events/verwalten" },
  { key: "meine", label: "Meine", href: "/events/verwalten?ansicht=meine" },
  { key: "community", label: "Von Mitgliedern", href: "/events/verwalten?ansicht=community" },
];
const PAST_LIMIT = 50;
const who = (u: { name: string | null; username: string | null } | null) => (u ? u.username ?? u.name ?? "Unbekannt" : null);
const when = (d: Date) => formatBerlinDateTime(d, { weekday: "short", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });

/** Kurzfassung der Belohnungen für die Freigabe-Liste: "Teilnahme 10 · Platz 1: 500 Münzen, 3 RP" */
function rewardSummary(p: ReturnType<typeof eventPayout>): string {
  const parts: string[] = [];
  if (p.participationCoins > 0) parts.push(`Teilnahme ${p.participationCoins} Münzen`);
  const first = p.placements.find((x) => x.place === 1);
  if (first) parts.push(`Platz 1: ${first.coins} Münzen${first.rankPoints ? `, ${first.rankPoints} RP` : ""}`);
  return parts.length ? parts.join(" · ") : "ohne Belohnungen";
}

/**
 * Events → Reiter "Verwalten". Kopf mit Anlegen und — für Mitglieder — ihren Limits; für Mods die
 * Ansichten Alle / Meine / Von Mitgliedern (mit Anzahl offener Events). Darunter (ManageClient): Kacheln je
 * Phase, die Eventliste (Aufgaben wie Freigaben, Anmeldungen und Abschlüsse zuerst), Eventreihen mit
 * Fortschritt und Beendete — mit Suche.
 */
export default async function EventsManagePage({ searchParams }: { searchParams: Promise<{ ansicht?: string }> }) {
  // Lazy Auto-Aktivierung fälliger Events (nur bei Spieler-Anmeldungen), muss vor dem Event-Fetch
  // abgeschlossen sein (siehe src/lib/event-lifecycle.ts).
  await syncDueEventActivations();

  const { user, scope } = await requireEventArea();
  const isStaff = scope === null;
  const requested = (await searchParams).ansicht;
  const view: View = isStaff && (requested === "meine" || requested === "community") ? requested : "alle";

  // Mitglieder: eigene Events/Reihen (plus die ihrer Squads als Captain). Mods: alle, nur eigene
  // oder nur die von Mitgliedern angelegten.
  const own = { userId: user.id, captainedSquadIds: [] as string[] };
  const eventWhere = view === "meine" ? eventScopeWhere(own) : view === "community" ? { approvalStatus: { not: null } } : eventScopeWhere(scope);
  const seriesWhere = view === "meine" ? seriesScopeWhere(own) : view === "community" ? { approvalStatus: { not: null } } : seriesScopeWhere(scope);

  const eventSelect = {
    id: true, title: true, status: true, startAt: true, endAt: true, game: true, maxPlayers: true,
    tournamentStatus: true, hidden: true, approvalStatus: true, completionData: true, seriesId: true, discordMessageId: true,
    format: true, teamMode: true, reportGraceHours: true, autoComplete: true, autoCompleteHold: true, autoCompleteNoticeAt: true,
    series: { select: { hidden: true, approvalStatus: true, ...CHALLENGE_SELECT.series.select } },
    polls: { orderBy: { endAt: "desc" as const }, take: 1, select: { endAt: true } },
    createdBy: { select: { name: true, username: true } },
    registrationRequests: { where: { status: "pending" }, orderBy: { createdAt: "asc" as const }, take: 1, select: { createdAt: true } },
    _count: { select: { registrations: { where: { role: "player" } }, matches: { where: { playedAt: { not: null } } }, registrationRequests: { where: { status: "pending" } } } },
  } as const;

  const [limits, usage, openEvents, pastEvents, series, pendingEvents, pendingSeries] = await Promise.all([
    getCommunityLimits(),
    getCreatorUsage(user.id),
    prisma.event.findMany({ where: { status: { notIn: ["finished", "archived"] }, ...eventWhere }, orderBy: { startAt: "asc" }, select: eventSelect }),
    prisma.event.findMany({ where: { status: { in: ["finished", "archived"] }, ...eventWhere }, orderBy: { startAt: "desc" }, take: PAST_LIMIT, select: eventSelect }),
    prisma.eventSeries.findMany({
      where: { status: "active", ...seriesWhere },
      orderBy: { name: "asc" },
      select: {
        id: true, name: true, icon: true, seasonNumber: true, groupId: true, hidden: true, approvalStatus: true, seriesCompletionData: true, scheduleMode: true,
        createdBy: { select: { name: true, username: true } },
        events: { orderBy: { startAt: "asc" }, select: { id: true, startAt: true, endAt: true, status: true } },
      },
    }),
    // Freigaben (nur Mods): Termine wartender Reihen erscheinen nicht einzeln — sie werden mit der Reihe freigegeben
    isStaff
      ? prisma.event.findMany({
          where: pendingApprovalEventWhere,
          orderBy: { createdAt: "asc" },
          select: {
            id: true, title: true, createdAt: true, startAt: true, type: true, maxPlayers: true, seriesId: true, placementRewardsJson: true, pointReward: true, category: true, squadId: true,
            createdBy: { select: { name: true, username: true } },
            series: { select: { seriesStatConfig: true, placementRewardsJson: true, squadId: true } },
            _count: { select: { registrations: { where: { role: "player" } } } },
          },
        })
      : Promise.resolve([]),
    isStaff
      ? prisma.eventSeries.findMany({
          where: { approvalStatus: APPROVAL_PENDING, status: "active" },
          orderBy: { createdAt: "asc" },
          select: {
            id: true, name: true, createdAt: true, fixedGame: true, scheduleMode: true, scheduleJson: true,
            createdBy: { select: { name: true, username: true } },
            events: { orderBy: { startAt: "asc" }, take: 1, select: { startAt: true } },
            _count: { select: { events: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  // Community-Ziele (eigen oder geerbt) der geladenen Events: Fortschritt für die Liste
  const goalRows = await prisma.event.findMany({
    where: { id: { in: [...openEvents, ...pastEvents].map((e) => e.id) }, ...mayHaveGoalWhere },
    select: {
      id: true, format: true, statConfigJson: true, goalStateJson: true,
      series: { select: { tournamentTemplateJson: true } }, matches: { select: GOAL_MATCH_SELECT },
    },
  });
  const goalById = new Map<string, NonNullable<ManageEventDTO["goal"]>>();
  for (const g of goalRows) {
    const goal = resolveEventGoal(g).goal;
    if (!goal) continue;
    const state = parseGoalState(g.goalStateJson);
    const s = goalProgressSummary(goal, g.matches);
    goalById.set(g.id, { percent: s.percent, reached: s.reached || state.settledReached === true, settled: !!state.settledAt });
  }

  // Termin n von m je Event einer Reihe (aus den Reihen-Terminen in Datumsreihenfolge)
  const seriesInfo = new Map<string, { id: string; name: string; icon: string | null; index: number; total: number }>();
  for (const s of series) s.events.forEach((e, i) => seriesInfo.set(e.id, { id: s.id, name: s.name, icon: s.icon, index: i + 1, total: s.events.length }));

  const now = new Date();
  // Ist der Kanal-Post für neue Events abgeschaltet, fehlt die Ankündigung absichtlich (lib/event-publish.ts)
  const newEventRule = await getNotificationRule("event_new");
  const announceEnabled = !newEventRule || newEventRule.discordChanEnabled;

  const toDTO = (e: (typeof openEvents)[number]): ManageEventDTO => ({
    id: e.id, title: e.title, status: e.status, startAt: e.startAt.toISOString(), endAt: e.endAt?.toISOString() ?? null,
    game: e.game, maxPlayers: e.maxPlayers, players: e._count.registrations, tournamentStatus: e.tournamentStatus,
    hidden: e.hidden, approvalStatus: e.approvalStatus, completed: !!e.completionData, notHeld: isNotHeld(e.completionData),
    playedMatches: e._count.matches,
    series: seriesInfo.get(e.id) ?? null,
    createdBy: isStaff && e.approvalStatus ? who(e.createdBy) : null,
    reportUntil: reportDeadline(e)?.toISOString() ?? null,
    autoCompleteAt: autoCompleteAt(e)?.toISOString() ?? null,
    autoHold: e.autoCompleteHold && holdState(e.autoCompleteHold, now).kind !== "busy" ? holdState(e.autoCompleteHold, now).text : null,
    goal: goalById.get(e.id) ?? null,
    pollEndsAt: e.status === "umfrage" ? e.polls[0]?.endAt?.toISOString() ?? null : null,
    openRequests: e.registrationRequests[0] ? { count: e._count.registrationRequests, since: e.registrationRequests[0].createdAt.toISOString() } : null,
    notAnnounced: announceEnabled && missingAnnouncement(e, now),
  });

  // Laufende Saisons, deren nächste Saison schon vorbereitet ist (lib/series-planned-season.ts)
  const activeGroupIds = series.map(s => s.groupId).filter((g): g is string => !!g);
  const plannedGroups = new Set(activeGroupIds.length > 0
    ? (await prisma.eventSeries.findMany({ where: { groupId: { in: activeGroupIds }, status: "planned" }, select: { groupId: true } })).map(g => g.groupId)
    : []);
  const seriesDTO: ManageSeriesDTO[] = series.map((s) => {
    const p = seriesProgress(s.events, !!s.seriesCompletionData, now);
    return {
      id: s.id, name: s.seasonNumber ? `${s.name} · Saison ${s.seasonNumber}` : s.name, icon: s.icon, hidden: s.hidden,
      awaitingApproval: s.approvalStatus === APPROVAL_PENDING, rejected: s.approvalStatus === APPROVAL_REJECTED,
      played: p.played, total: p.total,
      next: p.next?.toISOString() ?? null, seasonDone: p.seasonDone,
      createdBy: isStaff && s.approvalStatus ? who(s.createdBy) : null,
      archived: false,
      nextSeasonPlanned: !!s.groupId && plannedGroups.has(s.groupId),
    };
  });

  // Abgeschlossene Saisons ohne Folgesaison: bleiben in der Liste (sonst fände man "Neue Saison
  // einrichten" und "Abschluss bearbeiten" nicht mehr). Nur die jeweils neueste Saison einer Reihe.
  const archivedRaw = await prisma.eventSeries.findMany({
    where: { status: "archived", ...seriesWhere },
    orderBy: { name: "asc" },
    take: 50,
    select: {
      id: true, name: true, icon: true, seasonNumber: true, groupId: true, hidden: true,
      createdBy: { select: { name: true, username: true } }, approvalStatus: true,
      _count: { select: { events: true } },
    },
  });
  const groupIds = [...new Set(archivedRaw.map((s) => s.groupId).filter((g): g is string => !!g))];
  const groupMembers = groupIds.length
    ? await prisma.eventSeries.findMany({ where: { groupId: { in: groupIds } }, select: { id: true, groupId: true, status: true, seasonNumber: true } })
    : [];
  for (const s of archivedRaw) {
    const siblings = groupMembers.filter((g) => g.groupId && g.groupId === s.groupId && g.id !== s.id);
    const superseded = siblings.some((g) => g.status === "active" || (g.seasonNumber ?? 0) > (s.seasonNumber ?? 0));
    if (superseded) continue;
    seriesDTO.push({
      id: s.id, name: s.seasonNumber ? `${s.name} · Saison ${s.seasonNumber}` : s.name, icon: s.icon, hidden: s.hidden,
      awaitingApproval: false, rejected: false, played: s._count.events, total: s._count.events, next: null, seasonDone: false,
      createdBy: isStaff && s.approvalStatus ? who(s.createdBy) : null,
      // Steht nur in der Reihen-Liste (eingeklappt), nicht als offene Aufgabe
      archived: true,
    });
  }

  const approvals: ManageApproval[] = [
    ...pendingSeries.map((s) => ({
      kind: "series" as const, id: s.id, title: `Eventreihe „${s.name}“`, by: who(s.createdBy) ?? "Unbekannt",
      since: s.createdAt.toISOString(), href: `/events/verwalten/reihen/${s.id}`,
      facts: [
        `${s._count.events} ${s._count.events === 1 ? "Termin" : "Termine"}${(() => { const sc = parseSchedule(s.scheduleJson); return sc ? ` · ${MODE_LABEL[sc.mode]}: ${describeSchedule(sc)}` : ""; })()}`,
        s.events[0] ? `ab ${when(s.events[0].startAt)}` : "noch kein Termin",
        s.fixedGame ?? "verschiedene Spiele",
      ],
    })),
    ...pendingEvents.map((e) => ({
      kind: "events" as const, id: e.id, title: e.title, by: who(e.createdBy) ?? "Unbekannt",
      since: e.createdAt.toISOString(), href: `/events/verwalten/${e.id}`,
      facts: [
        when(e.startAt),
        parseEventKind(e.type) === "tournament" ? "Turnier" : "Freies Spiel",
        `${e._count.registrations}${e.maxPlayers ? `/${e.maxPlayers}` : ""} angemeldet`,
        rewardSummary(eventPayout(e)),
      ],
    })),
  ];

  // Alte Reihen ohne Ablaufart (lib/series-schedule.ts) — bekommen keine neuen Termine, bis sie umgestellt sind
  const unconverted = series.filter(s => !s.scheduleMode).map(s => ({ id: s.id, name: s.name }));

  const canCreateEvent = isStaff || usage.openEvents < limits.maxOpenEvents;
  const canCreateSeries = isStaff || usage.activeSeries < limits.maxActiveSeries;

  // Mods: Anzahl offener Events je Ansicht (für die Chips "Alle · 12")
  const viewCounts: Record<View, number> | null = isStaff
    ? await Promise.all([
        prisma.event.count({ where: { status: { notIn: ["finished", "archived"] } } }),
        prisma.event.count({ where: { status: { notIn: ["finished", "archived"] }, ...eventScopeWhere(own) } }),
        prisma.event.count({ where: { status: { notIn: ["finished", "archived"] }, approvalStatus: { not: null } } }),
      ]).then(([alle, meine, community]) => ({ alle, meine, community }))
    : null;

  // Gesperrte Knöpfe (Limit erreicht): sichtbar, aber ausgegraut — der Grund steht in der Limit-Karte
  const disabled = `${buttonClasses("secondary", "md")} pointer-events-none opacity-40`;
  const createActions = (
    <>
      {canCreateEvent
        ? <Link href="/events/verwalten/neu?mode=event" className={buttonClasses("primary", "md")}><Plus className="size-4" /> Neues Event</Link>
        : <span aria-disabled className={disabled}><Plus className="size-4" /> Neues Event</span>}
      {canCreateSeries
        ? <Link href="/events/verwalten/neu?mode=series" className={buttonClasses("secondary", "md")}><Repeat className="size-4" /> Neue Eventreihe</Link>
        : <span aria-disabled className={disabled}><Repeat className="size-4" /> Neue Eventreihe</span>}
    </>
  );

  return (
    <ManageClient
      isStaff={isStaff}
      nowIso={now.toISOString()}
      events={[...openEvents, ...pastEvents].map(toDTO)}
      series={seriesDTO}
      approvals={approvals}
      pastLimit={pastEvents.length >= PAST_LIMIT ? PAST_LIMIT : null}
      createActions={createActions}
      views={viewCounts ? VIEWS.map((v) => ({ ...v, count: viewCounts[v.key], active: v.key === view })) : null}
      notice={unconverted.length > 0 ? (
        <div className="rounded-card border border-warning/40 bg-warning-soft p-4 space-y-2">
          <p className="text-sm font-semibold text-warning">
            {unconverted.length === 1 ? "1 Reihe braucht" : `${unconverted.length} Reihen brauchen`} noch eine Ablaufart
          </p>
          <p className="text-xs text-fg/90">
            Bis du festlegst, ob sie Eventreihe oder Challenge-Reihe sind, entstehen dort keine neuen Termine automatisch.
          </p>
          <ul className="flex flex-wrap gap-2">
            {unconverted.map(s => (
              <li key={s.id}>
                <Link href={`/events/verwalten/reihen/${s.id}`} className="inline-flex items-center rounded-control border border-warning/40 bg-surface px-2.5 py-1 text-xs font-semibold text-fg hover:border-warning max-lg:min-h-10">
                  {s.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      limits={!isStaff ? (
        <LimitMeter
          openEvents={usage.openEvents} maxOpenEvents={limits.maxOpenEvents}
          activeSeries={usage.activeSeries} maxActiveSeries={limits.maxActiveSeries}
        />
      ) : null}
    />
  );
}
