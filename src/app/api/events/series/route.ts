import { eventGenreForGameName } from "@/lib/games/event-genre-server";
import {
  applyGoalAllowance, buildPlacementRewardsJson, eventTypeFor, goalAllowance, mayUseCategory, ruleCategory,
  sanitizePollsForRules, sanitizeStatConfigForRules, spectatorModeFor,
} from "@/lib/event-rules-guard";
import type { EventCategory } from "@prisma/client";
import { NextRequest, NextResponse, after } from "next/server";
import { getSessionUser, requireModeratorOrSquadCaptain, hasMinRole } from "@/lib/roles";
import { getCommunityLimits } from "@/lib/community-event-limits";
import { assertCreatorQuota, CreatorLimitError, initialApprovalStatus } from "@/lib/community-events";
import { parseTournamentTemplate, serializeTournamentTemplate, templateEventFields } from "@/lib/series-seasons";
import { SEASON_PLANNED, assignMovedEvents, serializePlannedStart, takeOverPendingMoves } from "@/lib/series-planned-season";
import { prisma } from "@/lib/prisma";
import { previewTerms, sanitizeSchedule, scheduleProblem, serializeSchedule } from "@/lib/series-schedule";
import { ensureSeriesSchedule } from "@/lib/series-schedule-server";
import { sanitizeTermTemplate, templateTermFields } from "@/lib/series-term-template";
import { teamModeProblem } from "@/lib/teams-shared";
import { gateToJson } from "@/lib/registration-gate";
import { publishEvent } from "@/lib/event-publish";
import { allowedCoverUrl } from "@/lib/event-cover-presets";
import { seriesEventStatFieldsFromConfig, seriesTermStatFields } from "@/lib/series-stat-fields";
import { parseGameVoteConfig, sanitizeGameVoteConfig } from "@/lib/game-vote/rules";
import { createGameVote } from "@/lib/game-vote/service";
import { sanitizeGenrePlan } from "@/lib/game-vote/genre-plan";

export async function GET() {
  const series = await prisma.eventSeries.findMany({
    where: { hidden: false, status: { not: "planned" } },
    orderBy: { name: "asc" },
    include: { _count: { select: { events: true } } },
  });
  return NextResponse.json(series);
}

export async function POST(req: NextRequest) {
  const rawBody = await req.json();
  // Jeder eingeloggte User darf Reihen anlegen (Community-Reihen). Eine Team-Bindung nur an Teams, die
  // er als Captain/Co-Captain leitet. Nicht-Moderatoren: Limit aktiver Reihen, gekappte Belohnungen, Discord/Push
  // erst nach Mod-Freigabe.
  const currentUser = rawBody.squadId ? await requireModeratorOrSquadCaptain(rawBody.squadId) : await getSessionUser();
  if (!currentUser) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const isModerator = hasMinRole(currentUser.role, "moderator");
  const limits = isModerator ? null : await getCommunityLimits();
  if (limits) {
    try {
      await assertCreatorQuota(currentUser.id, "series", limits);
    } catch (err) {
      if (err instanceof CreatorLimitError) return NextResponse.json({ error: err.message }, { status: err.status });
      throw err;
    }
    // Ankündigungskanal legen nur Mods fest
    delete rawBody.discordChannelId;
  }
  // Feste Regeln (lib/event-rules-guard.ts, Beträge in lib/reward-rules.ts): Eventtyp = Kategorie,
  // Team-Reihen immer Training, Special nur für Mods/Admins, Turnier immer mit Sieger, Zuschauer nur bei
  // Special, höchstens 3 Umfragen, Tabelle ohne Münzen und ohne Übertragung auf die Rangliste.
  const teamBound = !!rawBody.squadId;
  const ruleCat = ruleCategory(rawBody.category, teamBound);
  if (!mayUseCategory(ruleCat, currentUser.role)) {
    return NextResponse.json({ error: "Special-Reihen können nur Mods und Admins anlegen" }, { status: 403 });
  }
  const body = rawBody;
  const seriesEventType = eventTypeFor(ruleCat, rawBody.eventType);
  const eventPlacementJson = (json: string | null) => json;
  const {
    name, description,
    category, genre, fixedGame, fixedFormat, discordChannelId,
    pollsConfigJson, seriesStatConfig: rawStatConfig,
    hidden, registrationLocked, squadId,
    spectatorMode,
    groupId, tournamentTemplateJson,
  } = body;

  if (!name?.trim()) return NextResponse.json({ error: "Name fehlt" }, { status: 400 });
  // Genre aus der Spieleliste, wenn keins gesetzt ist; Kategorie-Altwerte → Fun
  const seriesGenre = genre || (await eventGenreForGameName(fixedGame)) || null;
  void category;
  const seriesCategory: EventCategory = ruleCat;
  const statCfgSanitized = sanitizeStatConfigForRules(rawStatConfig, ruleCat, null);
  const seriesStatConfig = statCfgSanitized == null ? null : typeof statCfgSanitized === "string" ? statCfgSanitized : JSON.stringify(statCfgSanitized);
  const coverUrl = allowedCoverUrl(rawBody.coverImageUrl, isModerator);
  // Terminplanung (lib/series-schedule.ts): Ablaufart, Regel und erster Termin. Ohne Planung entsteht
  // nur die Reihe (z.B. "Keine feste Regel" ohne ersten Termin).
  const schedule = rawBody.schedule ? sanitizeSchedule(rawBody.schedule) : null;
  if (rawBody.schedule && !schedule) return NextResponse.json({ error: "Ablaufart oder erster Termin fehlt" }, { status: 400 });
  // Automatischer Abschluss der Runden: nur Mods
  if (schedule && !isModerator) schedule.autoComplete = false;
  const scheduleError = schedule ? scheduleProblem(schedule) : null;
  if (scheduleError) return NextResponse.json({ error: scheduleError }, { status: 400 });
  // Ohne Regel ist der erste Termin optional — dann legt die Reihe noch keinen Termin an
  const createFirst = !!schedule && (schedule.rhythm !== null || rawBody.createFirstEvent !== false);

  const placementJson     = buildPlacementRewardsJson({ category: ruleCat, role: currentUser.role, input: rawBody.specialRewards, currentJson: null, isSeries: true });
  const pollsSanitized    = pollsConfigJson != null ? sanitizePollsForRules(pollsConfigJson) : null;
  const pollsJson         = pollsSanitized == null ? null : typeof pollsSanitized === "string" ? pollsSanitized : JSON.stringify(pollsSanitized);
  const spectatorJson     = null as string | null; // Zuschauer bekommen immer 20 Münzen
  const spectatorEnabled  = spectatorModeFor(ruleCat, spectatorMode === true);
  // Termin-Vorlage (lib/series-term-template.ts): Spieler-Limit, Zuschauer und Team-Modus (nur bei Turnieren)
  const teamOn = seriesEventType === "tournament" && rawBody.teamMode === true;
  const teamProblem = teamOn ? teamModeProblem({ teamMode: true, teamSize: Number(rawBody.teamSize) || null, teamMaxRoster: rawBody.teamMaxRoster ? Number(rawBody.teamMaxRoster) : null, maxTeams: null }) : null;
  if (teamProblem) return NextResponse.json({ error: teamProblem }, { status: 400 });
  const termTpl = sanitizeTermTemplate({
    maxPlayers: rawBody.maxPlayers ?? null,
    spectatorMode: spectatorEnabled,
    spectatorReward: spectatorJson ? JSON.parse(spectatorJson) : undefined,
    team: teamOn ? { size: rawBody.teamSize, maxRoster: rawBody.teamMaxRoster ?? null } : null,
  });
  // Turniervorlage für alle Termine der Reihe (Gruppenphase, Check-in, Punktemodus)
  const template = parseTournamentTemplate(
    typeof tournamentTemplateJson === "string" ? tournamentTemplateJson : tournamentTemplateJson ? JSON.stringify(tournamentTemplateJson) : null,
  );
  // Keine Münzen pro Match mehr; Community-Ziele nur Mods, bei Training auch Captains (ohne Münzen)
  template.matchResultPoints = null;
  template.communityGoal = applyGoalAllowance(template.communityGoal ?? null, goalAllowance({ role: currentUser.role, category: ruleCat, isTeamCaptain: teamBound }));
  const templateJson = serializeTournamentTemplate(template);
  const templateFields = seriesEventType === "tournament"
    ? templateEventFields(template, fixedFormat, seriesEventStatFieldsFromConfig(typeof seriesStatConfig === "string" ? seriesStatConfig : seriesStatConfig ? JSON.stringify(seriesStatConfig) : null))
    : {};

  // Folgesaison vorbereiten (status "planned", lib/series-planned-season.ts): während die laufende Saison
  // noch läuft. Startet automatisch mit dem Abschluss der laufenden Saison — bis dahin keine Termine.
  const planned = rawBody.planned === true;
  // Spielwahl: Mitglieder stimmen über das Spiel jedes Termins ab (nur Mods, nur ohne festes Spiel)
  const gameVoteJson = isModerator && rawBody.gameVote && typeof rawBody.gameVote === "object"
    ? JSON.stringify(sanitizeGameVoteConfig({ ...rawBody.gameVote, enabled: rawBody.gameVote.enabled === true && !fixedGame?.trim() }))
    : null;
  // Genre-Plan der Spielwahl (erlaubte Spielgenres + Wanderpokal je Termin, lib/game-vote/genre-plan.ts)
  const genrePlan = gameVoteJson && parseGameVoteConfig(gameVoteJson).enabled ? sanitizeGenrePlan(rawBody.genrePlan) : {};
  const voteGenrePlanJson = Object.keys(genrePlan).length ? JSON.stringify(genrePlan) : null;
  if (planned && !groupId) return NextResponse.json({ error: "Eine Saison lässt sich nur für eine bestehende Reihe vorbereiten" }, { status: 400 });
  if (planned && !isModerator) return NextResponse.json({ error: "Die nächste Saison bereitet ein Mod vor" }, { status: 403 });

  try {
    // Neue Saison einer bestehenden Saison-Gruppe: höchstens EINE aktive und EINE vorbereitete Saison je
    // Gruppe, Saisonnummer = höchste Nummer der Gruppe + 1 (nicht die der zufällig gewählten
    // Vorgängersaison). Die Advisory-Lock serialisiert gleichzeitige Anlagen (Doppelklick, zwei Tabs).
    let movedEvents = 0;
    const series = await prisma.$transaction(async (tx) => {
      let season: { groupId: string; seasonNumber: number; icon: string | null; coverImageUrl: string | null; rules: string | null; statAliasesJson: string | null; gameVoteJson: string | null; gameRulesJson: string | null; createdById: string | null; approved: boolean } | null = null;
      if (groupId) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${String(groupId)}))`;
        const groupSeasons = await tx.eventSeries.findMany({
          where: { groupId: String(groupId) },
          select: { id: true, status: true, seasonNumber: true, icon: true, coverImageUrl: true, rules: true, squadId: true, createdById: true, approvalStatus: true, statAliasesJson: true, gameVoteJson: true, gameRulesJson: true },
          orderBy: { seasonNumber: { sort: "desc", nulls: "last" } },
        });
        if (groupSeasons.length === 0) throw new SeasonError("Saison-Gruppe nicht gefunden", 404);
        if (!isModerator && !groupSeasons.some(g => (g.squadId && g.squadId === squadId) || g.createdById === currentUser.id)) {
          throw new SeasonError("Keine Berechtigung für diese Saison-Gruppe", 403);
        }
        if (groupSeasons.some(g => g.status === SEASON_PLANNED)) {
          throw new SeasonError("Für diese Reihe ist bereits eine nächste Saison vorbereitet — bearbeite diese.", 409);
        }
        const hasActive = groupSeasons.some(g => g.status === "active");
        if (!planned && hasActive) {
          throw new SeasonError("Für diese Reihe läuft bereits eine aktive Saison — erst abschließen oder die nächste Saison vorbereiten.", 409);
        }
        if (planned && !hasActive) {
          throw new SeasonError("Es läuft keine Saison mehr — starte die neue Saison direkt.", 409);
        }
        const latest = groupSeasons[0];
        season = {
          groupId: String(groupId),
          seasonNumber: Math.max(0, ...groupSeasons.map(g => g.seasonNumber ?? 1)) + 1,
          // Aussehen und Regelwerk der letzten Saison übernehmen (der Assistent fragt sie nicht ab)
          icon: latest.icon, coverImageUrl: latest.coverImageUrl, rules: latest.rules,
          statAliasesJson: latest.statAliasesJson,
          // Spielwahl und die je Spiel gemerkten Regeln gehen mit in die neue Saison
          gameVoteJson: latest.gameVoteJson, gameRulesJson: latest.gameRulesJson,
          // Community-Reihe: Ersteller bleibt über alle Saisons derselbe (auch wenn ein Mod die neue
          // Saison anlegt); einmal freigegeben bleibt freigegeben
          createdById: latest.createdById,
          approved: groupSeasons.some(g => g.approvalStatus === "approved"),
        };
      }
      const created = await tx.eventSeries.create({
        data: {
          name: name.trim(),
          description: description?.trim() || null,
          category: seriesCategory,
          genre: seriesGenre,
          fixedGame: fixedGame?.trim() || null,
          fixedFormat: fixedFormat || null,
          // Plattform aus dem Assistenten ("PC, Xbox") — ging früher verloren
          platform: typeof rawBody.platform === "string" && rawBody.platform.trim() ? rawBody.platform.trim().slice(0, 100) : null,
          discordChannelId: discordChannelId?.trim() || null,
          scheduleMode: schedule?.mode ?? null,
          scheduleJson: schedule ? serializeSchedule(schedule) : null,
          // Termin-Vorlage aus dem Assistenten (Zuschauer) — neue Termine übernehmen sie
          termTemplateJson: JSON.stringify(termTpl),
          placementRewardsJson: placementJson,
          pollsConfigJson: pollsJson,
          seriesStatConfig: seriesStatConfig ?? null,
          hidden: hidden ?? false,
          registrationLocked: registrationLocked ?? false,
          // Bestätigung/Nachweis — die Termine erben sie (lib/registration-gate.ts)
          registrationGateJson: gateToJson(rawBody.registrationGate, { keepOff: false }),
          // OMA Original legen nur Mods fest; Termine der Reihe erben es (lib/oma-original.ts)
          omaOriginal: isModerator && rawBody.omaOriginal === true,
          squadId: squadId || null,
          createdById: season ? season.createdById : currentUser.id,
          // Neue Saison einer bereits freigegebenen Community-Reihe braucht keine erneute Freigabe
          approvalStatus: limits && season?.approved ? "approved" : initialApprovalStatus(isModerator),
          groupId: season?.groupId ?? null,
          seasonNumber: season?.seasonNumber ?? null,
          ...(season && { icon: season.icon, coverImageUrl: season.coverImageUrl, rules: season.rules, statAliasesJson: season.statAliasesJson }),
          // Eigenes Reihen-Bild aus dem Wizard (Vorlage, Upload oder URL) — sonst das der Vorsaison
          ...(coverUrl && { coverImageUrl: coverUrl }),
          // Icon und Regelwerk aus dem Assistenten — sonst die der Vorsaison
          ...(typeof rawBody.icon === "string" && rawBody.icon.trim() && { icon: rawBody.icon.trim().slice(0, 200) }),
          ...(typeof rawBody.rules === "string" && rawBody.rules.trim() && { rules: rawBody.rules.trim().slice(0, 10_000) }),
          tournamentTemplateJson: templateJson,
          // Spielwahl (lib/game-vote) legen nur Mods fest — sonst wie in der Vorsaison
          gameVoteJson: gameVoteJson ?? season?.gameVoteJson ?? null,
          ...(voteGenrePlanJson && { voteGenrePlanJson }),
          gameRulesJson: season?.gameRulesJson ?? null,
          // Vorbereitete Saison: Art der Termine und "ersten Termin anlegen" für den späteren Start merken
          ...(planned && {
            status: SEASON_PLANNED,
            seriesCompletionData: serializePlannedStart({ eventType: seriesEventType === "tournament" ? "tournament" : "community", createFirstEvent: createFirst }),
          }),
        },
      });
      // Beim Abschluss der Vorsaison zum Verschieben vorgemerkte offene Termine übernehmen
      if (season && !planned) movedEvents = await takeOverPendingMoves(tx, season.groupId, created.id);
      return created;
    });

    // Vorbereitete Saison: keine Termine, keine Ankündigung — das passiert beim Start
    if (planned) return NextResponse.json({ ...series, eventsCreated: 0, movedEvents: 0, planned: true });

    // Termine: der erste Termin entsteht mit allen Einstellungen aus dem Assistenten, die weiteren legt
    // die Terminplanung im Vorlauf an (lib/series-schedule-server.ts) — sie übernehmen die Einstellungen
    // des ersten. Wurden offene Termine aus der Vorsaison übernommen, werden diese den Plätzen der neuen
    // Regel zugeordnet statt eines neuen ersten Termins.
    let eventsCreated = 0;
    // Spielwahl wie gespeichert (aus dem Assistenten oder von der Vorsaison übernommen)
    const gameVoteOn = parseGameVoteConfig(series.gameVoteJson).enabled;
    if (schedule) {
      if (movedEvents > 0) {
        await assignMovedEvents(series.id, schedule);
      } else if (createFirst) {
        const first = previewTerms(schedule, 1)[0];
        // Wie jeder spätere Termin (lib/series-generate.ts): Spieler-Limit aus der Vorlage, Stat-Felder aus
        // der Reihen-Konfiguration — vorher fehlten beide beim ersten Termin
        const firstStatFields = seriesTermStatFields(typeof seriesStatConfig === "string" ? seriesStatConfig : seriesStatConfig ? JSON.stringify(seriesStatConfig) : null);
        const firstTermFields = termTpl ? templateTermFields(termTpl) : { maxPlayers: null };
        const firstEvent = await prisma.event.create({
          data: {
            title: `${name.trim()} #1`,
            startAt: first.startAt,
            endAt: first.endAt,
            slotIndex: schedule.rhythm ? first.slotIndex : null,
            seriesId: series.id,
            createdById: series.createdById,
            approvalStatus: series.approvalStatus,
            hidden: series.hidden,
            category: seriesCategory,
            genre: seriesGenre,
            // Spielwahl: Platzhalter ohne Spiel, die Abstimmung entsteht direkt danach
            game: gameVoteOn ? null : fixedGame?.trim() || null,
            format: fixedFormat || null,
            discordChannelId: discordChannelId?.trim() || null,
            type: seriesEventType,
            pointReward: 0,
            placementRewardsJson: eventPlacementJson(placementJson),
            pollsConfigJson: pollsJson,
            spectatorMode: spectatorEnabled,
            spectatorRewardJson: spectatorEnabled ? spectatorJson : null,
            ...firstTermFields,
            ...(firstStatFields.length > 0 && { statFields: JSON.stringify(firstStatFields) }),
            ...templateFields,
          },
        });
        eventsCreated = 1;
        // Spielwahl vor der Ankündigung anlegen, damit Discord "Wird per Abstimmung gewählt" zeigt
        if (gameVoteOn) {
          const vote = await createGameVote(firstEvent.id);
          if (!vote.ok) console.error("[POST /api/events/series] Spielwahl für den ersten Termin:", vote.error);
        }
        // Ankündigung (Discord, Push) — publishEvent überspringt ausgeblendete und wartende Termine
        after(() => publishEvent(firstEvent.id));
      }
      eventsCreated += await ensureSeriesSchedule(series.id);
    }

    return NextResponse.json({ ...series, eventsCreated, movedEvents });
  } catch (err) {
    if (err instanceof SeasonError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[POST /api/events/series]", err);
    return NextResponse.json(
      { error: "Interner Fehler", detail: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}

class SeasonError extends Error {
  status: number;
  constructor(message: string, status: number) { super(message); this.status = status; }
}
