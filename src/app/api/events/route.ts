import { gateToJson } from "@/lib/registration-gate";
import { eventGenreForGameName } from "@/lib/games/event-genre-server";
import { sanitizeScoreFactors, SCORE_FACTOR_FORMAT } from "@/lib/score-factor";
import { linkProposalEvent } from "@/lib/event-proposal-service";
import { NextRequest, NextResponse, after } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { canManageSeries, getCaptainedSquadIds, getSessionUser, hasMinRole } from "@/lib/roles";
import { getCommunityLimits } from "@/lib/community-event-limits";
import { APPROVAL_APPROVED, assertCreatorQuota, CreatorLimitError, initialApprovalStatus } from "@/lib/community-events";
import { parseTeamModeFields } from "@/lib/teams-shared";
import { parseTermTemplate, seriesInheritKeys, templateTeamFields } from "@/lib/series-term-template";
import { sanitizeReportGrace } from "@/lib/report-grace";
import { sanitizeCheckInMinutes } from "@/lib/checkin";
import { parseTournamentTemplate, templateEventFields } from "@/lib/series-seasons";
import { VALID_FORMAT_VALUES } from "@/lib/tournament-formats";
import { EventCategory, EventGenre } from "@prisma/client";
import { publishEvent } from "@/lib/event-publish";
import { allowedCoverUrl } from "@/lib/event-cover-presets";
import { BLOCKS_GAME, sanitizeBlocksEventConfig } from "@/lib/blocks/event-config";
import { RESULT_SCORE_FIELD, isResultGoalFormat, sanitizeCommunityGoal, supportsCommunityGoal } from "@/lib/community-goal";
import { supportsMatchWin } from "@/lib/tournaments/stat-rounds";
import {
  applyGoalAllowance, buildPlacementRewardsJson, eventTypeFor, goalAllowance, mayUseCategory, eventRuleCategory,
  sanitizePollsForRules, spectatorModeFor,
} from "@/lib/event-rules-guard";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const category = searchParams.get("category");
  const genre = searchParams.get("genre");

  const where: Record<string, unknown> = { hidden: false };
  if (status) where.status = status;
  if (category) where.category = category;
  if (genre) where.genre = genre;

  const events = await prisma.event.findMany({
    where,
    include: { _count: { select: { registrations: { where: { role: "player" } } } } },
    orderBy: { startAt: "asc" },
  });
  return NextResponse.json(events);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  }
  const body = await req.json();
  const {
    title, description, game: bodyGame, genre, category, startAt, endAt, maxPlayers: bodyMaxPlayers, type, seriesId,
    discordChannelId, spectatorMode, hidden, registrationLocked, squadId,
    format: bodyFormat, statFields: bodyStatFields, statConfig: bodyStatConfig,
  } = body;

  const series = seriesId
    ? await prisma.eventSeries.findUnique({
        where: { id: seriesId },
        select: { fixedFormat: true, fixedGame: true, discordChannelId: true, termTemplateJson: true, placementRewardsJson: true, seriesStatConfig: true, squadId: true, status: true, tournamentTemplateJson: true, approvalStatus: true, scheduleMode: true, category: true },
      })
    : null;
  if (seriesId && !series) return NextResponse.json({ error: "Eventreihe nicht gefunden" }, { status: 400 });
  // Termin einer Reihe: was nicht ausdrücklich abweicht, kommt aus der Reihe (lib/series-term-template.ts)
  const inherit = seriesInheritKeys(series ? body.inheritFromSeries : null);
  const termTpl = inherit.has("players") ? parseTermTemplate(series?.termTemplateJson) : null;
  const game: string | null | undefined = inherit.has("game") && series?.fixedGame ? series.fixedGame : bodyGame;
  const maxPlayers = termTpl ? (termTpl.team ? null : termTpl.maxPlayers) : bodyMaxPlayers;
  if (series?.status === "archived") {
    return NextResponse.json({ error: "Diese Saison ist abgeschlossen — neue Termine gehören in die aktuelle Saison." }, { status: 409 });
  }
  if (series?.status === "planned") {
    return NextResponse.json({ error: "Diese Saison ist noch in Vorbereitung — ihre Termine entstehen, sobald sie startet." }, { status: 409 });
  }
  // Challenge-Reihe: Runden entstehen nur automatisch als lückenlose Kette (lib/series-schedule.ts)
  if (series?.scheduleMode === "runden") {
    return NextResponse.json({ error: "Einer Challenge-Reihe lassen sich keine Termine von Hand hinzufügen — ihre Runden entstehen automatisch." }, { status: 409 });
  }

  // Jeder eingeloggte User darf Events erstellen (Community-Events). Nicht-Moderatoren:
  //   - Team-Bindung (squadId) nur an Teams, die sie als Captain/Co-Captain leiten
  //   - Termine nur in Reihen, die sie selbst angelegt haben
  //   - Mengenlimits (offene Einzel-Events / aktive Reihen) und gekappte Belohnungen
  //   - Discord/Push erst nach Mod-Freigabe (approvalStatus "pending")
  const currentUser = await getSessionUser();
  if (!currentUser) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const isModerator = hasMinRole(currentUser.role, "moderator");
  const limits = isModerator ? null : await getCommunityLimits();
  const captained = isModerator ? [] : await getCaptainedSquadIds(currentUser.id);
  // Feste Regeln (lib/event-rules-guard.ts): Eventtyp = Kategorie, interne Team-Events immer Training,
  // Special nur für Mods/Admins, Turnier immer mit Sieger, Zuschauer nur bei Special
  const teamBound = !!(squadId || series?.squadId);
  // Termine einer Reihe bekommen immer den Eventtyp der Reihe
  const ruleCat = eventRuleCategory({ requested: category, seriesCategory: series?.category, inSeries: !!series, teamBound });
  if (!series && !mayUseCategory(ruleCat, currentUser.role)) {
    return NextResponse.json({ error: "Special-Events können nur Mods und Admins anlegen" }, { status: 403 });
  }
  const eventType = eventTypeFor(ruleCat, type);
  if (!isModerator) {
    if (squadId && !captained.includes(squadId)) return NextResponse.json({ error: "Nur Captain oder Co-Captain können Events für dieses Team anlegen" }, { status: 403 });
    if (seriesId && !(await canManageSeries(currentUser, seriesId))) {
      return NextResponse.json({ error: "Keine Berechtigung für diese Eventreihe" }, { status: 403 });
    }
    try {
      if (body.newSeries) await assertCreatorQuota(currentUser.id, "series", limits!);
      else if (!seriesId) await assertCreatorQuota(currentUser.id, "event", limits!);
    } catch (err) {
      if (err instanceof CreatorLimitError) return NextResponse.json({ error: err.message }, { status: err.status });
      throw err;
    }
  }
  // Belohnungsbeträge sind fest (lib/reward-rules.ts): Zuschauer bekommen immer 20 Münzen, Umfragen
  // höchstens 3, Special-Werte nur nach Rolle (lib/event-rules-guard.ts)
  const pollsConfigJson = sanitizePollsForRules(body.pollsConfigJson);
  const placementRewardsJson = buildPlacementRewardsJson({
    category: ruleCat, role: currentUser.role, input: body.specialRewards, currentJson: series?.placementRewardsJson ?? null, isSeries: false,
  });
  // Freigabe: Termine einer bereits freigegebenen Reihe brauchen keine eigene Freigabe mehr
  const approvalStatus = !isModerator && series?.approvalStatus === APPROVAL_APPROVED
    ? APPROVAL_APPROVED
    : initialApprovalStatus(isModerator);

  if (typeof title !== "string" || !title.trim() || !startAt) {
    return NextResponse.json({ error: "Titel und Datum sind Pflichtfelder" }, { status: 400 });
  }

  const startDate = new Date(startAt);
  const endDate = endAt ? new Date(endAt) : null;
  if (isNaN(startDate.getTime()) || (endDate && isNaN(endDate.getTime()))) {
    return NextResponse.json({ error: "Ungültiges Datum" }, { status: 400 });
  }
  if (endDate && endDate <= startDate) {
    return NextResponse.json({ error: "Ende muss nach dem Start liegen" }, { status: 400 });
  }
  const maxPlayersValue = maxPlayers === null || maxPlayers === undefined || maxPlayers === "" ? null : Number(maxPlayers);
  if (maxPlayersValue !== null && (!Number.isInteger(maxPlayersValue) || maxPlayersValue < 2)) {
    return NextResponse.json({ error: "Max. Spieler muss eine ganze Zahl ab 2 sein" }, { status: 400 });
  }
  // Team-Modus (lib/team-entries.ts): nur bei Turnieren; maxPlayers entfällt, stattdessen maxTeams
  const teamFields = termTpl && eventType === "tournament" ? templateTeamFields(termTpl) : parseTeamModeFields(body, eventType === "tournament");
  if ("error" in teamFields) return NextResponse.json({ error: teamFields.error }, { status: 400 });

  if (category && !(Object.values(EventCategory) as string[]).includes(category)) {
    return NextResponse.json({ error: "Unbekannte Kategorie" }, { status: 400 });
  }
  if (genre && !(Object.values(EventGenre) as string[]).includes(genre)) {
    return NextResponse.json({ error: "Unbekanntes Genre" }, { status: 400 });
  }
  // Genre kommt aus der Spieleliste, wenn keins gesetzt ist (der Assistent fragt es nicht mehr ab);
  // Kategorie: Altwerte Casual/Community → Fun (lib/event-category.ts)
  // Das Genre bestimmt den Wanderpokal: die Auswahl im Formular gilt; ohne Auswahl der Vorschlag aus den
  // Spielgenres (nur wenn eindeutig, lib/games/event-genre.ts)
  const eventGenre: EventGenre | null = genre || (await eventGenreForGameName(game)) || null;
  const eventCategory: EventCategory = ruleCat;
  const newSeriesName = typeof body.newSeries?.name === "string" ? body.newSeries.name.trim() : "";
  const newSeriesDescription = typeof body.newSeries?.description === "string" ? body.newSeries.description.trim() || null : null;
  if (body.newSeries && !newSeriesName) {
    return NextResponse.json({ error: "Name der neuen Eventreihe fehlt" }, { status: 400 });
  }
  if (newSeriesName && seriesId) {
    return NextResponse.json({ error: "Entweder bestehende oder neue Eventreihe angeben, nicht beides" }, { status: 400 });
  }
  // Geplante Veröffentlichung: Event bleibt bis publishAt unsichtbar und wird dann angekündigt
  const publishAtDate = body.publishAt ? new Date(body.publishAt) : null;
  if (publishAtDate && isNaN(publishAtDate.getTime())) {
    return NextResponse.json({ error: "Ungültiger Veröffentlichungszeitpunkt" }, { status: 400 });
  }
  if (publishAtDate && publishAtDate >= startDate) {
    return NextResponse.json({ error: "Die Veröffentlichung muss vor dem Event-Start liegen" }, { status: 400 });
  }
  // Anmeldeschluss (optional): leer = Anmeldung bis zum Start
  const registrationClosesDate = body.registrationClosesAt ? new Date(body.registrationClosesAt) : null;
  if (registrationClosesDate && isNaN(registrationClosesDate.getTime())) {
    return NextResponse.json({ error: "Ungültiger Anmeldeschluss" }, { status: 400 });
  }
  const eventRules = !inherit.has("rules") && typeof body.rules === "string" && body.rules.trim() ? body.rules.trim().slice(0, 10_000) : null;
  // Streaming-Partner legen nur Mods fest (wie in den Event-Einstellungen)
  const partnerIds = isModerator && Array.isArray(body.partnerIds)
    ? (await prisma.partner.findMany({
        where: { id: { in: body.partnerIds.filter((id: unknown): id is string => typeof id === "string").slice(0, 50) } },
        select: { id: true },
      })).map(p => p.id)
    : [];
  // Nur ein zukünftiger Zeitpunkt plant etwas — ein vergangener heißt "sofort veröffentlichen"
  const scheduledPublishAt = publishAtDate && publishAtDate > new Date() ? publishAtDate : null;
  // OMA Blocks: Live-Turnier oder Community-Challenge (siehe lib/blocks/event-config.ts)
  const blocks = game === BLOCKS_GAME ? sanitizeBlocksEventConfig(body.blocks, !isModerator) : null;
  if (blocks?.kind === "challenge" && !endDate) {
    return NextResponse.json({ error: "Eine OMA-Blocks-Challenge braucht ein Ende" }, { status: 400 });
  }

  // Inherit tournament settings from series if linking to one
  let seriesFormat: string | null = null;
  let seriesStatFields: string | null = null;
  if (series) {
    if (series?.fixedFormat) seriesFormat = series.fixedFormat;
    if (series?.seriesStatConfig) {
      try {
        const { stats, eventStatFields } = JSON.parse(series.seriesStatConfig) as {
          stats?: { field: string; isWinnerStat?: boolean; isMatchWinStat?: boolean }[];
          eventStatFields?: string[];
        };
        // Bevorzugt die explizit gepflegten Event-Stat-Felder, sonst Fallback auf die Reihen-Stats
        // (ohne Sieger-Stats und Match-Win-Stats, die automatisch/aus dem Match-Win-Haken gesetzt werden)
        const fields = eventStatFields?.length
          ? eventStatFields.filter(Boolean)
          : (stats?.filter(s => !s.isWinnerStat && !s.isMatchWinStat && s.field).map(s => s.field) ?? []);
        if (fields.length) seriesStatFields = JSON.stringify(fields);
      } catch { /* skip */ }
    }
  }

  // Turnier-Einstellungen aus dem Wizard (Einzel-Event): Format, Stat-Felder und Punkte je Stat.
  // Bei Events in einer Reihe mit festem Format gewinnt die Reihe (siehe oben).
  const eventFormat = seriesFormat ?? (typeof bodyFormat === "string" && VALID_FORMAT_VALUES.includes(bodyFormat) ? bodyFormat : null);
  let eventStatFields = seriesStatFields;
  let eventStatConfigJson: string | null = null;
  // Community-Ziele: nur Mods; bei Training auch Captain/Co-Captain des Teams, dann ohne Münzen
  const goalRule = goalAllowance({ role: currentUser.role, category: ruleCat, isTeamCaptain: !!squadId && captained.includes(squadId) });
  if (!seriesFormat && eventFormat) {
    let raw: unknown = bodyStatFields;
    if (typeof raw === "string") { try { raw = JSON.parse(raw); } catch { raw = null; } }
    if (Array.isArray(raw)) {
      const fields = [...new Set(raw.filter((f): f is string => typeof f === "string").map(f => f.trim()).filter(Boolean))];
      if (fields.length) eventStatFields = JSON.stringify(fields);
      const stats = Array.isArray(bodyStatConfig?.stats)
        ? (bodyStatConfig.stats as { field?: unknown; pointsPer?: unknown }[])
            .filter(r => typeof r.field === "string" && fields.includes(r.field) && Number.isFinite(Number(r.pointsPer)) && Number(r.pointsPer) !== 0)
            .map(r => ({ field: r.field as string, pointsPer: Number(r.pointsPer) }))
        : [];
      // avg_stats: "niedrigster Ø gewinnt" schon ab Event-Erstellung, siehe resolveAvgDirection
      const avgDirection = eventFormat === "avg_stats" && bodyStatConfig?.avgDirection === "low" ? "low" : undefined;
      // Skill-Index / Durchschnittswerte: optionales Community-Ziel (Zähler bis zur Zielmarke), siehe lib/community-goal.ts
      const goal = supportsCommunityGoal(eventFormat) ? applyGoalAllowance(sanitizeCommunityGoal(bodyStatConfig?.goal, fields), goalRule) : null;
      // Eventpunkte je gespieltem Match und je Match Win (nur Punktewertung/Durchschnittswerte), wie im Reiter "Spielplan"
      const pts = (v: unknown) => { const n = Math.round(Number(v) * 10) / 10; return Number.isFinite(n) && n > 0 ? Math.min(n, 1000) : 0; };
      const matchPts = supportsMatchWin(eventFormat) ? {
        ...(pts(bodyStatConfig?.matchParticipationPoints) ? { matchParticipationPoints: pts(bodyStatConfig?.matchParticipationPoints) } : {}),
        ...(pts(bodyStatConfig?.matchWinPoints) ? { matchWinPoints: pts(bodyStatConfig?.matchWinPoints) } : {}),
      } : {};
      // Skill-Index: Multiplikator-Regeln (z.B. Rolle, Wellen), siehe lib/score-factor.ts
      const scoreFactors = eventFormat === SCORE_FACTOR_FORMAT ? sanitizeScoreFactors(bodyStatConfig?.scoreFactors) : [];
      if (stats.length || avgDirection || goal || scoreFactors.length || Object.keys(matchPts).length) {
        eventStatConfigJson = JSON.stringify({ stats, ...(avgDirection && { avgDirection }), ...(goal && { goal }), ...(scoreFactors.length && { scoreFactors }), ...matchPts });
      }
    }
    // Liga, K.O. & Co.: Community-Ziel auf die Tore laut Spielergebnis
    if (isResultGoalFormat(eventFormat) && bodyStatConfig?.goal) {
      const goal = applyGoalAllowance(sanitizeCommunityGoal(bodyStatConfig.goal, [RESULT_SCORE_FIELD]), goalRule);
      if (goal) eventStatConfigJson = JSON.stringify({ stats: [], goal });
    }
  }

  // Liga-Modus mit Sieg/Unentschieden-Münzen pro Match (pointsConfig { win, draw }) — Platzierungs-
  // belohnungen stehen ausschließlich in placementRewardsJson, siehe lib/placement-rewards.ts
  const matchResultPoints = (eventFormat === "round_robin" || eventFormat === "liga")
    && body.matchResultPoints && typeof body.matchResultPoints === "object"
    ? {
        win:  Math.max(0, Math.floor(Number(body.matchResultPoints.win)  || 0)),
        draw: Math.max(0, Math.floor(Number(body.matchResultPoints.draw) || 0)),
      }
    : null;
  // Seit den festen Belohnungsregeln gibt es keine Münzen pro Match mehr
  void matchResultPoints;
  const cappedMatchResultPoints = null as { win: number; draw: number } | null;

  // Check-in und Punktemodus füllt der Wizard aus der Vorlage vor (der Admin kann sie dort ändern), die
  // Gruppenphase übernimmt der Server direkt
  const templateFields = templateEventFields(
    parseTournamentTemplate(series?.tournamentTemplateJson),
    eventFormat,
    (() => { try { return eventStatFields ? JSON.parse(eventStatFields) as string[] : []; } catch { return []; } })(),
  );
  const templateGroupStageJson = templateFields.groupStageJson;
  // Community-Ziel der Reihe wird nicht kopiert — der Termin erbt es (lib/event-goal.ts)

  // Nur Specials speichern Belohnungswerte (Podium-Münzen, Umfrage-Belohnungen) — alles andere ist fest
  const rewardsData = placementRewardsJson;

  // "Neue Reihe" aus dem Wizard: Reihe und Event entstehen gemeinsam in einer Transaktion. Vorher legte
  // der Wizard die Reihe vorab separat an — scheiterte danach das Event, blieb eine leere Reihe zurück,
  // und jeder weitere Versuch erzeugte eine weitere.
  // Bestätigung/Nachweis (lib/registration-gate.ts): bei einer neuen Reihe gilt sie für die ganze Reihe,
  // Termine bestehender Reihen erben sie, solange nichts Eigenes mitkommt
  const gateJson = gateToJson(body.registrationGate, { keepOff: !!series });
  const event = await prisma.$transaction(async (tx) => {
    const createdSeriesId = newSeriesName
      ? (await tx.eventSeries.create({
          data: {
            name: newSeriesName,
            description: newSeriesDescription,
            category: eventCategory,
            // Team-Event in neuer Reihe: die ganze Reihe gehört zum Team (Anmeldung nur für Mitglieder)
            squadId: squadId || null,
            createdById: currentUser.id,
            approvalStatus: initialApprovalStatus(isModerator),
            registrationGateJson: gateJson,
          },
        })).id
      : null;
    const created = await tx.event.create({
    data: {
      title: title.trim(),
      description,
      game,
      genre:           eventGenre,
      category:        eventCategory,
      startAt: startDate,
      endAt: endDate,
      maxPlayers: teamFields.teamMode ? null : maxPlayersValue,
      ...teamFields,
      rules: eventRules,
      registrationClosesAt: registrationClosesDate,
      reportGraceHours: sanitizeReportGrace(body.reportGraceHours),
      autoComplete: isModerator && typeof body.autoComplete === "boolean" ? body.autoComplete : null,
      type:            eventType,
      seriesId:        seriesId || createdSeriesId,
      // Ankündigungskanal legen nur Mods fest (Community-Events landen im Standardkanal)
      discordChannelId: inherit.has("discord") ? (series?.discordChannelId ?? null) : isModerator ? (discordChannelId || null) : null,
      createdById:     currentUser.id,
      approvalStatus,
      // Mit geplanter Veröffentlichung in der Zukunft immer erst unsichtbar
      hidden:          hidden || scheduledPublishAt ? true : false,
      registrationLocked: registrationLocked ? true : false,
      registrationGateJson: createdSeriesId ? null : gateJson,
      // OMA Original legen nur Mods fest (lib/oma-original.ts)
      omaOriginal:     isModerator && body.omaOriginal === true,
      squadId:         squadId || null,
      spectatorMode:   spectatorModeFor(ruleCat, spectatorMode === true),
      spectatorRewardJson: null,
      pollsConfigJson: pollsConfigJson ? (typeof pollsConfigJson === "string" ? pollsConfigJson : JSON.stringify(pollsConfigJson)) : null,
      placementRewardsJson: rewardsData,
      ...(allowedCoverUrl(body.coverImageUrl, isModerator)
        ? { coverImageUrl: allowedCoverUrl(body.coverImageUrl, isModerator) }
        : {}),
      ...(eventFormat        && { format:       eventFormat }),
      ...(eventStatFields    && { statFields:   eventStatFields }),
      ...(eventStatConfigJson && { statConfigJson: eventStatConfigJson }),
      ...(scheduledPublishAt && { publishAt: scheduledPublishAt }),
      // Gruppenphase aus der Turniervorlage der Reihe (der Wizard fragt sie nicht ab)
      ...(templateGroupStageJson && { groupStageJson: templateGroupStageJson }),
      ...(cappedMatchResultPoints && { pointsConfig: JSON.stringify(cappedMatchResultPoints) }),
      ...(body.checkInEnabled === true && {
        checkInEnabled: true,
        checkInMinutes: sanitizeCheckInMinutes(body.checkInMinutes),
      }),
    },
    });

    if (partnerIds.length > 0) {
      await tx.eventPartner.createMany({ data: partnerIds.map(partnerId => ({ eventId: created.id, partnerId })) });
    }

    // OMA Blocks: Turnier bzw. Challenge gleich mit anlegen (gleiche Transaktion wie das Event)
    if (blocks?.kind === "tournament") {
      await tx.blocksTournament.create({
        data: {
          eventId: created.id,
          groupRounds: blocks.groupRounds,
          finalRounds: blocks.finalRounds,
          advancePerGroup: blocks.advancePerGroup,
        },
      });
    } else if (blocks?.kind === "challenge") {
      await tx.blocksChallenge.create({
        data: {
          eventId: created.id,
          metric: blocks.metric,
          goal: blocks.goal,
          minContribution: blocks.minContribution,
          rewardCoins: blocks.rewardCoins,
          rewardRankPoints: blocks.rewardRankPoints,
        },
      });
    }
    return created;
  });

  // Umfragen werden erst zum Ende der Spielphase angelegt (Abschluss bzw. Widget-Knopf, lib/event-polls.ts →
  // startPollsForEvent) — so gelten spätere Änderungen an der Einstellung und die Dauer zählt ab dann.

  // Unsichtbar erstellte (bzw. geplante) Events sind noch nicht veröffentlicht — keine Discord-
  // Ankündigung/Scheduled Event/Push, bis sie sichtbar geschaltet werden (manuell oder per publishAt).
  // Die Veröffentlichung läuft nach der Antwort (after), damit ein langsamer Push-Versand das Anlegen
  // nicht ins Timeout treibt; Fehler protokolliert publishEvent je Schritt (siehe lib/event-publish.ts).
  if (!event.hidden) after(() => publishEvent(event.id));
  // Aus einem Event-Vorschlag im Community-Board: verknüpfen und die Interessierten einladen
  if (typeof body.proposalId === "string" && body.proposalId) {
    const proposalId = body.proposalId.slice(0, 40);
    after(() => linkProposalEvent(currentUser, proposalId, { id: event.id, title: event.title, startAt: event.startAt })
      .catch(err => console.error("[event-proposal]", err)));
  }

  return NextResponse.json(event, { status: 201 });
}
