import { parseTeamModeFields } from "@/lib/teams-shared";
import { eventGenreForGameName } from "@/lib/games/event-genre-server";
import {
  buildPlacementRewardsJson, eventRuleCategory, eventTypeFor, mayUseCategory, sanitizePollsForRules, spectatorModeFor,
} from "@/lib/event-rules-guard";
import { NextRequest, NextResponse, after } from "next/server";
import { promoteFromWaitlist } from "@/lib/event-waitlist";
import { parseEventKind } from "@/lib/event-placement";
import { requireEventManager, hasMinRole, getCaptainedSquadIds, canManageSeries } from "@/lib/roles";
import { isPresetCover } from "@/lib/event-cover-presets";
import { prisma } from "@/lib/prisma";
import { sanitizeReportGrace } from "@/lib/report-grace";
import { sanitizeCheckInMinutes } from "@/lib/checkin";
import { publishEvent } from "@/lib/event-publish";
import { HOLD_MANUAL } from "@/lib/challenge";
import { revertEventCompletion } from "@/lib/revert-event-completion";
import { deleteEventRecord } from "@/lib/delete-event";
import { dispatchNotification } from "@/lib/notify-dispatch";
import { discardUnusedPolls } from "@/lib/event-polls";
import { formatBerlinDateTime } from "@/lib/time";
import { BLOCKS_GAME, sanitizeBlocksEventConfig } from "@/lib/blocks/event-config";
import { checkRoundChain } from "@/lib/series-schedule-server";
import { parseSchedule, serializeSchedule } from "@/lib/series-schedule";
import { rescheduleFields, scheduleChanged } from "@/lib/event-reschedule";
import { trackWanderpokalChange } from "@/lib/recompute-wanderpocal";
import { syncRescheduledEvent } from "@/lib/event-reschedule-server";
import { gateToJson } from "@/lib/registration-gate";
import { isSettleDecision, OPEN_REQUEST_STATUSES, openRequestsLosingGate, revokeApproval, settleQuestion, settleRequests } from "@/lib/registration-requests";

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const {
    eventId, removeUserId, seriesScope, discordChannelId, category, genre, spectatorMode, spectatorRewardJson,
    pollsConfigJson, twitchClipUrl, seriesEventConfigJson, endAt, blocks: blocksBody,
    // Anmeldung mit Bestätigung (lib/registration-gate.ts): Einstellung und Entscheidung über offene Anfragen
    registrationGate, openRequests,
    // Special-Werte werden unten über body.specialRewards in placementRewardsJson übernommen — kein DB-Feld
    // (stand es in data, brach das Speichern jedes Special-Events mit einem Prisma-Fehler ab)
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    specialRewards: _specialRewards,
    // Felder der entfernten OMA-Gems-Turniere — von alten offenen Tabs evtl. noch mitgeschickt, ignorieren.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    gemsDifficulty: _gemsDifficulty, gemsMaxAttempts: _gemsMaxAttempts, gemsMonsterIds: _gemsMonsterIds,
    ...data
  } = body;
  if (!eventId) return NextResponse.json({ error: "eventId fehlt" }, { status: 400 });

  const currentUser = await requireEventManager(eventId);

  if (endAt !== undefined) data.endAt = endAt ? new Date(endAt) : null;
  if (data.endAt) {
    const startAtValue = data.startAt ? new Date(data.startAt) : (await prisma.event.findUnique({ where: { id: eventId }, select: { startAt: true } }))?.startAt;
    if (startAtValue && data.endAt <= startAtValue) {
      return NextResponse.json({ error: "Ende muss nach dem Start liegen" }, { status: 400 });
    }
  }

  // Team-Modus (lib/team-entries.ts): Felder prüfen. Ein- oder Ausschalten geht nur, solange niemand als
  // Spieler angemeldet ist — sonst passten Einzel-Anmeldungen und Team-Meldungen nicht zusammen.
  if ("teamMode" in data) {
    const current = await prisma.event.findUnique({
      where: { id: eventId },
      select: { teamMode: true, type: true, _count: { select: { registrations: { where: { role: { not: "spectator" } } }, matches: true } } },
    });
    const fields = parseTeamModeFields(data, (data.type ?? current?.type) === "tournament");
    if ("error" in fields) return NextResponse.json({ error: fields.error }, { status: 400 });
    if (current && fields.teamMode !== current.teamMode && (current._count.registrations > 0 || current._count.matches > 0)) {
      return NextResponse.json({ error: "Team-Modus lässt sich nur ändern, solange niemand als Spieler angemeldet ist." }, { status: 409 });
    }
    Object.assign(data, fields);
    if (fields.teamMode) data.maxPlayers = null;
  } else {
    delete data.teamSize; delete data.teamMaxRoster; delete data.maxTeams;
  }

  // Ersteller/Freigabe werden nie über diesen generischen Pfad geändert (Freigabe: eigene Route
  // /api/admin/events/[id]/approve).
  delete data.createdById;
  delete data.approvalStatus;

  // Team-Bindung: Nicht-Moderatoren dürfen ihr Event nur an ein Team binden, das sie als Captain/
  // Co-Captain leiten (oder die Bindung entfernen) — ein fremdes Team dürfen sie nicht betreffen.
  const isModerator = hasMinRole(currentUser.role, "moderator");
  if ("squadId" in data) data.squadId = data.squadId || null;
  if (!isModerator && data.squadId) {
    const captainedSquadIds = await getCaptainedSquadIds(currentUser.id);
    if (!captainedSquadIds.includes(data.squadId)) delete data.squadId;
  }
  // Ebenso darf ein Nicht-Moderator sein Event nur in eine Reihe verschieben, die er selbst verwaltet.
  if (!isModerator && "seriesId" in data && data.seriesId) {
    if (!(await canManageSeries(currentUser, data.seriesId))) delete data.seriesId;
  }
  // Ankündigungskanal und Legacy-Feld pointReward legen nur Mods fest
  if (!isModerator) delete data.pointReward;
  // OMA Original (lib/oma-original.ts) ebenfalls nur Mods
  if (!isModerator) delete data.omaOriginal;
  else if ("omaOriginal" in data) data.omaOriginal = data.omaOriginal === true;
  // Cover: Nicht-Moderatoren nur Vorlagen (oder entfernen) — eine eigene URL bleibt unverändert stehen
  if (!isModerator && "coverImageUrl" in data && data.coverImageUrl && !isPresetCover(data.coverImageUrl)) delete data.coverImageUrl;

  // Abgeschlossene Saisons nehmen keine weiteren Termine auf; Challenge-Reihen keine Termine von Hand
  // (ihre Runden entstehen nur als lückenlose Kette, lib/series-schedule.ts)
  let seriesChanged = false;
  if ("seriesId" in data) {
    const current = await prisma.event.findUnique({ where: { id: eventId }, select: { seriesId: true } });
    seriesChanged = (current?.seriesId ?? null) !== (data.seriesId || null);
    if (data.seriesId && seriesChanged) {
      const target = await prisma.eventSeries.findUnique({ where: { id: data.seriesId }, select: { status: true, scheduleMode: true } });
      if (target?.status === "archived") {
        return NextResponse.json({ error: "Diese Saison ist abgeschlossen — Termine können nicht mehr hinzugefügt werden." }, { status: 409 });
      }
      if (target?.status === "planned") {
        return NextResponse.json({ error: "Diese Saison ist noch in Vorbereitung — Termine können erst nach ihrem Start hinzugefügt werden." }, { status: 409 });
      }
      if (target?.scheduleMode === "runden") {
        return NextResponse.json({ error: "In eine Challenge-Reihe lassen sich keine Termine verschieben — ihre Runden entstehen automatisch." }, { status: 409 });
      }
    }
  }

  // Feste Regeln (lib/event-rules-guard.ts, Beträge in lib/reward-rules.ts): Eventtyp = Kategorie,
  // interne Team-Events immer Training, Special nur für Mods/Admins, Turnier immer mit Sieger, Zuschauer
  // nur bei Special, höchstens 3 Umfragen. Münzen pro Match (Liga) gibt es nicht mehr.
  const stored = await prisma.event.findUnique({
    where: { id: eventId },
    select: { seriesId: true, squadId: true, category: true, type: true, status: true, placementRewardsJson: true, spectatorMode: true },
  });
  const targetSeriesId = "seriesId" in data ? data.seriesId : stored?.seriesId;
  const targetSquadId = "squadId" in data ? data.squadId : stored?.squadId;
  const targetSeries = targetSeriesId
    ? await prisma.eventSeries.findUnique({ where: { id: targetSeriesId }, select: { squadId: true, category: true, registrationGateJson: true, placementRewardsJson: true } })
    : null;
  const teamBound = !!(targetSquadId || targetSeries?.squadId);
  // Reihen-Termine haben immer den Eventtyp der Reihe — auch beim Verschieben in eine Reihe
  const inSeries = !!targetSeries;
  const ruleCat = eventRuleCategory({
    requested: category !== undefined ? category : stored?.category, seriesCategory: targetSeries?.category, inSeries, teamBound,
  });
  const categoryTouched = category !== undefined || "squadId" in data || "seriesId" in data || (inSeries && ruleCat !== stored?.category);
  if (!inSeries && category !== undefined && ruleCat !== stored?.category && !mayUseCategory(ruleCat, currentUser.role)) {
    return NextResponse.json({ error: "Special-Events können nur Mods und Admins anlegen" }, { status: 403 });
  }
  if (categoryTouched) data.category = ruleCat;
  if (categoryTouched || "type" in data) data.type = eventTypeFor(ruleCat, "type" in data ? data.type : stored?.type);
  delete data.pointsConfig;
  delete data.placementRewardsJson;
  if (body.specialRewards !== undefined || (categoryTouched && ruleCat !== stored?.category)) {
    data.placementRewardsJson = buildPlacementRewardsJson({
      category: ruleCat, role: currentUser.role, input: body.specialRewards,
      currentJson: stored?.placementRewardsJson ?? null, isSeries: false,
    });
  }
  // Offener Termin wechselt in eine andere Turnier-Reihe: Umfragesieger-Belohnung der neuen Reihe übernehmen
  if (targetSeries && targetSeriesId !== stored?.seriesId && ruleCat === "competitive" && !["finished", "archived", "cancelled"].includes(stored?.status ?? "")) {
    data.placementRewardsJson = buildPlacementRewardsJson({
      category: ruleCat, role: currentUser.role, input: null, currentJson: targetSeries.placementRewardsJson, isSeries: false,
    });
  }
  const sanitizedPolls = pollsConfigJson !== undefined ? sanitizePollsForRules(pollsConfigJson) : undefined;

  // Sichtbarkeit / geplante Veröffentlichung
  if ("publishAt" in data) {
    const at = data.publishAt ? new Date(data.publishAt) : null;
    if (at && isNaN(at.getTime())) return NextResponse.json({ error: "Ungültiger Veröffentlichungszeitpunkt" }, { status: 400 });
    data.publishAt = at;
  }
  delete data.hiddenByModAt;
  delete data.approvalNote;
  if ("hidden" in data) {
    data.hidden = data.hidden === true;
    const current = await prisma.event.findUnique({
      where: { id: eventId }, select: { hidden: true, hiddenByModAt: true, series: { select: { hiddenByModAt: true } } },
    });
    // Von einem Mod ausgeblendet (direkt oder über die Reihe): nur Mods dürfen wieder einblenden
    if (!data.hidden && !isModerator && (current?.hiddenByModAt || current?.series?.hiddenByModAt)) {
      return NextResponse.json({ error: "Ein Mod hat dieses Event ausgeblendet. Nur ein Mod kann es wieder einblenden." }, { status: 403 });
    }
    // Nur ein echter Wechsel sichtbar → ausgeblendet durch einen Mod sperrt den Ersteller aus (ein Mod,
    // der nur andere Felder eines vom Ersteller ausgeblendeten Events speichert, ändert daran nichts)
    if (isModerator && data.hidden && !current?.hidden) data.hiddenByModAt = new Date();
    if (isModerator && !data.hidden) data.hiddenByModAt = null;
    if (!data.hidden) {
      if (current?.hidden) {
        // Unsichtbar → sichtbar: jetzt ankündigen (Discord-Event, Kanal-Post, Push) — vorher passierte
        // beim nachträglichen Sichtbarschalten gar nichts. Läuft nach der Antwort; publishEvent prüft
        // selbst, ob das Event dann wirklich sichtbar ist, und überspringt bereits erledigte Schritte.
        data.publishAt = null;
        after(() => publishEvent(eventId));
      }
    }
  }

  if ("checkInEnabled" in data) {
    data.checkInEnabled = data.checkInEnabled === true;
    // Challenge-Reihen (asynchrone Runden) haben keinen Check-in
    if (data.checkInEnabled && targetSeriesId) {
      const s = await prisma.eventSeries.findUnique({ where: { id: targetSeriesId }, select: { scheduleMode: true } });
      if (s?.scheduleMode === "runden") data.checkInEnabled = false;
    }
  }
  // Event-Typ (Turnier ↔ Community-Event, lib/event-placement.ts): nur gültige Werte und nur, solange
  // das Event noch nicht abgeschlossen ist — sonst passten Platzierung/Belohnungen nicht mehr zum Typ.
  if ("type" in data) {
    const kind = parseEventKind(data.type);
    if (!kind) {
      delete data.type;
    } else {
      const current = await prisma.event.findUnique({ where: { id: eventId }, select: { type: true, completionData: true } });
      if (current && current.type !== kind && current.completionData) {
        return NextResponse.json({ error: "Der Event-Typ kann nach dem Abschluss nicht mehr geändert werden." }, { status: 409 });
      }
      data.type = kind;
    }
  }

  if ("checkInMinutes" in data) data.checkInMinutes = sanitizeCheckInMinutes(data.checkInMinutes);

  if (twitchClipUrl !== undefined) data.twitchClipUrl = twitchClipUrl || null;
  if (discordChannelId !== undefined && isModerator) data.discordChannelId = discordChannelId;
  if (genre !== undefined) data.genre = genre || null;
  // Spiel gewechselt und kein Genre (Wanderpokal) ausgewählt → Vorschlag aus den Spielgenres, wenn eindeutig
  if (typeof data.game === "string" && genre === undefined) {
    const derived = await eventGenreForGameName(data.game);
    if (derived) data.genre = derived;
  }
  if (spectatorMode !== undefined || categoryTouched) data.spectatorMode = spectatorModeFor(ruleCat, spectatorMode === undefined ? stored?.spectatorMode : spectatorMode === true);
  if (spectatorRewardJson !== undefined) data.spectatorRewardJson = null; // Zuschauer bekommen immer 20 Münzen
  if (pollsConfigJson !== undefined) data.pollsConfigJson = sanitizedPolls ? (typeof sanitizedPolls === "string" ? sanitizedPolls : JSON.stringify(sanitizedPolls)) : null;
  if (seriesEventConfigJson !== undefined) data.seriesEventConfigJson = seriesEventConfigJson || null;

  // Teilnehmer aus Event entfernen (Moderator-Aktion)
  if (removeUserId) {
    await prisma.eventRegistration.deleteMany({ where: { eventId, userId: removeUserId } });
    await revokeApproval(eventId, removeUserId);
    // Frei gewordener Platz → Erster der Warteliste rückt nach (lib/event-waitlist.ts)
    after(() => promoteFromWaitlist(eventId).catch(err => console.error("[waitlist]", err)));
    return NextResponse.json({ ok: true });
  }

  // Bestätigung/Nachweis: null = wie die Reihe bzw. ohne. Fällt die Bestätigung weg (abgeschaltet, Eventtyp
  // gewechselt …), entscheidet der Verwalter vorher über die offenen Anfragen.
  delete data.registrationGateJson;
  if (registrationGate !== undefined) data.registrationGateJson = gateToJson(registrationGate, { keepOff: inSeries });
  const losing = await openRequestsLosingGate({ id: eventId }, {
    ...(data.category !== undefined && { category: data.category }),
    ...(data.type !== undefined && { type: data.type }),
    ...(data.game !== undefined && { game: data.game }),
    ...(data.teamMode !== undefined && { teamMode: data.teamMode }),
    ...("squadId" in data && { squadId: data.squadId }),
    ...(data.registrationGateJson !== undefined && { registrationGateJson: data.registrationGateJson }),
    series: targetSeries,
  });
  if (losing.count > 0 && !isSettleDecision(openRequests)) return NextResponse.json(settleQuestion(losing.count), { status: 409 });
  const settleOpen = () => (losing.count > 0 && isSettleDecision(openRequests) ? settleRequests(losing.eventIds, openRequests, currentUser.id) : Promise.resolve());

  // Challenge: Meldefrist nach dem Ende (lib/report-grace.ts)
  if ("reportGraceHours" in data) data.reportGraceHours = sanitizeReportGrace(data.reportGraceHours);
  // Automatischer Abschluss: den Schalter setzen nur Mods; Halt und Prüfzeit laufen über [id]/auto-complete und den Cron
  delete data.autoCompleteHold;
  delete data.autoCompleteNoticeAt;
  if (!isModerator) delete data.autoComplete;
  else if ("autoComplete" in data) data.autoComplete = typeof data.autoComplete === "boolean" ? data.autoComplete : null;

  // Anmeldeschluss (optional, vor dem Start)
  if ("registrationClosesAt" in data) {
    const at = data.registrationClosesAt ? new Date(data.registrationClosesAt) : null;
    if (at && isNaN(at.getTime())) return NextResponse.json({ error: "Ungültiger Anmeldeschluss" }, { status: 400 });
    data.registrationClosesAt = at;
  }

  // Status wird aus einem bereits abgeschlossenen Zustand VOR die Spielphase zurückgesetzt (z.B.
  // "finished"/"umfrage" → "active"/"open"): ALLE vorher vergebenen Punkte/Belohnungen dieses
  // Abschlusses rückgängig machen (inkl. Teilnahme-/Platzierungs-/Zuschauer-Basis-Belohnungen) und
  // completionData löschen, damit sie nicht doppelt vergeben werden, wenn das Event beim nächsten Mal
  // erneut abgeschlossen wird.
  // Ein Wechsel INNERHALB der bereits abgeschlossenen Zustände ("finished" <-> "umfrage") ist davon
  // bewusst ausgenommen — die Spielphase gilt in beiden Fällen weiterhin als abgeschlossen, daher bleibt
  // completionData (inkl. Finaler Platzierung, Begründung und Disqualifikationen) unangetastet erhalten.
  // Status von Hand: nur Mods. "Umfragephase"/"Beendet" entstehen ausschließlich durch den Abschluss
  // (Belohnungen, Meldungen, Discord-Post) — von Hand gesetzt blieb das Event ohne all das hängen.
  if (!isModerator) delete data.status;
  if (data.status !== undefined) {
    const current = await prisma.event.findUnique({ where: { id: eventId }, select: { status: true, completionData: true } });
    if ((data.status === "finished" || data.status === "umfrage") && current?.status !== data.status && !current?.completionData) {
      return NextResponse.json({ error: "Beendet wird ein Event über „Event abschließen“, damit Belohnungen und Meldungen rausgehen." }, { status: 409 });
    }
    const revertsPastGamePhase = data.status === "active" || data.status === "open";
    if (current?.completionData && current.status !== data.status && revertsPastGamePhase) {
      await revertEventCompletion(eventId, { includeBaseRewards: true });
      // Bewusst wieder geöffnet: nicht gleich automatisch neu abschließen
      data.autoCompleteHold = HOLD_MANUAL;
    }
  }

  // Runden einer Reihe bleiben lückenlos: geändertes Ende/Start verschiebt die angrenzende Runde mit
  // (lib/series-schedule-server.ts). Der Soll-Platz (slotIndex) ändert sich hier nie — außer der Termin
  // wechselt die Reihe: dann gilt er in der neuen Reihe als Sondertermin (sonst falscher/doppelter Platz).
  delete data.slotIndex;
  if (seriesChanged) data.slotIndex = null;
  if (data.startAt !== undefined || endAt !== undefined) {
    const chain = await checkRoundChain(eventId, {
      ...(data.startAt && { startAt: new Date(data.startAt) }),
      ...(endAt !== undefined && { endAt: data.endAt }),
    });
    if (chain.error) return NextResponse.json({ error: chain.error }, { status: 400 });
    await chain.apply();
    // Mitverschobene Nachbar-Runden: Discord/Spielwahl ebenfalls nachziehen
    for (const id of chain.changedIds) after(() => syncRescheduledEvent(id));

    // Verschoben: alles, was an der alten Zeit hing, nachziehen (lib/event-reschedule.ts) — sonst blieben
    // Discord-Event, Erinnerung, Anmeldeschluss und Spielwahl auf dem alten Termin
    const before = await prisma.event.findUnique({ where: { id: eventId }, select: { startAt: true, endAt: true, registrationClosesAt: true } });
    if (before) {
      const next = {
        startAt: data.startAt ? new Date(data.startAt) : before.startAt,
        endAt: endAt !== undefined ? (data.endAt as Date | null) : before.endAt,
      };
      if (scheduleChanged(before, next)) {
        const requestedReg = "registrationClosesAt" in data ? (data.registrationClosesAt as Date | null) : undefined;
        Object.assign(data, rescheduleFields(before, next, requestedReg));
        after(() => syncRescheduledEvent(eventId));
      }
    }
  }

  // Abgeschlossenes Event zählt nach der Änderung für einen anderen Wanderpokal → nach der Antwort neu berechnen
  after(await trackWanderpokalChange({ id: eventId }));

  // Wenn seriesScope === "all", Titel + Beschreibung für alle Events der Reihe übernehmen
  if (seriesScope === "all") {
    const current = await prisma.event.findUnique({ where: { id: eventId }, select: { seriesId: true } });
    if (current?.seriesId) {
      const seriesUpdate: { title?: string; description?: string | null } = {};
      if (data.title       !== undefined) seriesUpdate.title       = data.title;
      if (data.description !== undefined) seriesUpdate.description = data.description;
      if (Object.keys(seriesUpdate).length > 0) {
        await prisma.event.updateMany({
          where: { seriesId: current.seriesId },
          data: seriesUpdate,
        });
      }
      // Weitere Felder (status, pointReward etc.) nur für dieses Event
      const singleFields: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(data)) {
        if (!Object.keys(seriesUpdate).includes(k)) singleFields[k] = v;
      }
      if (Object.keys(singleFields).length > 0) {
        await prisma.event.update({ where: { id: eventId }, data: singleFields });
      }
      await settleOpen();
      return NextResponse.json({ ok: true, scope: "all" });
    }
  }

  // OMA Blocks: Challenge braucht ein Ende — vor dem Speichern prüfen (siehe Block unten)
  const blocks = blocksBody !== undefined ? sanitizeBlocksEventConfig(blocksBody, !isModerator) : null;
  if (blocks?.kind === "challenge") {
    const effectiveEnd = endAt !== undefined ? data.endAt : (await prisma.event.findUnique({ where: { id: eventId }, select: { endAt: true } }))?.endAt;
    if (!effectiveEnd) return NextResponse.json({ error: "Eine OMA-Blocks-Challenge braucht ein Ende" }, { status: 400 });
  }

  const event = await prisma.event.update({ where: { id: eventId }, data });
  await settleOpen();
  // Umfrage-Einstellung geändert: früher vorab angelegte, unbenutzte Umfragen verwerfen — sie entstehen
  // zum Ende der Spielphase neu, dann mit der neuen Einstellung (lib/event-polls.ts)
  if (pollsConfigJson !== undefined && !["umfrage", "finished", "archived"].includes(event.status)) {
    await discardUnusedPolls(eventId).catch(() => {});
  }

  // OMA-Blocks-Einstellungen (nur bei game "OMA Blocks", siehe EventEditClient.tsx). Die Art lässt sich
  // nicht wechseln; ein Turnier ist nur vor dem Start änderbar, eine Challenge bis zur Abrechnung.
  if (blocks && event.game === BLOCKS_GAME) {
    const [tournament, challenge] = await Promise.all([
      prisma.blocksTournament.findUnique({ where: { eventId }, select: { id: true } }),
      prisma.blocksChallenge.findUnique({ where: { eventId }, select: { id: true } }),
    ]);
    if (tournament) {
      await prisma.blocksTournament.updateMany({
        where: { id: tournament.id, stage: "pending" },
        data: { groupRounds: blocks.groupRounds, finalRounds: blocks.finalRounds, advancePerGroup: blocks.advancePerGroup },
      });
    } else if (challenge) {
      await prisma.blocksChallenge.updateMany({
        where: { id: challenge.id, finalizedAt: null },
        data: {
          metric: blocks.metric,
          goal: blocks.goal,
          minContribution: blocks.minContribution,
          rewardCoins: blocks.rewardCoins,
          rewardRankPoints: blocks.rewardRankPoints,
        },
      });
    } else if (blocks.kind === "tournament") {
      await prisma.blocksTournament.create({
        data: { eventId, groupRounds: blocks.groupRounds, finalRounds: blocks.finalRounds, advancePerGroup: blocks.advancePerGroup },
      });
    } else {
      await prisma.blocksChallenge.create({
        data: {
          eventId,
          metric: blocks.metric,
          goal: blocks.goal,
          minContribution: blocks.minContribution,
          rewardCoins: blocks.rewardCoins,
          rewardRankPoints: blocks.rewardRankPoints,
        },
      });
    }
  }

  // Höchstzahl erhöht oder aufgehoben → Warteliste nachrücken lassen
  if ("maxPlayers" in data) after(() => promoteFromWaitlist(eventId).catch(err => console.error("[waitlist]", err)));

  return NextResponse.json(event);
}

export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const eventId = searchParams.get("eventId");
  if (!eventId) return NextResponse.json({ error: "eventId fehlt" }, { status: 400 });
  // Mods immer; Ersteller/Captains nur, solange noch nichts ausgezahlt wurde (kein Abschluss) —
  // sonst müssten Belohnungen zurückgebucht werden, das bleibt Mods vorbehalten.
  const currentUser = await requireEventManager(eventId);
  if (!hasMinRole(currentUser.role, "moderator")) {
    const ev = await prisma.event.findUnique({ where: { id: eventId }, select: { completionData: true } });
    if (ev?.completionData) {
      return NextResponse.json({ error: "Abgeschlossene Events kann nur ein Mod löschen." }, { status: 403 });
    }
  }

  // Absage (Event hat noch nicht begonnen): Angemeldete vorher benachrichtigen — sonst erfahren sie
  // davon nur, wenn das Event plötzlich aus ihrer Liste verschwindet. Der Veranstalter selbst nicht.
  const upcoming = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      title: true, startAt: true, slotIndex: true, seriesId: true, registrations: { select: { userId: true } },
      registrationRequests: { where: { status: { in: OPEN_REQUEST_STATUSES } }, select: { userId: true } },
      series: { select: { scheduleMode: true, scheduleJson: true } },
    },
  });
  const now = new Date();

  // Fester Termin einer Reihe fällt aus: Platz als ausgefallen merken, sonst legt die Terminplanung
  // ihn gleich wieder an (lib/series-schedule.ts). Runden werden dagegen nachgezogen (lückenlose Kette).
  if (upcoming?.seriesId && upcoming.slotIndex != null && upcoming.series?.scheduleMode === "termine") {
    const schedule = parseSchedule(upcoming.series.scheduleJson);
    if (schedule && !schedule.skippedSlots.includes(upcoming.slotIndex)) {
      schedule.skippedSlots = [...schedule.skippedSlots, upcoming.slotIndex].sort((a, b) => a - b);
      await prisma.eventSeries.update({ where: { id: upcoming.seriesId }, data: { scheduleJson: serializeSchedule(schedule) } });
    }
  }

  await deleteEventRecord(eventId);

  if (upcoming && upcoming.startAt > now) {
    const recipients = [...new Set([...upcoming.registrations, ...upcoming.registrationRequests].map((r) => r.userId))].filter((id) => id !== currentUser.id);
    if (recipients.length > 0) {
      const when = formatBerlinDateTime(upcoming.startAt, { weekday: "short", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });
      // Regel "event_cancelled" (Admin → Benachrichtigungen)
      await dispatchNotification("event_cancelled", {
        users: recipients,
        placeholders: { "{eventName}": upcoming.title, "{date}": when },
        urlOverride: "/events", skipDiscordChannel: true,
      }).catch(() => {});
    }
  }

  return NextResponse.json({ ok: true });
}
