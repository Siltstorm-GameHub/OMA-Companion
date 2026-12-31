import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canManageEvent, getSessionUser, requireEventManager } from "@/lib/roles";
import { ApplyMatchResultError } from "@/lib/tournaments/applyMatchResult";
import { myTeamEntryId } from "@/lib/team-entries";
import {
  MAX_NOTE_LENGTH,
  MAX_SCREENSHOTS,
  applySubmissionValues,
  checkSubmissionValues,
  fallbackAfterReject,
  submissionValues,
  cleanInt,
  cleanStats,
  statDecimalsFor,
  isParticipantEditLocked,
  isProofUrl,
  isDuelMatch,
  submissionSubject,
  type SubmissionValues,
} from "@/lib/tournaments/matchSubmissions";
import { notifyManagersOfSubmission } from "@/lib/tournaments/submissionNotifications";
import { isChallengeSeriesEvent } from "@/lib/series-schedule-server";
import { autoCompletes, CHALLENGE_SELECT, formatReportDeadline, reportDeadline, reportDeadlinePassed } from "@/lib/challenge";
import { getStudioUser } from "@/lib/studio/auth";
import { recordCalibrationUse } from "@/lib/studio/calibration";
import { tracksMatchWin } from "@/lib/tournaments/match-win-tracking";
import { pickFactorChoices } from "@/lib/score-factor";
import { activeScoreFactors } from "@/lib/score-factor-active";
import { TEAM_KEY, isTeamRelation, teamForReport, teamOf } from "@/lib/tournaments/match-teams";

/** Angaben der Desktop-App zur Ergebniserkennung (siehe MatchResultSubmission.ocrJson) säubern. */
function cleanOcr(v: unknown): string | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  // vision = vom optionalen Bild-Modell auf dem PC des Melders gelesen
  const source = o.source === "calibrated" || o.source === "text" || o.source === "vision" ? o.source : null;
  if (!source) return null;
  const editedFields = Array.isArray(o.editedFields)
    ? o.editedFields.filter((x): x is string => typeof x === "string").map((x) => x.slice(0, 40)).slice(0, 12)
    : [];
  return JSON.stringify({ source, edited: o.edited === true || editedFields.length > 0, editedFields, lobby: o.lobby === true });
}

function fail(err: unknown) {
  if (err instanceof ApplyMatchResultError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  throw err;
}

/**
 * Teilnehmer meldet ein Ergebnis (eigenes oder das eines anderen Spielers), erneutes Senden ersetzt die eigene Meldung.
 * Mit Screenshot ist es sofort sichtbar (vorläufig). Ohne Screenshot wird es erst eingetragen, wenn der Gegner es
 * bestätigt (gleiches Ergebnis) oder ein Verwalter es prüft.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await params;
  // Auch aus der verbundenen Desktop-App (Geräte-Schlüssel, siehe lib/studio/auth.ts) — gleiche Regeln wie im Browser
  const user = (await getSessionUser()) ?? (await getStudioUser(req));
  if (!user) return NextResponse.json({ error: "Nicht autorisiert" }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body.matchId !== "string") {
    return NextResponse.json({ error: "Ungültige Eingabe" }, { status: 400 });
  }

  // "Bestätigen": der Gegner übernimmt eine vorhandene Meldung des anderen Spielers ohne eigenen Screenshot
  const isConfirm = body.confirm === true;
  const urls: unknown = isConfirm ? [] : (body.screenshotUrls ?? []);
  if (!isConfirm && (!Array.isArray(urls) || urls.length > MAX_SCREENSHOTS || !urls.every(isProofUrl))) {
    return NextResponse.json({ error: `Höchstens ${MAX_SCREENSHOTS} Screenshots als Nachweis` }, { status: 400 });
  }
  // Ohne Nachweis: nicht vorläufig eintragen, sondern auf Bestätigung (Gegner oder Verwalter) warten
  const hasProof = Array.isArray(urls) && urls.length > 0;

  const match = await prisma.match.findFirst({
    where: { id: body.matchId, eventId },
    include: {
      entries: { select: { userId: true, statsJson: true } },
      event: { select: {
        ...CHALLENGE_SELECT, tournamentStatus: true, status: true,
        seriesId: true, statFields: true, statConfigJson: true, seriesEventConfigJson: true, series: { select: { ...CHALLENGE_SELECT.series.select, seriesStatConfig: true } },
      } },
    },
  });
  if (!match) return NextResponse.json({ error: "Match nicht gefunden" }, { status: 404 });

  // Jeder Teilnehmer des Events (kein Zuschauer) darf Ergebnisse melden — auch für Matches/Spieler,
  // an denen er selbst nicht beteiligt ist.
  // Team-Modus: im Baum steht die Team-Meldung des Spielers statt seiner userId (lib/team-entries.ts)
  const me = (await myTeamEntryId(eventId, user.id)) ?? user.id;
  const isInMatch =
    match.player1Id === me || match.player2Id === me || match.entries.some((e) => e.userId === user.id);
  if (!isInMatch) {
    const [reg, participant] = await Promise.all([
      prisma.eventRegistration.findUnique({ where: { userId_eventId: { userId: user.id, eventId } }, select: { role: true } }),
      prisma.tournamentParticipant.findUnique({ where: { eventId_userId: { eventId, userId: user.id } }, select: { id: true } }),
    ]);
    // Verwalter des Events (Ersteller, Captain, Mods) dürfen ebenfalls melden, auch ohne mitzuspielen
    if (!participant && (!reg || reg.role === "spectator") && !(await canManageEvent(user, eventId))) {
      return NextResponse.json({ error: "Nur Teilnehmer des Events können Ergebnisse melden" }, { status: 403 });
    }
  }

  // FFA/Coop: Für welchen Spieler werden die Werte gemeldet? (Standard: der Melder selbst)
  const isDuel = isDuelMatch(match);
  const subjectId = !isDuel && typeof body.forUserId === "string" && body.forUserId ? body.forUserId : user.id;
  if (!isDuel && !match.entries.some((e) => e.userId === subjectId)) {
    return NextResponse.json({ error: "Dieser Spieler spielt in diesem Match nicht mit" }, { status: 400 });
  }
  const forUserId = subjectId === user.id ? "" : subjectId;

  if (isParticipantEditLocked(match.event)) {
    return NextResponse.json(
      { error: "Die aktive Eventphase ist abgeschlossen — Ergebnisse können nicht mehr geändert werden" },
      { status: 409 },
    );
  }

  // Challenge: nach der Meldefrist tragen nur noch die Verwalter Ergebnisse ein (lib/challenge.ts)
  const deadline = reportDeadline(match.event);
  if (deadline && reportDeadlinePassed(match.event) && !(await canManageEvent(user, eventId))) {
    return NextResponse.json({ error: `Ergebnisse konntest du bis ${formatReportDeadline(deadline)} Uhr melden, die Frist ist vorbei.` }, { status: 409 });
  }

  // Automatischer Abschluss: ohne Screenshot würde die Meldung am Ende verworfen — gleich sagen
  if (!hasProof && !isConfirm && autoCompletes(match.event)) {
    return NextResponse.json({ error: "Bei dieser Challenge zählt dein Ergebnis nur mit Screenshot. Bitte lade einen hoch." }, { status: 400 });
  }

  const existing = await prisma.matchResultSubmission.findUnique({
    where: { matchId_userId_forUserId: { matchId: match.id, userId: user.id, forUserId } },
  });

  // 1v1: Meldung des Gegners (der jeweils andere Spieler des Matches), falls vorhanden
  const opponentId = isDuel && (match.player1Id === me || match.player2Id === me)
    ? (match.player1Id === me ? match.player2Id : match.player1Id)
    : null;
  // Gegner-Team: Meldung eines beliebigen Spielers aus dessen Lineup (neueste zuerst)
  const opponentSub = !opponentId ? null : me !== user.id
    ? await prisma.matchResultSubmission.findFirst({
        where: { matchId: match.id, forUserId: "", status: "pending", user: { eventRegistrations: { some: { eventId, teamEntryId: opponentId } } } },
        orderBy: { createdAt: "desc" },
      })
    : await prisma.matchResultSubmission.findUnique({
        where: { matchId_userId_forUserId: { matchId: match.id, userId: opponentId, forUserId: "" } },
      });
  if (isConfirm) {
    if (!opponentSub || opponentSub.status !== "pending") {
      return NextResponse.json({ error: "Es gibt keine offene Meldung deines Gegners zum Bestätigen" }, { status: 400 });
    }
    body.score1 = opponentSub.score1;
    body.score2 = opponentSub.score2;
    body.advancerId = opponentSub.advancerId;
    body.note = "Ergebnis des Gegners bestätigt";
  }

  // Angaben zu den Multiplikator-Regeln (z.B. Rolle, Wellen), siehe lib/score-factor.ts
  const factorChoices = isDuel ? {} : pickFactorChoices(
    activeScoreFactors({ ...match.event, seriesStatConfig: match.event.series?.seriesStatConfig ?? null }), body.factors);

  try {
    const data = {
      eventId,
      score1: cleanInt(body.score1),
      score2: cleanInt(body.score2),
      // Nur bei Gleichstand im K.O.-Spiel von Bedeutung (Elfmeterschießen)
      advancerId: isDuel && (body.advancerId === match.player1Id || body.advancerId === match.player2Id) ? body.advancerId as string : null,
      placement: cleanInt(body.placement, 1000),
      score: cleanInt(body.score, 10_000_000),
      statsJson: (() => {
        const s: Record<string, number | string> | null = cleanStats(body.statsJson, statDecimalsFor(match.event.format));
        if (isDuel || !tracksMatchWin({ ...match.event, seriesStatConfig: match.event.series?.seriesStatConfig ?? null })) return s ? JSON.stringify({ ...s, ...factorChoices }) : null;
        // Match Win mit zwei Teams: die App meldet, ob der Spieler im Team des Melders war -> Team A/B der Runde
        const out: Record<string, number | string> = { ...(s ?? {}) };
        if (out["Match Win"] != null) out["Match Win"] = Number(out["Match Win"]) > 0 ? 1 : 0;
        if (isTeamRelation(body.team)) {
          const parse = (j: string | null) => { try { return j ? JSON.parse(j) as Record<string, unknown> : null; } catch { return null; } };
          out[TEAM_KEY] = teamForReport({
            entries: match.entries.map((e) => ({ userId: e.userId, stats: parse(e.statsJson) })),
            submitterId: user.id,
            relation: body.team,
            matchWin: typeof out["Match Win"] === "number" ? out["Match Win"] : null,
          });
        }
        return Object.keys(out).length ? JSON.stringify({ ...out, ...factorChoices }) : null;
      })(),
      note: typeof body.note === "string" && body.note.trim() ? body.note.trim().slice(0, MAX_NOTE_LENGTH) : null,
      screenshotUrls: JSON.stringify(urls),
      status: "pending",
      reviewedById: null,
      reviewedAt: null,
      reviewNote: null,
      originalJson: null,
      ocrJson: cleanOcr(body.ocr),
    };
    const hasValue = data.score1 != null || data.score2 != null || data.placement != null || data.score != null || data.statsJson;
    if (!hasValue) return NextResponse.json({ error: "Bitte ein Ergebnis angeben" }, { status: 400 });

    const values: SubmissionValues = {
      score1: data.score1, score2: data.score2, advancerId: data.advancerId, placement: data.placement, score: data.score,
      statsJson: data.statsJson ? JSON.parse(data.statsJson) : null,
    };
    // Vorab prüfen (z.B. Unentschieden im K.-o.-Baum), damit keine unbrauchbare Meldung gespeichert wird.
    await checkSubmissionValues(eventId, subjectId, match.id, values);

    // Trefferquote der Kalibrierung zählen (nur Meldungen aus der App mit kalibrierter Erkennung)
    const ocr = data.ocrJson ? JSON.parse(data.ocrJson) as { source: string; edited: boolean; kind?: string } : null;
    if (ocr?.source === "calibrated") await recordCalibrationUse(match.event.game, isDuel ? "duel" : "stats", ocr.edited);

    const submission = await prisma.matchResultSubmission.upsert({
      where: { matchId_userId_forUserId: { matchId: match.id, userId: user.id, forUserId } },
      create: { ...data, matchId: match.id, userId: user.id, forUserId },
      update: { ...data, applied: false },
    });

    // Direkt für alle sichtbar — außer ein Admin hat das Ergebnis dieses Matches bereits bestätigt;
    // dann bleibt die Korrektur offen, bis ein Admin sie prüft.
    // Challenge-Reihe (ein Match je Runde): die neue Meldung ersetzt die vorige immer sofort — auch nach
    // einer Admin-Bestätigung; das Match gilt dann wieder als unbestätigt und wartet auf die Prüfung.
    const fresh = await prisma.match.findUnique({ where: { id: match.id }, select: { resultConfirmed: true, playedAt: true } });
    const adminConfirmed = !!fresh?.playedAt && fresh.resultConfirmed && !(await isChallengeSeriesEvent(eventId));
    // Kann das Ergebnis gerade nicht eingetragen werden (z.B. Folgespiel schon gespielt), bleibt die Meldung
    // gespeichert und wartet auf die Prüfung — statt dem Spieler einen Fehler zu zeigen, obwohl sie gespeichert ist
    let heldBack: string | null = null;
    if (!adminConfirmed && (hasProof || isConfirm)) {
      try {
        await applySubmissionValues(eventId, submission.id, subjectId, match.id, values, true, { id: user.id, label: "Spieler-Meldung" });
      } catch (err) {
        if (!(err instanceof ApplyMatchResultError)) throw err;
        heldBack = err.message;
      }
    }

    // Beide Spieler haben übereinstimmend gemeldet → ohne Admin endgültig übernehmen (mit Punkten).
    // Weichen die Meldungen ab oder hat ein Admin das Match schon bestätigt, bleibt es bei der Prüfung.
    let confirmedByBoth = false;
    if (!adminConfirmed && !heldBack && opponentSub && opponentSub.status === "pending"
        && opponentSub.score1 === values.score1 && opponentSub.score2 === values.score2
        && (opponentSub.advancerId ?? null) === (values.advancerId ?? null)) {
      try {
        await applySubmissionValues(eventId, submission.id, subjectId, match.id, values, false, { id: null, label: "Beide Spieler" });
        await prisma.matchResultSubmission.updateMany({
          where: { id: { in: [submission.id, opponentSub.id] }, status: "pending" },
          data: { status: "approved", reviewedAt: new Date(), reviewNote: "Von beiden Spielern übereinstimmend gemeldet" },
        });
        confirmedByBoth = true;
      } catch (err) {
        // z.B. Folgespiel schon gespielt — dann entscheidet ein Admin wie bisher
        if (!(err instanceof ApplyMatchResultError)) throw err;
      }
    }
    // Gegner hat etwas anderes gemeldet → beide sehen den Widerspruch, der Verwalter wird sofort informiert
    const conflict = !!opponentSub && opponentSub.status === "pending" && !confirmedByBoth
      && (opponentSub.score1 !== values.score1 || opponentSub.score2 !== values.score2);
    await notifyManagersOfSubmission(eventId, { reporterId: user.id, conflict }).catch(() => {});
    const noProof = !hasProof && !isConfirm && !confirmedByBoth;
    return NextResponse.json({
      ...submission, visible: confirmedByBoth || (!adminConfirmed && !heldBack && !noProof), confirmedByBoth, heldBack, conflict, noProof,
    }, { status: existing ? 200 : 201 });
  } catch (err) {
    return fail(err);
  }
}

/** Admin/Moderator prüft eine Meldung: approve (so übernehmen), correct (mit eigenen Werten übernehmen), reject. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await params;
  const reviewer = await requireEventManager(eventId);
  const body = await req.json().catch(() => null);
  if (!body || typeof body.submissionId !== "string" || !["approve", "correct", "reject"].includes(body.action)) {
    return NextResponse.json({ error: "Ungültige Eingabe" }, { status: 400 });
  }

  const sub = await prisma.matchResultSubmission.findFirst({ where: { id: body.submissionId, eventId } });
  if (!sub) return NextResponse.json({ error: "Meldung nicht gefunden" }, { status: 404 });
  // Durchschnittswerte erlauben bei einer Korrektur ebenfalls 2 Nachkommastellen
  const ev = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      format: true, statFields: true, statConfigJson: true, seriesEventConfigJson: true, completionData: true,
      series: { select: { seriesStatConfig: true } },
    },
  });
  const statDecimals = statDecimalsFor(ev?.format);
  const factors = ev ? activeScoreFactors({ ...ev, seriesStatConfig: ev.series?.seriesStatConfig ?? null }) : [];

  const reviewNote =
    typeof body.reviewNote === "string" && body.reviewNote.trim() ? body.reviewNote.trim().slice(0, MAX_NOTE_LENGTH) : null;

  // Atomar "beanspruchen": zwei Admins (oder Doppelklick) können dieselbe Meldung nicht parallel übernehmen.
  const claimed = await prisma.matchResultSubmission.updateMany({
    where: { id: sub.id, status: "pending" },
    data: { status: "processing" },
  });
  if (claimed.count === 0) {
    return NextResponse.json({ error: "Meldung wurde bereits bearbeitet oder vom Spieler geändert — bitte neu laden" }, { status: 409 });
  }

  const release = () =>
    prisma.matchResultSubmission.updateMany({ where: { id: sub.id, status: "processing" }, data: { status: "pending" } });

  try {
    const base = { reviewedById: reviewer.id, reviewedAt: new Date(), reviewNote };
    let data: Record<string, unknown>;

    if (body.action === "reject") {
      // War sie eingetragen: eine andere offene Meldung zum selben Match übernimmt vorläufig, sonst zurücksetzen
      if (sub.applied) await fallbackAfterReject(eventId, sub, { id: reviewer.id, label: "Prüfung" });
      data = { ...base, status: "rejected", applied: false };
    } else {
      const original = submissionValues(sub);
      const values =
        body.action === "correct"
          ? {
              score1: cleanInt(body.score1),
              score2: cleanInt(body.score2),
              advancerId: typeof body.advancerId === "string" ? body.advancerId : null,
              placement: cleanInt(body.placement, 1000),
              score: cleanInt(body.score, 10_000_000),
              // Team-Marker der Meldung bleibt bei einer Korrektur der Werte erhalten
              statsJson: (() => {
                const s: Record<string, number | string> | null = cleanStats(body.statsJson, statDecimals);
                const t = teamOf(original.statsJson);
                const markers = { ...(t && { [TEAM_KEY]: t }), ...pickFactorChoices(factors, body.factors ?? original.statsJson) };
                return Object.keys(markers).length ? { ...(s ?? {}), ...markers } : s;
              })(),
            }
          : original;

      await applySubmissionValues(eventId, sub.id, submissionSubject(sub), sub.matchId, values, false, { id: reviewer.id, label: "Prüfung" });

      data = {
        ...base,
        status: body.action === "correct" ? "corrected" : "approved",
        ...(body.action === "correct"
          ? { ...values, statsJson: values.statsJson ? JSON.stringify(values.statsJson) : null, originalJson: JSON.stringify(original) }
          : {}),
      };
    }

    // Hat der Spieler währenddessen neu gemeldet (Status wieder "pending"), bleibt seine neue Meldung offen.
    const done = await prisma.matchResultSubmission.updateMany({ where: { id: sub.id, status: "processing" }, data });
    const updated = await prisma.matchResultSubmission.findUnique({ where: { id: sub.id } });
    return NextResponse.json({ ...updated, supersededByPlayer: done.count === 0 });
  } catch (err) {
    await release();
    return fail(err);
  }
}
