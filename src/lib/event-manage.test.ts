import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { actionFor, groupManageEvents, lifecycleStep, matchesQuery, missingAnnouncement, phaseCounts, registrationsWaiting, resultsMissing, seriesProgress, statusText, type ManageEvent } from "./event-manage";

// Mo 16. Nov 2026, 15:00 Berlin
const NOW = new Date("2026-11-16T14:00:00Z");
const H = 3_600_000;
const at = (h: number) => new Date(NOW.getTime() + h * H);

const ev = (o: Partial<ManageEvent>): ManageEvent => ({
  id: "e", title: "Event", status: "open", startAt: at(5), endAt: null, game: null, maxPlayers: null, players: 0,
  tournamentStatus: null, hidden: false, approvalStatus: null, completed: false, series: null, createdBy: null, ...o,
});

describe("Verwalten: Aktionen", () => {
  test("Turnier, Umfragephase, vorbei und nicht abgeschlossen", () => {
    assert.equal(actionFor(ev({ tournamentStatus: "active" }), NOW)?.button, "Spielplan");
    assert.equal(actionFor(ev({ status: "umfrage", startAt: at(-5) }), NOW)?.kind, "poll");
    const late = actionFor(ev({ startAt: at(-80) }), NOW);
    assert.equal(late?.kind, "complete");
    assert.equal(late?.late, true);
    assert.equal(actionFor(ev({ startAt: at(-3) }), NOW)?.late, false);
    assert.equal(actionFor(ev({ startAt: at(5) }), NOW), null);
    assert.equal(actionFor(ev({ status: "finished", startAt: at(-80) }), NOW), null);
    // Zeitraum-Event läuft noch → keine Aktion
    assert.equal(actionFor(ev({ startAt: at(-24), endAt: at(24) }), NOW), null);
  });

  test("Turnier vorbei ohne gespieltes Match: abschließen statt Spielplan", () => {
    const a = actionFor(ev({ tournamentStatus: "active", startAt: at(-5), playedMatches: 0 }), NOW);
    assert.equal(a?.kind, "complete");
    assert.equal(a?.label, "Vorbei, kein Match eingetragen");
    // mit gespieltem Match, unbekannter Zahl oder noch nicht vorbei bleibt es beim Spielplan
    assert.equal(actionFor(ev({ tournamentStatus: "active", startAt: at(-5), playedMatches: 2 }), NOW)?.button, "Spielplan");
    assert.equal(actionFor(ev({ tournamentStatus: "active", startAt: at(-5) }), NOW)?.button, "Spielplan");
    assert.equal(actionFor(ev({ tournamentStatus: "pending", startAt: at(5), playedMatches: 0 }), NOW)?.button, "Spielplan");
  });

  test("Discord-Ankündigung fehlt nur bei anstehenden, sichtbaren und freigegebenen Events", () => {
    const e = { status: "open", startAt: at(24), hidden: false, approvalStatus: null, discordMessageId: null, series: null };
    assert.equal(missingAnnouncement(e, NOW), true);
    assert.equal(missingAnnouncement({ ...e, approvalStatus: "approved" }, NOW), true);
    assert.equal(missingAnnouncement({ ...e, discordMessageId: "1" }, NOW), false);
    assert.equal(missingAnnouncement({ ...e, startAt: at(-1) }, NOW), false);
    assert.equal(missingAnnouncement({ ...e, status: "cancelled" }, NOW), false);
    assert.equal(missingAnnouncement({ ...e, hidden: true }, NOW), false);
    assert.equal(missingAnnouncement({ ...e, approvalStatus: "pending" }, NOW), false);
    assert.equal(missingAnnouncement({ ...e, series: { hidden: false, approvalStatus: "pending" } }, NOW), false);
    assert.equal(missingAnnouncement({ ...e, series: { hidden: true, approvalStatus: null } }, NOW), false);
  });

  test("Ergebnisse fehlen nur, wenn das Event stattfand und jemand dabei war", () => {
    const done = { status: "finished", startAt: at(-80) };
    assert.equal(resultsMissing(ev({ ...done, players: 4 })), true);
    assert.equal(resultsMissing(ev({ ...done, players: 4, completed: true })), false);
    assert.equal(resultsMissing(ev({ ...done, players: 0 })), false);
    assert.equal(resultsMissing(ev({ ...done, players: 4, status: "cancelled" })), false);
    assert.equal(resultsMissing(ev({ ...done, players: 0, playedMatches: 2 })), true);
  });

  test("Fand nicht statt", () => {
    assert.equal(statusText(ev({ status: "finished", startAt: at(-5), completed: true, notHeld: true }), NOW), "Fand nicht statt");
  });

  test("Status in Klartext", () => {
    assert.equal(statusText(ev({}), NOW), "Anmeldung offen");
    assert.equal(statusText(ev({ maxPlayers: 4, players: 4 }), NOW), "Voll");
    assert.equal(statusText(ev({ status: "closed" }), NOW), "Voll");
    assert.equal(statusText(ev({ startAt: at(-1), endAt: at(2) }), NOW), "Läuft");
    assert.equal(statusText(ev({ status: "finished", completed: true }), NOW), "Abgeschlossen");
    assert.equal(statusText(ev({ status: "umfrage" }), NOW), "Umfragephase");
  });
});

describe("Verwalten: Dauer-Events und Umfragen", () => {
  test("Laufende Runde erst in den letzten 24 Std mit Aufgabe", () => {
    // Runde läuft noch 3 Tage → nichts zu tun, Phase Läuft
    const long = ev({ id: "cyc", tournamentStatus: "active", startAt: at(-48), endAt: at(72) });
    assert.equal(actionFor(long, NOW), null);
    assert.deepEqual(groupManageEvents([long], NOW).rows.map((r) => [r.phase, r.tasks.length]), [["running", 0]]);
    // endet in 5 Std → Spielplan mit Restzeit
    // Challenge mit Meldefrist: nach dem Ende erst drängen, wenn auch die Frist um ist
    const waiting = { tournamentStatus: "active", startAt: at(-200), endAt: at(-60), playedMatches: 1 };
    const grace = actionFor(ev({ ...waiting, reportUntil: at(12) }), NOW);
    assert.equal(grace?.late, false);
    assert.match(grace!.label, /noch gemeldet werden \(noch 12 Std\)/);
    assert.equal(actionFor(ev({ ...waiting, reportUntil: at(-12) }), NOW)?.late, false);
    assert.equal(actionFor(ev(waiting), NOW)?.late, true);
    // Automatischer Abschluss: Prüfzeit drängt nicht, angehalten steht der Grund da
    const review = { ...waiting, reportUntil: at(-60), autoCompleteAt: at(10) };
    assert.match(actionFor(ev(review), NOW)!.label, /automatisch abgeschlossen \(noch 10 Std\)/);
    assert.equal(actionFor(ev(review), NOW)?.late, false);
    const held = actionFor(ev({ ...review, autoHold: "Kein Wert" }), NOW);
    assert.match(held!.label, /angehalten: Kein Wert/);
    assert.equal(held?.late, true);
    const soon = actionFor(ev({ tournamentStatus: "active", startAt: at(-48), endAt: at(5) }), NOW);
    assert.equal(soon?.button, "Spielplan");
    assert.match(soon?.label ?? "", /Runde endet bald \(noch 5 Std\)/);
    // Turnier ohne Zeitraum bleibt wie bisher
    assert.equal(actionFor(ev({ tournamentStatus: "active", startAt: at(-1) }), NOW)?.label, "Läuft, Ergebnisse eintragen");
  });

  test("Laufende Umfrage mit Restzeit, danach abschließen", () => {
    const open = actionFor(ev({ status: "umfrage", startAt: at(-30), pollEndsAt: at(20) }), NOW);
    assert.equal(open?.kind, "poll");
    assert.equal(open?.button, "Ansehen");
    assert.match(open?.label ?? "", /Umfrage läuft, noch 20 Std/);
    const over = actionFor(ev({ status: "umfrage", startAt: at(-90), pollEndsAt: at(-60) }), NOW);
    assert.equal(over?.button, "Abschließen");
    assert.equal(over?.late, true);
  });
});

describe("Verwalten: offene Anmeldungen", () => {
  const openRequests = { count: 2, since: at(-3) };
  test("Aufgabe am Event, Phase bleibt", () => {
    const e = ev({ id: "gate", startAt: at(48), openRequests });
    const [row] = groupManageEvents([e], NOW).rows;
    assert.equal(row.phase, "signup");
    assert.deepEqual(row.tasks.map((t) => t.label), ["2 Anmeldungen prüfen"]);
    // Zeitraum-Event läuft noch, volles Event kann noch bestätigen (Warteliste)
    assert.equal(registrationsWaiting(ev({ startAt: at(-24), endAt: at(24), openRequests }), NOW), true);
    assert.equal(registrationsWaiting(ev({ status: "closed", startAt: at(24), openRequests }), NOW), true);
  });
  test("Ohne Anfragen, vorbei oder abgesagt: nichts zu tun", () => {
    assert.equal(registrationsWaiting(ev({ startAt: at(48) }), NOW), false);
    assert.equal(registrationsWaiting(ev({ startAt: at(-2), openRequests }), NOW), false);
    assert.equal(registrationsWaiting(ev({ status: "cancelled", startAt: at(48), openRequests }), NOW), false);
  });
  test("Mehrere Aufgaben stehen in einer Zeile", () => {
    const rows = groupManageEvents([ev({ id: "x", tournamentStatus: "pending", startAt: at(5), openRequests })], NOW, new Set(["x"])).rows;
    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0].tasks.map((t) => t.kind), ["tournament", "approval", "registrations"]);
  });
});

describe("Verwalten: Phasen und Reihenfolge", () => {
  test("Überfällig, Aufgaben, Rest nach nächstem Zeitpunkt; Beendetes getrennt", () => {
    const g = groupManageEvents([
      ev({ id: "later", startAt: at(24 * 10) }),
      ev({ id: "today", startAt: at(3) }),
      ev({ id: "overdue", startAt: at(-80) }),
      ev({ id: "fresh", startAt: at(-2) }),
      ev({ id: "done", status: "finished", startAt: at(-100), completed: true }),
      ev({ id: "off", status: "cancelled", startAt: at(10) }),
      ev({ id: "running", startAt: at(-24), endAt: at(48) }),
      ev({ id: "poll", status: "umfrage", startAt: at(-30), pollEndsAt: at(20) }),
      ev({ id: "pollOver", status: "umfrage", startAt: at(-20), pollEndsAt: at(-1) }),
      // "closed" = voll: steht weiter an, ist nicht beendet
      ev({ id: "full", status: "closed", startAt: at(26) }),
      ev({ id: "cup", tournamentStatus: "active", startAt: at(-1) }),
    ], NOW);
    assert.deepEqual(g.rows.map((r) => [r.ev.id, r.phase]), [
      ["overdue", "finish"], ["pollOver", "finish"], ["fresh", "finish"], ["cup", "running"],
      ["today", "signup"], ["poll", "poll"], ["full", "signup"], ["running", "running"], ["later", "signup"],
    ]);
    assert.deepEqual(g.past.map((e) => e.id), ["off", "done"]);
    const c = phaseCounts(g.rows);
    assert.deepEqual(c.finish, { total: 3, needs: 3, late: 1 });
    assert.deepEqual(c.running, { total: 2, needs: 1, late: 0 });
    // Laufende Umfrage: nichts zu tun
    assert.deepEqual(c.poll, { total: 1, needs: 0, late: 0 });
    assert.deepEqual(c.signup, { total: 3, needs: 0, late: 0 });
  });

  test("Dauer-Event nach dem Ende gehört in den Abschluss", () => {
    const [r] = groupManageEvents([ev({ tournamentStatus: "active", startAt: at(-24 * 90), endAt: at(-1), playedMatches: 1 })], NOW).rows;
    assert.equal(r.phase, "finish");
    assert.equal(r.tasks[0].button, "Abschließen");
    // Turnierabend, der länger dauert als geplant, läuft weiter
    const [evening] = groupManageEvents([ev({ tournamentStatus: "active", startAt: at(-4), endAt: at(-1), playedMatches: 1 })], NOW).rows;
    assert.equal(evening.phase, "running");
    assert.equal(evening.tasks[0].label, "Läuft, Ergebnisse eintragen");
  });
});

describe("Verwalten: Reihen und Suche", () => {
  test("Fortschritt und Saison durch", () => {
    const events = [
      { startAt: at(-200), endAt: null, status: "finished" },
      { startAt: at(-100), endAt: null, status: "finished" },
      { startAt: at(50), endAt: null, status: "open" },
    ];
    assert.deepEqual(seriesProgress(events, false, NOW), { played: 2, total: 3, next: at(50), seasonDone: false });
    const done = seriesProgress(events.slice(0, 2), false, NOW);
    assert.equal(done.seasonDone, true);
    assert.equal(seriesProgress(events.slice(0, 2), true, NOW).seasonDone, false);
    assert.equal(seriesProgress([], false, NOW).seasonDone, false);
  });

  test("Suche über Titel, Spiel, Reihe, Ersteller", () => {
    const e = ev({ title: "Wochen-Cup", game: "Rocket League", series: { id: "s", name: "Liga", icon: null, index: 1, total: 4 }, createdBy: "Lena" });
    assert.ok(matchesQuery(e, "rocket"));
    assert.ok(matchesQuery(e, "liga"));
    assert.ok(matchesQuery(e, "LENA"));
    assert.ok(matchesQuery(e, ""));
    assert.ok(!matchesQuery(e, "valorant"));
  });
});

describe("Verwalten: Ablauf-Leiste", () => {
  test("Schritt aus Status und Zeit", () => {
    assert.equal(lifecycleStep({ status: "open", startAt: at(5), endAt: null }, NOW), 0);
    assert.equal(lifecycleStep({ status: "active", startAt: at(-1), endAt: null }, NOW), 1);
    assert.equal(lifecycleStep({ status: "open", startAt: at(-1), endAt: at(2) }, NOW), 1);
    // Ohne Ende und ohne aktiven Status: nach dem Start ist der Abschluss dran
    assert.equal(lifecycleStep({ status: "open", startAt: at(-1), endAt: null }, NOW), 2);
    assert.equal(lifecycleStep({ status: "open", startAt: at(-5), endAt: at(-1) }, NOW), 2);
    assert.equal(lifecycleStep({ status: "umfrage", startAt: at(-5), endAt: null }, NOW), 2);
    assert.equal(lifecycleStep({ status: "finished", startAt: at(-50), endAt: null }, NOW), 3);
  });
});
