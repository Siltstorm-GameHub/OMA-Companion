import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { applyEventStatOverride, computeLiveLigaPunkte, computeTurnierpunkte, type StatConfig } from "./series-event-points";
import {
  DEFAULT_NUMBER_RULE, describeRule, factorKey, missingFactors, newFactorId, numberFactor, ownScoreFactors, pickFactorChoices,
  resolveFactor, ruleSummary, sanitizeScoreFactors, totalCap, withTotalCap, type ScoreFactor,
} from "./score-factor";
import { activeScoreFactors, pinScoreFactors, unpinScoreFactors } from "./score-factor-active";

const diff: ScoreFactor = {
  id: "diff", name: "Schwierigkeitsgrad", kind: "choice",
  options: [{ id: "leicht", label: "Leicht", factor: 1 }, { id: "schwer", label: "Schwer", factor: 1.5 }, { id: "krumm", label: "Krumm", factor: 1.1 }],
};
const role: ScoreFactor = {
  id: "role", name: "Rolle", kind: "choice",
  options: [{ id: "tank", label: "Tank", factor: 1 }, { id: "supp", label: "Supporter", factor: 1, byField: { Kills: 2 } }],
};
const waves: ScoreFactor = { id: "waves", name: "Wellen", kind: "number", options: [], number: { ...DEFAULT_NUMBER_RULE } };
const wavesStat: ScoreFactor = { ...waves, number: { ...DEFAULT_NUMBER_RULE, stat: "Welle" } };
const deathless: ScoreFactor = { id: "life", name: "Ohne Tod", kind: "yesno", options: [], yesNo: { yes: { factor: 2 }, no: { factor: 1 } } };
const K = factorKey(diff);
const cfg: StatConfig = { participationPoints: 0, stats: [{ field: "Punkte", pointsPer: 1 }, { field: "Bonus", pointsPer: 10 }], scoreFactors: [diff] };
const entry = (userId: string, stats: Record<string, unknown>) => ({ userId, statsJson: JSON.stringify(stats) });
const round = (...entries: ReturnType<typeof entry>[]) => [{ entries }];
const points = (rules: ScoreFactor[], stats: Record<string, unknown>, fields = ["Punkte"]) =>
  computeTurnierpunkte(round(entry("a", stats)), { stats: fields.map(field => ({ field, pointsPer: 1 })), scoreFactors: rules }, "coop_stats").a;

describe("Eventpunkte mit Auswahl", () => {
  test("multipliziert die Stats mit der gewählten Option", () => {
    const pts = computeTurnierpunkte(round(entry("a", { Punkte: 1200, [K]: "schwer" }), entry("b", { Punkte: 1500, [K]: "leicht" })), cfg, "coop_stats");
    assert.deepEqual(pts, { a: 1800, b: 1500 });
  });
  test("jede Runde zählt mit ihrer eigenen Auswahl", () => {
    const ms = [...round(entry("a", { Punkte: 100, [K]: "schwer" })), ...round(entry("a", { Punkte: 100, [K]: "leicht" }))];
    assert.deepEqual(computeTurnierpunkte(ms, cfg, "coop_stats"), { a: 250 });
  });
  test("ohne oder mit unbekannter Auswahl ×1", () => {
    assert.equal(points([diff], { Punkte: 10 }), 10);
    assert.equal(points([diff], { Punkte: 10, [K]: "weg" }), 10);
  });
  test("Rolle: Faktor je Statistik verschieden", () => {
    assert.equal(points([role], { Kills: 10, Heilung: 100, _f_role: "supp" }, ["Kills", "Heilung"]), 120);
    assert.equal(points([role], { Kills: 10, Heilung: 100, _f_role: "tank" }, ["Kills", "Heilung"]), 110);
  });
  test("nur ausgewählte Stats, keine Teilnahme-, Platz- oder Match-Win-Punkte", () => {
    const c: StatConfig = { ...cfg, scoreFactors: [{ ...diff, fields: ["Punkte"] }], matchParticipationPoints: 5, matchWinPoints: 2, placementPoints: { "1": 3 } };
    const pts = computeTurnierpunkte(round(entry("a", { Punkte: 100, Bonus: 1, "Match Win": 1, Platzierung: 1, [K]: "schwer" })), c, "coop_stats");
    assert.deepEqual(pts, { a: 150 + 10 + 5 + 2 + 3 });
  });
  test("keine Rundungsreste", () => assert.equal(points([diff], { Punkte: 3, [K]: "krumm" }), 3.3));
  test("andere Formate bleiben unberührt", () => {
    assert.deepEqual(computeTurnierpunkte(round(entry("a", { Punkte: 100, [K]: "schwer" })), cfg, "avg_stats"), { a: 100 });
    assert.deepEqual(computeTurnierpunkte(round(entry("a", { Punkte: 100, [K]: "schwer" })), cfg, "ffa"), { a: 100 });
  });
  test("Tabellenpunkte der Reihe rechnen ohne Faktor", () => {
    const ev = { registrations: [{ userId: "a" }], matches: round(entry("a", { Punkte: 100, [K]: "schwer" })) };
    assert.equal(computeLiveLigaPunkte(ev, cfg, {}).pointsByUser.a, 100);
  });
});

describe("Zahl und Ja/Nein", () => {
  test("Stufen: unter der ersten ×1, sonst die höchste erreichte", () => {
    const f = (n: number) => numberFactor(DEFAULT_NUMBER_RULE, n);
    assert.deepEqual([0, 9, 10, 19, 20, 99].map(f), [1, 1, 1.2, 1.2, 1.5, 1.5]);
  });
  test("gleichmäßig: ab Startwert, mit Obergrenze, Abzug nie unter 0", () => {
    const r = { ...DEFAULT_NUMBER_RULE, mode: "linear" as const, per: 0.02, above: 5, max: 1.5 };
    assert.deepEqual([3, 5, 15, 100].map(n => numberFactor(r, n)), [1, 1, 1.2, 1.5]);
    assert.deepEqual([2, 50].map(n => numberFactor({ ...r, per: -0.1, above: 0 }, n)), [0.8, 0]);
  });
  test("eigens angegebene Zahl", () => {
    assert.equal(points([waves], { Punkte: 100, _f_waves: "n20" }), 150);
    assert.equal(missingFactors([waves], { Punkte: 100 }).length, 1);
    assert.equal(resolveFactor(waves, { _f_waves: "20" }), null);
  });
  test("Zahl aus einer Statistik braucht keine Angabe", () => {
    assert.equal(points([wavesStat], { Punkte: 100, Welle: 12 }), 120);
    assert.equal(missingFactors([wavesStat], {}).length, 0);
    assert.deepEqual(pickFactorChoices([wavesStat], { _f_waves: "n99" }), {});
  });
  test("Ja/Nein", () => {
    assert.equal(points([deathless], { Punkte: 100, _f_life: "yes" }), 200);
    assert.equal(points([deathless], { Punkte: 100, _f_life: "no" }), 100);
    assert.equal(missingFactors([deathless], {}).length, 1);
  });
});

describe("Mehrere Regeln", () => {
  const all = { Punkte: 1000, [K]: "schwer", _f_waves: "n10", _f_life: "yes" };
  test("werden miteinander multipliziert", () => {
    assert.equal(points([diff, waves], all), 1800);
    assert.equal(points([diff, waves, deathless], all), 3600);
  });
  test("Obergrenze gilt für das Produkt", () => {
    assert.equal(points(withTotalCap([diff, waves, deathless], 2.5), all), 2500);
    assert.equal(points(withTotalCap([diff, waves], 2.5), all), 1800);
  });
  test("Obergrenze steht nach dem Prüfen an der ersten Regel, auch wenn die bisherige wegfällt", () => {
    const [first, ...rest] = withTotalCap([diff, waves], 3);
    assert.equal(totalCap(sanitizeScoreFactors([{ ...first, name: "" }, ...rest])), 3);
    assert.equal(totalCap(withTotalCap([first, ...rest], null)), null);
  });
});

describe("Reihe und Event", () => {
  test("Event erbt, ersetzt oder schaltet ab", () => {
    assert.equal(applyEventStatOverride(cfg, null).scoreFactors?.[0].name, "Schwierigkeitsgrad");
    assert.equal(applyEventStatOverride(cfg, JSON.stringify({ scoreFactors: [role] })).scoreFactors?.[0].name, "Rolle");
    assert.deepEqual(applyEventStatOverride(cfg, JSON.stringify({ scoreFactors: [] })).scoreFactors, []);
  });
  test("aktiv nur im Skill-Index und nur, wenn Eventpunkte entscheiden", () => {
    const ev = { format: "coop_stats", statFields: '["Punkte"]', statConfigJson: null, seriesEventConfigJson: null, completionData: null, seriesStatConfig: JSON.stringify(cfg) };
    assert.equal(activeScoreFactors(ev).length, 1);
    assert.equal(activeScoreFactors({ ...ev, format: "avg_stats" }).length, 0);
    assert.equal(activeScoreFactors({ ...ev, seriesStatConfig: JSON.stringify({ ...cfg, winnerStatField: "Punkte" }) }).length, 0);
  });
  test("Abschluss hält die Regeln der Reihe fest, Zurücknehmen löst sie", () => {
    const before = JSON.stringify({ stats: [{ field: "Bonus", pointsPer: 1 }] });
    const rules = withTotalCap([diff, role, waves, deathless], 4);
    const series = JSON.stringify({ ...cfg, scoreFactors: rules });
    const pinned = pinScoreFactors(before, series);
    assert.deepEqual(ownScoreFactors(pinned), rules);
    assert.equal(unpinScoreFactors(pinned), before);
    assert.equal(unpinScoreFactors(pinScoreFactors(null, series)), null);
    const own = JSON.stringify({ scoreFactors: [] });
    assert.equal(pinScoreFactors(own, series), own);
    assert.equal(unpinScoreFactors(own), own);
    assert.equal(pinScoreFactors(null, null), null);
  });
});

describe("Eingaben prüfen", () => {
  test("unvollständige Regeln fallen weg, Werte werden begrenzt", () => {
    assert.deepEqual(sanitizeScoreFactors("x"), []);
    assert.deepEqual(sanitizeScoreFactors([{ ...diff, name: " " }, { ...diff, options: [] }, { ...waves, number: { mode: "tiers", tiers: [] } }, { ...deathless, yesNo: null }, null]), []);
    const [f] = sanitizeScoreFactors([{ ...diff, options: [{ id: "a", label: "A", factor: "1.004" }, { id: "b", label: "", factor: 2 }, { id: "c", label: "C", factor: -1 }, { id: "d", label: "D", factor: 9999 }] }]);
    assert.deepEqual(f.options.map(o => [o.id, o.factor]), [["a", 1], ["d", 100]]);
  });
  test("Stufen werden sortiert, doppelte zusammengelegt", () => {
    const [f] = sanitizeScoreFactors([{ ...waves, number: { mode: "tiers", tiers: [{ from: 20, factor: 2 }, { from: 5, factor: 1 }, { from: 5, factor: 1.1 }] } }]);
    assert.deepEqual(f.number?.tiers, [{ from: 5, factor: 1.1 }, { from: 20, factor: 2 }]);
  });
  test("nur gültige Angaben werden übernommen", () => {
    assert.deepEqual(pickFactorChoices([diff, waves, deathless], { [K]: "schwer", _f_waves: "n12", _f_life: "no", _f_fremd: "x" }), { [K]: "schwer", _f_waves: "n12", _f_life: "no" });
    assert.deepEqual(pickFactorChoices([diff, waves, deathless], { [K]: "weg", _f_waves: "n-3", _f_life: true }), {});
  });
  test("Angaben zählen nirgends als Zahl", () => {
    for (const v of ["n20", "yes", "no", newFactorId()]) assert.ok(Number.isNaN(Number(v)));
  });
  test("neue IDs sind gültig", () => assert.equal(sanitizeScoreFactors([{ ...diff, id: newFactorId() }]).length, 1));
});

describe("Beschreibung", () => {
  test("je Art", () => {
    assert.equal(ruleSummary(role), "Rolle: Tank ×1 · Supporter Kills ×2, sonst ×1");
    assert.equal(ruleSummary(waves), "Wellen: ab 10 ×1,2 · ab 20 ×1,5");
    assert.equal(ruleSummary({ ...waves, fields: ["Punkte"], number: { ...DEFAULT_NUMBER_RULE, mode: "linear" } }), "Wellen: je 1 +0,02, höchstens ×2 (nur Punkte)");
    assert.equal(describeRule(deathless)[0].value, "×2");
  });
});
