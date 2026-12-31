// Zustand, abgeleitete Werte und Aktionen des Event-Wizards (aufgeteilt aus EventSetupWizard.tsx).
// Die Schritt-Komponenten unter ./steps bekommen dieses Objekt und lesen nur, was sie brauchen.
import type { GenrePlan } from "@/lib/game-vote/genre-plan";
import { sanitizeScoreFactors, SCORE_FACTOR_FORMAT, type ScoreFactor } from "@/lib/score-factor";
import { normalizeCategory } from "@/lib/event-category";
import { DEFAULT_GAME_VOTE_CONFIG, sanitizeGameVoteConfig, type GameVoteConfig } from "@/lib/game-vote/rules";
import { eventVoteReward } from "@/lib/poll-vote-reward";
import { useState, useMemo, useEffect, useRef } from "react";
import { SERIES_INHERIT_KEYS, seriesTermDefaults, type SeriesInheritKey } from "@/lib/series-term-template";
import { gateAvailable, parseGate, type RegistrationGate } from "@/lib/registration-gate";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { EventCategory, EventGenre } from "@prisma/client";
import { isPeriodEvent } from "@/lib/event-period";
import { isOwnTimeEvent } from "@/lib/own-time";
import { sanitizeReportGrace } from "@/lib/report-grace";
import { TERM_LABEL, defaultSchedule, sanitizeSchedule, scheduleProblem, type SeriesSchedule } from "@/lib/series-schedule";
import { BLOCKS_GAME, DEFAULT_BLOCKS_EVENT, type BlocksEventConfig } from "@/lib/blocks/event-config";
import { fromDatetimeLocalBerlin, getBerlinDateParts } from "@/lib/time";

/** Vorschlag für den ersten Termin einer neuen Reihe: in einer Woche, 20:00 Uhr (Berlin). */
function defaultFirstTerm(): Date {
  const p = getBerlinDateParts(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
  const pad = (n: number) => String(n).padStart(2, "0");
  return fromDatetimeLocalBerlin(`${p.year}-${pad(p.month)}-${pad(p.day)}T20:00`);
}
import type { AvgDirection } from "@/lib/avg-stats";
import { EMPTY_COMMUNITY_GOAL_FORM, formToGoal, type CommunityGoalForm } from "@/components/CommunityGoalEditor";
import { RESULT_SCORE_FIELD, isResultGoalFormat, supportsCommunityGoal } from "@/lib/community-goal";
import { parseTournamentTemplate, type TournamentTemplate } from "@/lib/series-seasons";
import { deriveEventStatFields } from "@/lib/series-stat-fields";
import { TURNIERPUNKTE_STAT } from "@/lib/series-event-points";
import { toTableScoring } from "@/lib/table-scoring";
import { clearDraft, useInitialDraft, writeDraft } from "./draft";
import { withTeamLimits, type RewardLimits } from "@/lib/captain-reward-limits";
import { FORMATS, type EventTemplate, type SeriesOption, type SquadOption, type PollConfig, type StatRow, type SeasonPrefill } from "./shared";
import { supportsMatchWin } from "@/lib/tournaments/stat-rounds";
import { DEFAULT_SPECIAL_REWARDS, MAX_POLLS_PER_EVENT, normalizePollWinnerReward, normalizeSeasonBonus, parsePollWinnerReward, participationCoinsFor, placementRewardFor, rewardEventTypeOf, DOMINION_POINTS, DOMINION_STREAK, type Reward, type SeasonBonus, type SpecialRewards } from "@/lib/reward-rules";
import { teamModeProblem } from "@/lib/teams-shared";

export type EventWizardProps = {
  series: SeriesOption[];
  squads?: SquadOption[];
  /** true = Aufrufer ist ein reiner Squad-Captain (kein Moderator/Admin) — Event/Reihe muss auf eines
   *  der übergebenen (bereits auf die eigenen Squads gefilterten) squads beschränkt bleiben, "für alle
   *  offen" ist keine Option. */
  forceSquad?: boolean;
  /** true = Aufrufer ist kein Moderator/Admin (Community-Event): kein eigener Discord-Kanal,
   *  Belohnungen werden serverseitig gekappt, Ankündigung erst nach Mod-Freigabe. */
  isCommunity?: boolean;
  /** Admin: darf bei Specials die Podium-Münzen und den Saisonbonus einstellen (lib/event-rules-guard.ts) */
  isAdmin?: boolean;
  /** Mitglieder: Belohnungs-Obergrenzen (Einzel-Event / Reihen-Termin), werden an den Feldern angezeigt */
  communityLimits?: { standalone: RewardLimits; seriesEvent: RewardLimits } | null;
  /** Vorausgewähltes Squad (z.B. von der Squad-Seite aus "+ Neues Event" gestartet) — nur eine Vorbelegung,
   *  bleibt bei forceSquad=false änderbar. */
  initialSquadId?: string;
  /** Vorausgewählte Reihe ("Termin hinzufügen" auf der Reihen-Seite) */
  initialSeriesId?: string;
  initialMode?: "select" | "event" | "series";
  /** Die letzten eigenen Events — Schnellstart "Wie zuletzt" (kopiert per ?from=) */
  recentEvents?: { id: string; title: string; startAt: string; game: string | null }[];
  seasonPrefill?: SeasonPrefill;
  /** "Event duplizieren": Einstellungen eines bestehenden Events als Vorbelegung */
  eventTemplate?: EventTemplate;
  /** "Event mit diesem Spiel anlegen" aus der Spieleliste: Spiel (+ Genre) vorausgefüllt */
  gamePrefill?: GamePrefill;
  /** "Ich organisiere das" aus einem Event-Vorschlag: Titel, Beschreibung, Spiel; das Event wird mit dem Vorschlag verknüpft */
  proposalPrefill?: ProposalPrefill;
};

export type ProposalPrefill = { id: string; title: string; description: string; game: string | null; preferredTime: string | null };

export type GamePrefill = { name: string; slug: string; genre: EventGenre | null };

export function useEventWizard({
  series,
  squads = [],
  forceSquad = false,
  isCommunity = false,
  isAdmin = false,
  communityLimits = null,
  initialSquadId,
  initialSeriesId,
  initialMode = "select",
  seasonPrefill,
  eventTemplate,
  gamePrefill,
  proposalPrefill,
}: EventWizardProps) {
  const tpl = eventTemplate;
  const router = useRouter();
  const [wizardMode, setWizardMode] = useState<"select" | "event" | "series">(initialMode as "select" | "event" | "series");
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);

  // ── Shared (Step 0) ──────────────────────────────────────────────────────────
  const [category, setCategoryRaw]    = useState<EventCategory>(normalizeCategory(seasonPrefill?.category ?? tpl?.category) ?? "fun");
  // OMA Blocks läuft immer als Turnier bzw. Challenge (siehe StepEventData)
  const [eventType, setEventTypeRaw]  = useState<"community" | "tournament">(
    seasonPrefill?.eventType ?? tpl?.eventType ?? (gamePrefill?.name === BLOCKS_GAME ? "tournament" : "community"),
  );
  const [spectatorMode, setSpectatorModeRaw] = useState(seasonPrefill?.spectatorMode ?? tpl?.spectatorMode ?? false);
  // Feste Regeln (lib/event-rules-guard.ts): Turnier hat immer Sieger, Zuschauer gibt es nur bei Specials.
  // Die Setter halten das schon in der Oberfläche ein; der Server setzt es ohnehin durch.
  const setSpectatorMode = (on: boolean) => setSpectatorModeRaw(on && category === "special");
  const setCategory = (c: EventCategory) => {
    setCategoryRaw(c);
    if (c === "competitive") setEventTypeRaw("tournament");
    if (c !== "special") setSpectatorModeRaw(false);
  };
  // Turnier → immer "tournament": das setzt ruleEventType unten durch (hier ohne Bezug auf category, sonst
  // läse ein Klick, der Kategorie und Typ zugleich setzt, die alte Kategorie)
  const setEventType = (t: "community" | "tournament") => setEventTypeRaw(t);
  // Special: Podium-Münzen (Admins), Umfrage-Belohnungen (Mods), Saisonbonus (Admins, nur Reihen)
  const [specialRewards, setSpecialRewards] = useState<SpecialRewards>(DEFAULT_SPECIAL_REWARDS);
  const [seasonBonus, setSeasonBonus] = useState<SeasonBonus>(normalizeSeasonBonus(null));
  // Turnier-Reihen: Belohnung je Umfragesieger (Mods) — neue Saison übernimmt den Wert der Vorsaison
  const [pollWinner, setPollWinner] = useState<Reward>(() => normalizePollWinnerReward(seasonPrefill?.pollWinner));

  // ── Event mode state ─────────────────────────────────────────────────────────
  const [title, setTitle]             = useState(tpl?.title ?? proposalPrefill?.title ?? "");
  const [startAt, setStartAt]         = useState(tpl?.startAt ?? "");
  // Generisches, optionales Event-Ende — für alle Event-Typen sichtbar (Event.endAt).
  const [endAt, setEndAt]             = useState(tpl?.endAt ?? "");
  // Reihe, die beim Öffnen schon feststeht (Duplikat eines Termins oder "Neuer Termin" aus der Reihe)
  const presetSeries = series.find(s => s.id === ([tpl?.seriesId, initialSeriesId].find(id => id && series.some(x => x.id === id)) ?? ""));
  const presetDefaults = presetSeries ? seriesTermDefaults(presetSeries) : null;
  const [game, setGame]               = useState(tpl?.game ?? presetDefaults?.game ?? gamePrefill?.name ?? proposalPrefill?.game ?? "");
  const [genre, setGenre]             = useState<EventGenre | null>(tpl?.genre ?? gamePrefill?.genre ?? null);
  const [maxPlayers, setMaxPlayers]   = useState(tpl?.maxPlayers ?? presetDefaults?.maxPlayers ?? "");
  // Team-Modus (lib/team-entries.ts): Teams mit Lineup statt Einzelspieler. maxPlayers gilt dann als "Max. Teams".
  const [teamMode, setTeamMode]           = useState(!tpl && !!presetDefaults?.teamMode);
  const [teamSize, setTeamSize]           = useState(tpl ? "" : presetDefaults?.teamSize ?? "");
  const [teamMaxRoster, setTeamMaxRoster] = useState(tpl ? "" : presetDefaults?.teamMaxRoster ?? "");
  const [description, setDescription] = useState(tpl?.description ?? proposalPrefill?.description ?? "");
  // Eigenes Cover (Upload, URL oder Vorlage aus EVENT_COVER_PRESETS) — leer = Spiel-Cover bzw. Standard-Motiv
  const [eventCoverUrl, setEventCoverUrl] = useState(tpl?.coverImageUrl ?? "");
  // Regelwerk (leer = in einer Reihe gelten deren Regeln), Anmeldeschluss (leer = bis zum Start),
  // Streaming-Partner (nur Mods) — wie in den Event-Einstellungen
  const [eventRules, setEventRules] = useState(tpl?.rules ?? "");
  const [registrationClosesAt, setRegistrationClosesAt] = useState("");
  // Challenge: Meldefrist in Stunden nach dem Ende, null = bis zum Abschluss (lib/report-grace.ts)
  const [reportGraceHours, setReportGraceHours] = useState<number | null>(tpl?.reportGraceHours ?? null);
  const [autoComplete, setAutoComplete] = useState<boolean | null>(tpl?.autoComplete ?? null);
  const [partnerIds, setPartnerIds] = useState<string[]>([]);
  const [discordChannelId, setDiscordChannelId] = useState(tpl?.discordChannelId ?? "");
  const presetSeriesId = [tpl?.seriesId, initialSeriesId].find(id => id && series.some(s => s.id === id)) ?? "";
  const [seriesMode, setSeriesMode]   = useState<"none" | "existing" | "new">(presetSeriesId ? "existing" : "none");
  const [selectedSeriesId, setSelectedSeriesId] = useState(presetSeriesId);
  // Termin einer Reihe: welche Werte weichen von der Reihe ab? Beim Duplizieren gilt ein abweichender
  // Wert des Vorlage-Termins als Abweichung, sonst kommt alles aus der Reihe.
  const [seriesOverrides, setSeriesOverrides] = useState<Record<SeriesInheritKey, boolean>>(() => ({
    game:    !!tpl && !!presetDefaults && !!tpl.game && tpl.game !== presetDefaults.game,
    players: !!tpl && !!presetDefaults && (tpl.maxPlayers ?? "") !== presetDefaults.maxPlayers,
    rules:   !!tpl && !!tpl.rules?.trim(),
    discord: !!tpl && !!tpl.discordChannelId && tpl.discordChannelId !== (presetSeries?.discordChannelId ?? ""),
  }));
  const [newSeriesName, setNewSeriesName] = useState("");
  const [newSeriesDesc, setNewSeriesDesc] = useState("");
  const [format, setFormat]           = useState(tpl?.format ?? "single_elimination");
  const [statFields, setStatFields]   = useState<string[]>(tpl?.statFields ?? []);
  const [statPointsByField, setStatPointsByField] = useState<Record<string, number>>(tpl?.statPointsByField ?? {});
  const [avgDirection, setAvgDirection] = useState<AvgDirection>(tpl?.avgDirection ?? "high");
  // Punktewertung/Durchschnittswerte: Eventpunkte je gespieltem Match (Teilnahme) und je Match Win
  const [matchParticipationPts, setMatchParticipationPts] = useState(tpl?.matchParticipationPoints ?? 0);
  const [matchWinPts, setMatchWinPts] = useState(tpl?.matchWinPoints ?? 0);
  // Skill-Index: Multiplikator-Regeln (z.B. Rolle, Wellen) des Events bzw. als Vorgabe der neuen Reihe
  const [scoreFactors, setScoreFactors] = useState<ScoreFactor[]>(tpl?.scoreFactors ?? seasonPrefill?.scoreFactors ?? []);
  // Skill-Index: optionales Community-Ziel (siehe lib/community-goal.ts)
  const [communityGoal, setCommunityGoal] = useState<CommunityGoalForm>(tpl?.communityGoal ?? EMPTY_COMMUNITY_GOAL_FORM);
  // Veröffentlichung: sofort (sichtbar + angekündigt), unsichtbar, oder geplant zu publishAt
  const [publishMode, setPublishMode] = useState<"now" | "hidden" | "scheduled">("now");
  const [publishAt, setPublishAt]     = useState("");
  // Turnier-Optionen direkt im Wizard (vorher erst nachträglich im Reiter "Turnier")
  const [playHomeAway, setPlayHomeAway] = useState(tpl?.playHomeAway ?? false);
  // Liga-Modus: die Tabelle wertet immer Sieg/Unentschieden/Niederlage — ohne Münzen pro Match
  const [checkInEnabled, setCheckInEnabled] = useState(tpl?.checkInEnabled ?? false);
  const [eventRegistrationLocked, setEventRegistrationLocked] = useState(tpl?.registrationLocked ?? false);
  // Bestätigung und Nachweis (lib/registration-gate.ts); beim Termin einer Reihe heißt null "wie die Reihe"
  const [eventGate, setEventGate] = useState<RegistrationGate | null>(tpl?.registrationGate ?? null);
  const [eventOmaOriginal, setEventOmaOriginal] = useState(tpl?.omaOriginal ?? false);
  const [eventSquadId, setEventSquadId] = useState(initialSquadId ?? (forceSquad ? (squads[0]?.id ?? "") : ""));

  // ── OMA Blocks (nur bei game === "OMA Blocks"): Live-Turnier oder Community-Challenge ──────────
  const [blocks, setBlocks] = useState<BlocksEventConfig>(DEFAULT_BLOCKS_EVENT);
  const isBlocksEvent = game === BLOCKS_GAME;
  const isBlocksChallenge = isBlocksEvent && blocks.kind === "challenge";
  // Team-Modus nur bei Turnieren (nicht OMA Blocks)
  const teamModeOn = teamMode && eventType === "tournament" && !isBlocksEvent;

  // ── Series mode state ─────────────────────────────────────────────────────────
  const [seriesName, setSeriesName]     = useState(seasonPrefill?.name ?? "");
  const [seriesDesc, setSeriesDesc]     = useState(seasonPrefill?.description ?? "");
  const [seriesCoverUrl, setSeriesCoverUrl] = useState("");
  // Icon und Regelwerk der Reihe, Spieler-Limit je Termin (Vorlage für neue Termine)
  const [seriesIcon, setSeriesIcon] = useState(seasonPrefill?.icon ?? "");
  const [seriesRules, setSeriesRules] = useState(seasonPrefill?.rules ?? "");
  const [seriesMaxPlayers, setSeriesMaxPlayers] = useState(seasonPrefill?.maxPlayers ?? "");
  const [variousGames, setVariousGames] = useState(seasonPrefill?.variousGames ?? false);
  const [fixedGame, setFixedGame]       = useState(seasonPrefill?.fixedGame ?? "");
  // Spielwahl (lib/game-vote): Mitglieder stimmen über das Spiel jedes Termins ab — nur Mods, nur bei
  // verschiedenen Spielen. Feineinstellungen (Zeitfenster, Kandidaten …) in der Reihen-Verwaltung.
  const [gameVoteCfg, setGameVoteCfg] = useState<GameVoteConfig>(() => ({ ...(seasonPrefill?.gameVote ?? DEFAULT_GAME_VOTE_CONFIG) }));
  const gameVoteEnabled = gameVoteCfg.enabled;
  const setGameVoteEnabled = (enabled: boolean) => setGameVoteCfg(c => ({ ...c, enabled }));
  // Genre-Plan der Spielwahl: erlaubte Spielgenres und Wanderpokal je Termin (lib/game-vote/genre-plan.ts)
  const [genrePlan, setGenrePlan] = useState<GenrePlan>({});
  const [fixedGenre, setFixedGenre]     = useState<EventGenre | null>(seasonPrefill?.fixedGenre ?? null);
  const [fixedPlatforms, setFixedPlatforms] = useState<string[]>(seasonPrefill?.platforms ?? []);
  const [seriesDiscordId, setSeriesDiscordId] = useState(seasonPrefill?.seriesDiscordId ?? "");
  const [seriesFormat, setSeriesFormat] = useState(seasonPrefill?.seriesFormat ?? "single_elimination");
  // Terminplanung (lib/series-schedule.ts): Ablaufart, Regel, erster Termin, Vorlauf und Ende. Neue
  // Saison: Regel der Vorsaison, erster Termin = nächster regulärer Platz (new-season/page.tsx).
  const [schedule, setSchedule] = useState<SeriesSchedule>(() => seasonPrefill?.schedule ?? defaultSchedule("termine", defaultFirstTerm()));
  // Ohne feste Regel: den ersten Termin gleich mit anlegen? (mit Regel immer)
  const [createFirstEvent, setCreateFirstEvent] = useState(true);
  const [statParticipationPts, setStatParticipationPts] = useState(seasonPrefill?.statParticipationPts ?? 5);
  const [statSpectatorParticipationPts, setStatSpectatorParticipationPts] = useState(seasonPrefill?.statSpectatorParticipationPts ?? 3);
  // Tabellenpunkte je Platz im Termin (Platz 1–3), siehe complete/route.ts → eventPlacementPoints
  const [eventPlacementPoints, setEventPlacementPoints] = useState<{ place: number; points: number }[]>(() =>
    [1, 2, 3].map(place => ({ place, points: seasonPrefill?.eventPlacementPoints?.find(p => p.place === place)?.points ?? 0 })));
  // Eventpunkte je gespieltem Match (Standard für jedes Event der Reihe, siehe computeTurnierpunkte)
  const [statMatchParticipationPts, setStatMatchParticipationPts] = useState(seasonPrefill?.statMatchParticipationPts ?? 0);
  // Statistiken der Reihe: EINE Liste. Was je Event erfasst wird (eventStatFields), wird daraus
  // abgeleitet — vorher eine zweite, von Hand gleichnamig zu pflegende Liste. Event-only-Felder einer
  // Vorsaison bleiben als Zeilen mit 0 Punkten erhalten (zählen nicht für die Reihentabelle).
  const [statRows, setStatRows]         = useState<StatRow[]>(() => {
    const rows = seasonPrefill?.statRows ?? [];
    const known = new Set(rows.map(r => r.field));
    const extra = (seasonPrefill?.eventStatFields ?? []).filter(f => f && !known.has(f)).map(f => ({ field: f, pointsPer: 0 }));
    return [...rows, ...extra];
  });
  const [seriesHidden, setSeriesHidden] = useState(seasonPrefill?.seriesHidden ?? false);
  const [seriesRegistrationLocked, setSeriesRegistrationLocked] = useState(seasonPrefill?.seriesRegistrationLocked ?? false);
  const [seriesGate, setSeriesGate] = useState<RegistrationGate | null>(seasonPrefill?.registrationGate ?? null);
  const [seriesOmaOriginal, setSeriesOmaOriginal] = useState(seasonPrefill?.seriesOmaOriginal ?? false);
  const [seriesSquadId, setSeriesSquadId] = useState(seasonPrefill?.seriesSquadId ?? initialSquadId ?? (forceSquad ? (squads[0]?.id ?? "") : ""));
  const eventStatFields = useMemo(() => deriveEventStatFields(statRows), [statRows]);
  const [winnerStatField, setWinnerStatField] = useState(seasonPrefill?.winnerStatField ?? "");

  // ── Dominion Bonus ───────────────────────────────────────────────────────────
  const [dominionEnabled, setDominionEnabled]       = useState(seasonPrefill?.dominion.enabled ?? false);
  const [dominionTriggerStats, setDominionTriggerStats] = useState<string[]>(seasonPrefill?.dominion.triggerStats ?? []);
  // Feste Regel (lib/reward-rules.ts) — auch eine neue Saison startet damit
  const dominionThreshold = DOMINION_STREAK;
  const dominionSeriesPoints = DOMINION_POINTS;

  // ── Umfragen (Münzen und Rang-Punkte sind fest, lib/reward-rules.ts) ─────────
  const [polls, setPolls] = useState<PollConfig[]>(seasonPrefill?.polls ?? tpl?.polls ?? []);
  // Turniervorlage der Reihe (nur Reihen-Modus) — neue Termine übernehmen sie, siehe lib/series-seasons.ts
  const [tournamentTemplate, setTournamentTemplate] = useState<TournamentTemplate>(seasonPrefill?.tournamentTemplate ?? {});

  // ── Derived ──────────────────────────────────────────────────────────────────
  const isEventMode  = wizardMode === "event";
  const isSeriesMode = wizardMode === "series";
  // Wird dieses Event Teil einer Reihe? Dann kommen Teilnahme-/Zuschauer-Münzen seriesweit
  // fest aus der Reihentabellen-Konfiguration der Reihe, nicht aus den Event-Belohnungen hier.
  const belongsToSeries = isSeriesMode || (isEventMode && seriesMode !== "none");
  const selectedSeries = series.find(s => s.id === selectedSeriesId);
  // Team-Event (direkt oder über eine bestehende Team-Reihe): Team-Grenzen — auch für Mods
  const teamBound = isSeriesMode
    ? !!seriesSquadId
    : !!eventSquadId || (seriesMode === "existing" && !!selectedSeries?.squadId);
  // Was tatsächlich gespeichert wird (lib/event-rules-guard.ts): Team-Events immer Training, Turnier
  // immer mit Sieger, Zuschauer nur bei Special
  const ruleCategoryValue: EventCategory = teamBound ? "training"
    : (["competitive", "fun", "training", "special"] as string[]).includes(category) ? category : "fun";
  const ruleEventType: "community" | "tournament" = ruleCategoryValue === "competitive" ? "tournament" : eventType;
  const ruleSpectatorMode = ruleCategoryValue === "special" && spectatorMode;
  // Feste Belohnungen für die Vorschau (lib/reward-rules.ts) — einstellen lassen sie sich nicht mehr
  const rewardType = rewardEventTypeOf({ category: ruleCategoryValue, teamBound });
  const previewRewards = {
    participationCoins: participationCoinsFor(rewardType),
    firstPlaceCoins: ruleEventType === "tournament" ? placementRewardFor(rewardType, 1, specialRewards).coins : 0,
  };
  // Obergrenzen, die an den Belohnungsfeldern angezeigt werden (Mitglieder bzw. Team-Events, siehe StepRewards)
  const rewardLimits: RewardLimits | null = withTeamLimits(
    communityLimits ? (belongsToSeries ? communityLimits.seriesEvent : communityLimits.standalone) : null, teamBound);
  // Bestehende Reihe mit festem Turnierformat: das Format der Reihe gilt (der Server überschreibt es)
  // Termin einer bestehenden Reihe: erbt die Umfragesieger-Belohnung der Reihe (nur Anzeige)
  const eventPollWinner = parsePollWinnerReward(seriesMode === "existing" ? selectedSeries?.placementRewardsJson : null);
  const seriesFixedFormat = seriesMode === "existing" ? (selectedSeries?.fixedFormat ?? null) : null;
  const formatObj  = FORMATS.find(f => f.value === (seriesFixedFormat ?? format));
  const hasStat    = formatObj?.hasStat ?? false;
  // Wird das Event eine Challenge (lib/own-time.ts)? Dann lässt sich eine Meldefrist wählen.
  const parseLocal = (v: string) => { try { const d = fromDatetimeLocalBerlin(v); return isNaN(d.getTime()) ? null : d; } catch { return null; } };
  const startDate = startAt ? parseLocal(startAt) : null;
  const endDate = endAt ? parseLocal(endAt) : null;
  const isPeriod = !!startDate && isPeriodEvent({ startAt: startDate, endAt: endDate });
  const isChallengeEvent = !!startDate && isOwnTimeEvent({
    startAt: startDate, endAt: endDate, game: game || null, teamMode: teamModeOn,
    format: seriesFixedFormat ?? (eventType === "tournament" ? format : communityGoal.enabled ? "coop_stats" : null),
  });
  const isRoundRobinFamily = (seriesFixedFormat ?? format) === "round_robin" || (seriesFixedFormat ?? format) === "liga";

  // Warum die Terminplanung so nicht gespeichert werden kann (null = ok)
  const scheduleError = scheduleProblem(schedule);

  // ── Step lists ───────────────────────────────────────────────────────────────
  // Event mode: skip tournament step bei OMA Blocks (Format/Bracket sind dort irrelevant).
  const showsTournamentStep = eventType === "tournament" && !isBlocksEvent;
  // Start in der Vergangenheit: Anmeldung wäre sofort geschlossen, die Ankündigung käme zu spät
  const startInPast = !!startAt && fromDatetimeLocalBerlin(startAt) < new Date();


  // ── Entwurf (lokal im Browser) ──────────────────────────────────────────────
  // Alle Eingaben werden laufend gespeichert und beim nächsten Öffnen zur Wiederherstellung
  // angeboten (nicht bei Vorlage/neuer Saison — dort ist die Vorbelegung gewollt).
  const draftEnabled = !eventTemplate && !seasonPrefill && !gamePrefill && !proposalPrefill;
  const initialDraft = useInitialDraft();
  const [draftHandled, setDraftHandled] = useState(false);
  const pendingDraft = draftEnabled && !draftHandled && initialDraft && initialDraft.values.wizardMode !== "select" ? initialDraft : null;
  const draftDone = useRef(false);
  const draftValues: Record<string, unknown> = {
    wizardMode,
    step,
    category,
    eventType,
    spectatorMode,
    title,
    startAt,
    endAt,
    game,
    genre,
    maxPlayers,
    description,
    eventCoverUrl,
    eventRules,
    registrationClosesAt,
    reportGraceHours,
    autoComplete,
    partnerIds,
    discordChannelId,
    seriesMode,
    selectedSeriesId,
    newSeriesName,
    newSeriesDesc,
    format,
    statFields,
    statPointsByField,
    avgDirection,
    matchParticipationPts,
    matchWinPts,
    scoreFactors,
    communityGoal,
    publishMode,
    publishAt,
    playHomeAway,
    checkInEnabled,
    eventRegistrationLocked,
    eventGate,
    seriesGate,
    eventOmaOriginal,
    eventSquadId,
    blocks,
    seriesName,
    seriesDesc,
    seriesCoverUrl,
    seriesIcon,
    seriesRules,
    seriesMaxPlayers,
    variousGames,
    gameVoteCfg,
    fixedGame,
    fixedGenre,
    fixedPlatforms,
    seriesDiscordId,
    seriesFormat,
    schedule,
    createFirstEvent,
    statParticipationPts,
    statSpectatorParticipationPts,
    eventPlacementPoints,
    statMatchParticipationPts,
    statRows,
    seriesHidden,
    seriesRegistrationLocked,
    seriesOmaOriginal,
    seriesSquadId,
    winnerStatField,
    dominionEnabled,
    dominionTriggerStats,
    polls,
    pollWinner,
  };
  const draftSetters: Record<string, (value: never) => void> = {
    wizardMode: setWizardMode,
    step: setStep,
    category: setCategory,
    eventType: setEventType,
    spectatorMode: setSpectatorMode,
    title: setTitle,
    startAt: setStartAt,
    endAt: setEndAt,
    game: setGame,
    genre: setGenre,
    maxPlayers: setMaxPlayers,
    description: setDescription,
    eventCoverUrl: setEventCoverUrl,
    eventRules: setEventRules,
    registrationClosesAt: setRegistrationClosesAt,
    reportGraceHours: (v: unknown) => setReportGraceHours(sanitizeReportGrace(v)),
    autoComplete: (v: unknown) => setAutoComplete(typeof v === "boolean" ? v : null),
    partnerIds: setPartnerIds,
    discordChannelId: setDiscordChannelId,
    seriesMode: setSeriesMode,
    selectedSeriesId: setSelectedSeriesId,
    newSeriesName: setNewSeriesName,
    newSeriesDesc: setNewSeriesDesc,
    format: setFormat,
    statFields: setStatFields,
    statPointsByField: setStatPointsByField,
    avgDirection: setAvgDirection,
    matchParticipationPts: setMatchParticipationPts,
    matchWinPts: setMatchWinPts,
    scoreFactors: setScoreFactors,
    communityGoal: setCommunityGoal,
    publishMode: setPublishMode,
    publishAt: setPublishAt,
    playHomeAway: setPlayHomeAway,
    checkInEnabled: setCheckInEnabled,
    eventRegistrationLocked: setEventRegistrationLocked,
    eventGate: (v: unknown) => setEventGate(parseGate(v)),
    seriesGate: (v: unknown) => setSeriesGate(parseGate(v)),
    eventOmaOriginal: setEventOmaOriginal,
    eventSquadId: setEventSquadId,
    blocks: setBlocks,
    seriesName: setSeriesName,
    seriesDesc: setSeriesDesc,
    seriesCoverUrl: setSeriesCoverUrl,
    seriesIcon: setSeriesIcon,
    seriesRules: setSeriesRules,
    seriesMaxPlayers: setSeriesMaxPlayers,
    variousGames: setVariousGames,
    gameVoteCfg: (v: unknown) => setGameVoteCfg(sanitizeGameVoteConfig(v)),
    fixedGame: setFixedGame,
    fixedGenre: setFixedGenre,
    fixedPlatforms: setFixedPlatforms,
    seriesDiscordId: setSeriesDiscordId,
    seriesFormat: setSeriesFormat,
    // Entwurf aus dem Speicher: nur eine gültige Planung übernehmen (ältere Entwürfe kennen sie nicht)
    schedule: (v: unknown) => { const sc = sanitizeSchedule(v); if (sc) setSchedule(sc); },
    createFirstEvent: setCreateFirstEvent,
    statParticipationPts: setStatParticipationPts,
    statSpectatorParticipationPts: setStatSpectatorParticipationPts,
    eventPlacementPoints: (v: unknown) => {
      if (!Array.isArray(v)) return;
      setEventPlacementPoints([1, 2, 3].map(place => {
        const hit = v.find((p: { place?: unknown }) => p && p.place === place) as { points?: unknown } | undefined;
        return { place, points: Math.max(0, Math.round(Number(hit?.points) || 0)) };
      }));
    },
    statMatchParticipationPts: setStatMatchParticipationPts,
    statRows: setStatRows,
    seriesHidden: setSeriesHidden,
    seriesRegistrationLocked: setSeriesRegistrationLocked,
    seriesOmaOriginal: setSeriesOmaOriginal,
    seriesSquadId: setSeriesSquadId,
    winnerStatField: setWinnerStatField,
    dominionEnabled: setDominionEnabled,
    dominionTriggerStats: setDominionTriggerStats,
    polls: setPolls,
    pollWinner: (v: unknown) => setPollWinner(normalizePollWinnerReward(v)),
  };
  const draftJson = JSON.stringify(draftValues);
  useEffect(() => {
    // Erst speichern, wenn ein vorgefundener Entwurf übernommen oder verworfen wurde
    if (!draftEnabled || pendingDraft || draftDone.current || wizardMode === "select") return;
    const t = setTimeout(() => writeDraft(JSON.parse(draftJson)), 600);
    return () => clearTimeout(t);
  }, [draftJson, draftEnabled, pendingDraft, wizardMode]);

  // Reihe gewählt: Check-in und Punktemodus aus ihrer Turniervorlage vorbelegen (bleiben änderbar)
  function chooseSeries(id: string) {
    setSelectedSeriesId(id);
    setEventGate(null); // wie die neue Reihe
    const s = series.find(x => x.id === id);
    if (s) applySeriesDefaults(s);
    const t = parseTournamentTemplate(s?.tournamentTemplateJson);
    if (t.checkInEnabled) {
      setCheckInEnabled(true);
    }
  }

  /** Spiel, Spielerzahl, Regelwerk und Kanal aus der Reihe übernehmen (alle oder nur ein Wert) */
  function applySeriesDefaults(s: SeriesOption, only?: SeriesInheritKey) {
    const d = seriesTermDefaults(s);
    if ((!only || only === "game") && d.game) setGame(d.game);
    if (!only || only === "players") {
      setMaxPlayers(d.maxPlayers); setTeamMode(d.teamMode); setTeamSize(d.teamSize); setTeamMaxRoster(d.teamMaxRoster);
    }
    if (!only || only === "rules") setEventRules("");
    if (!only || only === "discord") setDiscordChannelId("");
    setSeriesOverrides(o => only ? { ...o, [only]: false } : { game: false, players: false, rules: false, discord: false });
  }
  function openSeriesOverride(key: SeriesInheritKey) {
    setSeriesOverrides(o => ({ ...o, [key]: true }));
    // Regelwerk: Text der Reihe als Ausgangspunkt für die Abweichung
    if (key === "rules" && selectedSeries?.rules && !eventRules.trim()) setEventRules(selectedSeries.rules);
  }
  function resetSeriesOverride(key: SeriesInheritKey) {
    if (selectedSeries) applySeriesDefaults(selectedSeries, key);
  }
  /** Bestehende Reihe gewählt: Werte kommen aus ihr, solange nicht abgewichen wird */
  const inSeries = seriesMode === "existing" && !!selectedSeries;
  // Bestätigung/Nachweis gibt es nur bei Turnieren und Specials mit Siegern
  const eventGateAvail = !eventRegistrationLocked && gateAvailable({
    category: ruleCategoryValue, type: ruleEventType, game, teamMode: teamModeOn, squadId: eventSquadId || null, series: inSeries ? selectedSeries : null,
  });
  const seriesGateAvail = !seriesRegistrationLocked && gateAvailable({
    category: ruleCategoryValue, type: ruleEventType, game: variousGames ? null : fixedGame, teamMode: teamModeOn, squadId: seriesSquadId || null,
  });
  /** Vorgabe der gewählten Reihe — undefined, wenn das Event in keiner bestehenden Reihe liegt */
  const inheritedGate = inSeries ? parseGate(selectedSeries?.registrationGateJson) : undefined;
  // Nur was die Reihe auch vorgibt: festes Spiel, Regelwerk und Kanal sind optional
  const seriesProvides: Record<SeriesInheritKey, boolean> = {
    game: inSeries && !!selectedSeries?.fixedGame,
    players: inSeries,
    rules: inSeries && !!selectedSeries?.rules?.trim(),
    discord: inSeries && !!selectedSeries?.discordChannelId,
  };
  function changeSeriesMode(m: "none" | "existing" | "new") {
    setSeriesMode(m);
    if (m === "existing" && selectedSeries) applySeriesDefaults(selectedSeries);
  }

  function restoreDraft() {
    if (!pendingDraft) return;
    for (const [key, value] of Object.entries(pendingDraft.values)) draftSetters[key]?.(value as never);
    setDraftHandled(true);
  }
  function discardDraft() {
    clearDraft();
    setDraftHandled(true);
  }

  /** Wie eventDataProblem, für die Grunddaten einer Reihe */
  function seriesDataProblem(): string | null {
    if (!seriesName.trim()) return "Gib der Reihe einen Namen.";
    if (seriesMaxPlayers && (!Number.isInteger(Number(seriesMaxPlayers)) || Number(seriesMaxPlayers) < 2)) return `Max. ${teamModeOn ? "Teams" : "Spieler"} je Termin muss eine ganze Zahl ab 2 sein.`;
    return teamModeProblem({ teamMode: teamModeOn, teamSize: teamSize ? Number(teamSize) : null, teamMaxRoster: teamMaxRoster ? Number(teamMaxRoster) : null, maxTeams: null });
  }

  /** Warum es im Schritt "Grunddaten" nicht weitergeht (null = alles ok) — als Hinweis unter dem Formular. */
  function eventDataProblem(): string | null {
    if (!title.trim()) return "Titel fehlt.";
    if (!startAt) return "Start-Datum fehlt.";
    if (isBlocksChallenge && !endAt) return "Eine OMA-Blocks-Challenge braucht ein Ende.";
    if (isBlocksChallenge && !(blocks.goal > 0)) return "Bitte ein Ziel für die Challenge angeben.";
    if (endAt && fromDatetimeLocalBerlin(endAt) <= fromDatetimeLocalBerlin(startAt)) return "Das Ende muss nach dem Start liegen.";
    if (maxPlayers && (!Number.isInteger(Number(maxPlayers)) || Number(maxPlayers) < 2)) return `Max. ${teamModeOn ? "Teams" : "Spieler"} muss eine ganze Zahl ab 2 sein.`;
    const teamProblem = teamModeProblem({ teamMode: teamModeOn, teamSize: teamSize ? Number(teamSize) : null, teamMaxRoster: teamMaxRoster ? Number(teamMaxRoster) : null, maxTeams: null });
    if (teamProblem) return teamProblem;
    if (registrationClosesAt && !eventRegistrationLocked && fromDatetimeLocalBerlin(registrationClosesAt) > fromDatetimeLocalBerlin(endAt || startAt)) {
      return "Der Anmeldeschluss liegt nach dem Event — leer lassen heißt: Anmeldung bis zum Start.";
    }
    if (seriesMode === "existing" && !selectedSeriesId) return "Bitte eine bestehende Eventreihe auswählen — oder „Einzelevent“ wählen.";
    if (seriesMode === "new" && !newSeriesName.trim()) return "Bitte einen Namen für die neue Eventreihe eingeben.";
    if (publishMode === "scheduled") {
      if (!publishAt) return "Bitte den Zeitpunkt der Veröffentlichung wählen.";
      const at = fromDatetimeLocalBerlin(publishAt);
      if (at <= new Date()) return "Der Veröffentlichungszeitpunkt liegt in der Vergangenheit — dann „Sofort veröffentlichen“ wählen.";
      if (at >= fromDatetimeLocalBerlin(startAt)) return "Die Veröffentlichung muss vor dem Event-Start liegen.";
    }
    return null;
  }

  function canProceed(): boolean {
    if (wizardMode === "select") return false;
    if (isEventMode) {
      if (step === 0) return true;
      if (step === 1) return eventDataProblem() === null;
      return true;
    }
    if (step === 0) return true;
    if (step === 1) return seriesDataProblem() === null;
    if (step === 2) return scheduleError === null;
    return true;
  }

  // ── Poll helpers ─────────────────────────────────────────────────────────────
  function addPoll() {
    if (polls.length >= MAX_POLLS_PER_EVENT) return;
    setPolls(p => [...p, {
      label: "", question: "",
      voterEligibility: "all",
      answerType: "players",
      customAnswers: [],
      startOffsetHours: 0,
      endOffsetHours: 24,
      // Belohnung fürs Abstimmen gilt event-weit (einmal pro Event) — neue Umfragen übernehmen sie
      ...(p.length > 0 ? eventVoteReward(p) : { participationCoins: 0, participationSeriesPoints: 0 }),
      winnerCoins: 0,
      winnerRankPoints: 0,
    }]);
  }
  function updatePoll(i: number, patch: Partial<PollConfig>) {
    setPolls(p => p.map((poll, idx) => idx === i ? { ...poll, ...patch } : poll));
  }
  function removePoll(i: number) {
    setPolls(p => p.filter((_, idx) => idx !== i));
  }

  // ── Submit handlers ──────────────────────────────────────────────────────────
  async function handleSubmitEvent() {
    const problem = eventDataProblem();
    if (problem) { toast.error(problem); return; }
    setLoading(true);

    // Neue Reihe wird serverseitig zusammen mit dem Event angelegt (eine Transaktion), damit bei einem
    // Fehler keine leere Reihe zurückbleibt.
    const seriesId = seriesMode === "existing" ? selectedSeriesId : null;
    const newSeries = seriesMode === "new"
      ? { name: newSeriesName.trim(), description: newSeriesDesc.trim() || null }
      : null;

    const body: Record<string, unknown> = {
      title: title.trim(),
      startAt: fromDatetimeLocalBerlin(startAt).toISOString(),
      endAt: endAt ? fromDatetimeLocalBerlin(endAt).toISOString() : null,
      game: game || null,
      // Genre = Wanderpokal: Termin einer Reihe mit Genre übernimmt das der Reihe, sonst gilt die Auswahl
      genre: (inSeries && selectedSeries?.genre) || genre || null,
      category: ruleCategoryValue,
      maxPlayers: maxPlayers && !teamModeOn ? Number(maxPlayers) : null,
      ...(teamModeOn && {
        teamMode: true,
        teamSize: Number(teamSize),
        teamMaxRoster: teamMaxRoster ? Number(teamMaxRoster) : null,
        maxTeams: maxPlayers ? Number(maxPlayers) : null,
      }),
      description: description || null,
      ...(eventCoverUrl.trim() && { coverImageUrl: eventCoverUrl.trim() }),
      rules: eventRules.trim() || null,
      // Turnier mit Check-in: Anmeldung bis zum Start, kein eigener Schluss
      registrationClosesAt: registrationClosesAt && !eventRegistrationLocked && !(eventType === "tournament" && !isBlocksEvent && checkInEnabled) ? fromDatetimeLocalBerlin(registrationClosesAt).toISOString() : null,
      ...(isChallengeEvent && { reportGraceHours }),
      ...(isChallengeEvent && !isCommunity && { autoComplete }),
      ...(!isCommunity && partnerIds.length > 0 && { partnerIds }),
      type: ruleEventType,
      seriesId,
      newSeries,
      // Was nicht abweicht, setzt der Server aus der Reihe (lib/series-term-template.ts)
      ...(inSeries && { inheritFromSeries: SERIES_INHERIT_KEYS.filter(k => seriesProvides[k] && !seriesOverrides[k]) }),
      ...(proposalPrefill && { proposalId: proposalPrefill.id }),
      discordChannelId: discordChannelId || null,
      hidden: publishMode === "hidden",
      publishAt: publishMode === "scheduled" && publishAt ? fromDatetimeLocalBerlin(publishAt).toISOString() : null,
      registrationLocked: eventRegistrationLocked,
      registrationGate: eventGateAvail ? eventGate : null,
      // Nur Mods dürfen ein Original anlegen — der Server ignoriert das Feld sonst ohnehin
      ...(!isCommunity && eventOmaOriginal && { omaOriginal: true }),
      squadId: eventSquadId || null,
      spectatorMode: ruleSpectatorMode,
      ...(ruleCategoryValue === "special" && { specialRewards }),
      pollsConfigJson: polls.length > 0 ? polls.slice(0, MAX_POLLS_PER_EVENT) : null,
    };

    if (eventType === "tournament" && !isBlocksEvent) {
      const chosenFormat = seriesFixedFormat ?? format;
      // "liga" bleibt intern der gespeicherte Wert für Liga mit Hin-/Rückrunde
      body.format = !seriesFixedFormat && format === "round_robin" && playHomeAway ? "liga" : chosenFormat;
      if (checkInEnabled) {
        body.checkInEnabled = true;
      }
      if (hasStat) {
        body.statFields = JSON.stringify(statFields);
        // avg_stats: gewertet wird der Durchschnitt der eingetragenen Werte — keine Punkte je Einheit
        const stats = (seriesFixedFormat ?? format) === "avg_stats" ? [] : statFields
          .filter(f => (statPointsByField[f] ?? 0) !== 0)
          .map(f => ({ field: f, pointsPer: statPointsByField[f] }));
        // avg_stats: "niedrigster Ø gewinnt" muss schon während des Events gelten, nicht erst beim Abschluss
        const avgDir = (seriesFixedFormat ?? format) === "avg_stats" && avgDirection === "low" ? avgDirection : undefined;
        const goal = !seriesFixedFormat && supportsCommunityGoal(format) ? formToGoal(communityGoal, statFields) : null;
        // Eventpunkte je Match (Teilnahme) und je Match Win — wie im Reiter "Spielplan" (edit-shared.tsx)
        const matchPts = {
          ...(matchParticipationPts ? { matchParticipationPoints: matchParticipationPts } : {}),
          ...(matchWinPts ? { matchWinPoints: matchWinPts } : {}),
        };
        const factors = (seriesFixedFormat ?? format) === SCORE_FACTOR_FORMAT ? sanitizeScoreFactors(scoreFactors) : [];
        if (stats.length || avgDir || goal || factors.length || Object.keys(matchPts).length) body.statConfig = { stats, ...(avgDir && { avgDirection: avgDir }), ...(goal && { goal }), ...(factors.length && { scoreFactors: factors }), ...matchPts };
      } else if (!seriesFixedFormat && isResultGoalFormat(format)) {
        // Liga, K.O. & Co.: Ziel auf die Tore laut Ergebnis
        const goal = formToGoal(communityGoal, [RESULT_SCORE_FIELD]);
        if (goal) body.statConfig = { stats: [], goal };
      }
    }

    // "Ohne Platzierung" mit Community-Ziel: Werte-Erfassung (Format Punktewertung) mit den gewählten
    // Stat-Feldern — der Event-Typ bleibt "community", es gibt weiterhin keine Platzierung.
    // In einer Reihe mit festem Format entscheidet die Reihe (das Ziel wird dann von ihr geerbt).
    if (eventType === "community" && !isBlocksEvent && !seriesFixedFormat && communityGoal.enabled) {
      const goal = formToGoal(communityGoal, statFields);
      if (goal) {
        body.format = "coop_stats";
        body.statFields = JSON.stringify(statFields);
        body.statConfig = { stats: [], goal };
      }
    }

    if (isBlocksEvent) {
      body.blocks = blocks;
      if (blocks.kind === "tournament" && checkInEnabled) {
        body.checkInEnabled = true;
      }
    }

    const res = await fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setLoading(false);
    if (!res.ok) {
      const e = await res.json().catch(() => ({}));
      toast.error(e.error ?? "Fehler beim Erstellen");
      return;
    }
    const event = await res.json();
    draftDone.current = true;
    clearDraft();
    toast.success(publishMode === "scheduled" ? "Event erstellt — Veröffentlichung ist geplant" : "Event erfolgreich erstellt!");
    router.push(`/events/verwalten/${event.id}`);
  }

  async function handleSubmitSeries() {
    if (!seriesName.trim()) return;
    setLoading(true);

    const placementPointsSet = eventType === "tournament" && eventPlacementPoints.some(p => p.points > 0);
    const hasStandingsConfig = eventType === "tournament" && (statParticipationPts > 0 || statRows.length > 0 || statMatchParticipationPts !== 0 || placementPointsSet);
    const hasEventConfig = eventStatFields.length > 0;
    const hasParticipationConfig = statParticipationPts > 0;
    const hasSpectatorConfig = spectatorMode && statSpectatorParticipationPts > 0;
    const winnerStatKeys = statRows.filter(r => r.isWinnerStat).map(r => r.field);
    // Match Wins gibt es nur bei Punktewertung/Durchschnittswerten (oder wechselnden Formaten) — sonst nicht speichern
    const matchWinAllowed = eventType === "tournament" && (variousGames || supportsMatchWin(seriesFormat));
    const matchWinStatKeys = matchWinAllowed ? statRows.filter(r => r.isMatchWinStat).map(r => r.field) : [];
    const seriesStatConfig = (hasStandingsConfig || hasEventConfig || hasParticipationConfig || hasSpectatorConfig || dominionEnabled)
      ? JSON.stringify((variousGames ? (c: object) => c : toTableScoring)({
          participationPoints: statParticipationPts,
          spectatorParticipationPoints: spectatorMode ? statSpectatorParticipationPts : 0,
          ...(placementPointsSet && { eventPlacementPoints }),
          ...(eventType === "tournament" && statMatchParticipationPts ? { matchParticipationPoints: statMatchParticipationPts } : {}),
          ...(eventType === "tournament" && (variousGames || seriesFormat === SCORE_FACTOR_FORMAT) && scoreFactors.length > 0 && { scoreFactors: sanitizeScoreFactors(scoreFactors) }),
          stats: statRows.filter(r => r.field.trim()).map(r => ({ ...r, field: r.field.trim() })),
          ...(eventStatFields.length > 0 && { eventStatFields }),
          ...(winnerStatField && (eventStatFields.includes(winnerStatField) || winnerStatField === TURNIERPUNKTE_STAT) && { winnerStatField }),
          ...(winnerStatKeys.length > 0 && { winnerStatKeys }),
          ...(matchWinStatKeys.length > 0 && { matchWinStatKeys }),
          ...(dominionEnabled && dominionTriggerStats.length > 0 && {
            dominionBonus: {
              enabled: true,
              triggerStats: dominionTriggerStats,
              threshold: dominionThreshold,
              seriesPoints: dominionSeriesPoints,
            },
          }),
        }))
      : null;

    const res = await fetch("/api/events/series", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: seriesName.trim(),
        description: seriesDesc.trim() || null,
        ...(seriesCoverUrl.trim() && { coverImageUrl: seriesCoverUrl.trim() }),
        ...(seriesIcon.trim() && { icon: seriesIcon.trim() }),
        ...(seriesRules.trim() && { rules: seriesRules.trim() }),
        maxPlayers: seriesMaxPlayers ? Number(seriesMaxPlayers) : null,
        // Team-Modus als Termin-Vorlage: jeder Termin der Reihe lässt Teams antreten
        ...(teamModeOn && { teamMode: true, teamSize: Number(teamSize), teamMaxRoster: teamMaxRoster ? Number(teamMaxRoster) : null }),
        category: ruleCategoryValue,
        genre: fixedGenre || null,
        platform: fixedPlatforms.length > 0 ? fixedPlatforms.join(", ") : null,
        fixedGame: variousGames ? null : (fixedGame || null),
        // "Ohne Platzierung" mit Community-Ziel: Werte-Erfassung (Punktewertung) für alle Termine
        fixedFormat: (eventType === "tournament" && !variousGames) ? seriesFormat
          : (eventType === "community" && tournamentTemplate.communityGoal) ? "coop_stats" : null,
        discordChannelId: seriesDiscordId || null,
        ...(ruleCategoryValue === "special" && { specialRewards: { ...specialRewards, seasonBonus } }),
        // Turnier-Reihen: optionaler Saisonbonus (Server übernimmt ihn nur von Admins)
        ...(ruleCategoryValue === "competitive" && { specialRewards: { seasonBonus, pollWinner } }),
        pollsConfigJson: polls.length > 0 ? polls.slice(0, MAX_POLLS_PER_EVENT) : null,
        seriesStatConfig,
        schedule,
        createFirstEvent: schedule.rhythm ? true : createFirstEvent,
        eventType: ruleEventType,
        hidden: seriesHidden,
        registrationLocked: seriesRegistrationLocked,
        registrationGate: seriesGateAvail ? seriesGate : null,
        ...(!isCommunity && seriesOmaOriginal && { omaOriginal: true }),
        squadId: seriesSquadId || null,
        spectatorMode: ruleSpectatorMode,
        groupId: seasonPrefill?.groupId,
        ...(!isCommunity && { gameVote: { ...gameVoteCfg, enabled: variousGames && gameVoteEnabled } }),
        ...(!isCommunity && variousGames && gameVoteEnabled && { genrePlan }),
        ...(seasonPrefill?.prepare && { planned: true }),
        tournamentTemplateJson: eventType === "tournament" ? tournamentTemplate
          : tournamentTemplate.communityGoal ? { communityGoal: tournamentTemplate.communityGoal } : null,
      }),
    });

    setLoading(false);
    if (!res.ok) {
      const e = await res.json().catch(() => ({}));
      toast.error(e.error ?? "Fehler beim Erstellen der Eventreihe");
      return;
    }
    const created = await res.json();
    draftDone.current = true;
    clearDraft();
    if (created.planned) {
      toast.success(`Saison „${seriesName}" vorbereitet – sie startet automatisch, sobald „${seasonPrefill?.oldSeriesName ?? "die laufende Saison"}" abgeschlossen ist.`);
      router.push(`/events/verwalten/reihen/${created.id}`);
      return;
    }
    toast.success(
      (seasonPrefill ? `Saison „${seriesName}" gestartet` : `Eventreihe „${seriesName}" erstellt`) +
      (created.eventsCreated > 0 ? ` – ${created.eventsCreated} ${created.eventsCreated === 1 ? TERM_LABEL[schedule.mode].one : TERM_LABEL[schedule.mode].many} angelegt` : "") +
      (created.movedEvents > 0 ? ` – ${created.movedEvents} offene Termine aus der Vorsaison übernommen` : "") + "!"
    );
    router.push(`/events/verwalten/reihen/${created.id}`);
  }

  return {
    eventTemplate,
    gamePrefill,
    proposalPrefill,
    publishMode, setPublishMode, publishAt, setPublishAt,
    playHomeAway, setPlayHomeAway, 
    checkInEnabled, setCheckInEnabled,
    isRoundRobinFamily, startInPast, pendingDraft, restoreDraft, discardDraft,
    series,
    squads,
    forceSquad,
    isCommunity,
    isAdmin,
    rewardLimits,
    teamBound,
    ruleCategoryValue,
    ruleEventType,
    ruleSpectatorMode,
    specialRewards, setSpecialRewards,
    seasonBonus, setSeasonBonus,
    pollWinner, setPollWinner, eventPollWinner,
    initialSquadId,
    initialMode,
    seasonPrefill,
    gameVoteEnabled, setGameVoteEnabled, gameVoteCfg, setGameVoteCfg, genrePlan, setGenrePlan,
    tournamentTemplate, setTournamentTemplate,
    router,
    wizardMode,
    setWizardMode,
    step,
    setStep,
    loading,
    setLoading,
    category,
    setCategory,
    eventType,
    setEventType,
    spectatorMode,
    setSpectatorMode,
    title,
    setTitle,
    startAt,
    setStartAt,
    endAt,
    setEndAt,
    game,
    setGame,
    genre,
    setGenre,
    maxPlayers,
    setMaxPlayers,
    teamMode: teamModeOn,
    setTeamMode,
    teamSize,
    setTeamSize,
    teamMaxRoster,
    setTeamMaxRoster,
    description,
    setDescription,
    eventCoverUrl,
    matchParticipationPts, setMatchParticipationPts, matchWinPts, setMatchWinPts, scoreFactors, setScoreFactors,
    eventGate, setEventGate, seriesGate, setSeriesGate, eventGateAvail, seriesGateAvail, inheritedGate,
    eventRules, setEventRules, registrationClosesAt, setRegistrationClosesAt, reportGraceHours, setReportGraceHours, autoComplete, setAutoComplete, isChallengeEvent, isPeriod, endDate, partnerIds, setPartnerIds,
    setEventCoverUrl,
    discordChannelId,
    setDiscordChannelId,
    seriesMode,
    setSeriesMode: changeSeriesMode,
    inSeries,
    seriesProvides,
    seriesOverrides,
    openSeriesOverride,
    resetSeriesOverride,
    selectedSeriesId,
    setSelectedSeriesId: chooseSeries,
    newSeriesName,
    setNewSeriesName,
    newSeriesDesc,
    setNewSeriesDesc,
    format,
    setFormat,
    statFields,
    setStatFields,
    statPointsByField,
    setStatPointsByField,
    avgDirection,
    setAvgDirection,
    communityGoal,
    setCommunityGoal,
    eventRegistrationLocked,
    setEventRegistrationLocked,
    eventOmaOriginal,
    setEventOmaOriginal,
    eventSquadId,
    setEventSquadId,
    blocks,
    setBlocks,
    isBlocksEvent,
    isBlocksChallenge,
    seriesName,
    setSeriesName,
    seriesDesc,
    setSeriesDesc,
    seriesCoverUrl,
    setSeriesCoverUrl,
    seriesIcon, setSeriesIcon, seriesRules, setSeriesRules, seriesMaxPlayers, setSeriesMaxPlayers, seriesDataProblem,
    variousGames,
    setVariousGames,
    fixedGame,
    setFixedGame,
    fixedGenre,
    setFixedGenre,
    fixedPlatforms,
    setFixedPlatforms,
    seriesDiscordId,
    setSeriesDiscordId,
    seriesFormat,
    setSeriesFormat,
    schedule,
    setSchedule,
    createFirstEvent,
    setCreateFirstEvent,
    scheduleError,
    statParticipationPts,
    setStatParticipationPts,
    statSpectatorParticipationPts,
    statMatchParticipationPts,
    setStatSpectatorParticipationPts,
    eventPlacementPoints,
    setEventPlacementPoints,
    setStatMatchParticipationPts,
    statRows,
    setStatRows,
    seriesHidden,
    setSeriesHidden,
    seriesRegistrationLocked,
    setSeriesRegistrationLocked,
    seriesOmaOriginal,
    setSeriesOmaOriginal,
    seriesSquadId,
    setSeriesSquadId,
    eventStatFields,
    winnerStatField,
    setWinnerStatField,
    dominionEnabled,
    setDominionEnabled,
    dominionTriggerStats,
    setDominionTriggerStats,
    dominionThreshold,
    dominionSeriesPoints,
    polls,
    previewRewards,
    setPolls,
    isEventMode,
    isSeriesMode,
    belongsToSeries,
    selectedSeries,
    seriesFixedFormat,
    formatObj,
    hasStat,
    showsTournamentStep,
    eventDataProblem,
    canProceed,
    addPoll,
    updatePoll,
    removePoll,
    handleSubmitEvent,
    handleSubmitSeries,
  };
}

export type EventWizard = ReturnType<typeof useEventWizard>;
