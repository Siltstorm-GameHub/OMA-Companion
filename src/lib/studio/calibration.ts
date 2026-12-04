import { prisma } from "@/lib/prisma";
import { hasMinRole } from "@/lib/roles";

/**
 * Ergebniserkennung in der Desktop-App "OMA Hub Studio": Je Spiel wird einmal festgelegt, wo auf dem
 * Ergebnis-Bildschirm Spielstand, Platzierung oder Punkte stehen. Die App liest dann nur diese Stellen
 * (Windows-Texterkennung, lokal auf dem PC) und schlägt das Ergebnis im Melde-Dialog vor.
 *
 * Bereiche sind relativ zum Bild (0..1) angegeben, damit sie für jede Auflösung desselben Seitenverhältnisses passen.
 *
 * Arten:
 *  - duel:  Spielstand links/rechts (1 gegen 1)
 *  - ffa:   Platzierung/Punkte (ältere App-Versionen; neue Apps kalibrieren stattdessen "stats")
 *  - stats: Stat-Werte wie Kills, Schaden, Platzierung – für alle Formate außer 1 gegen 1 (FFA, Durchschnittswerte,
 *           Stat-Punkte). Entweder "fixed" (eigene Zusammenfassung, jeder Wert an fester Stelle) oder "board"
 *           (Scoreboard mit allen Spielern: Tabelle + Spalten; die App sucht die Zeile über den Namen im Spiel).
 *
 * Je Spiel kann es eine Kalibrierung pro Art geben. Gespeichert wird alles in einer Zeile je Spiel:
 * { v: 2, byKind: { duel?, ffa?, stats? } } (ältere Zeilen enthalten direkt eine einzelne Kalibrierung).
 */

export type Region = { x: number; y: number; w: number; h: number };
export type CalibrationKind = "duel" | "ffa" | "stats";
export const CALIBRATION_KINDS: CalibrationKind[] = ["duel", "ffa", "stats"];
export type StatField = { name: string; region: Region };
export type CalibrationData = {
  v: 1;
  kind: CalibrationKind;
  aspect: number; // Breite / Höhe des Bildschirms, auf dem kalibriert wurde
  regions: Partial<Record<"scoreLeft" | "scoreRight" | "outcome" | "placement" | "score", Region>>;
  mineSide?: "left" | "right" | "outcome"; // Duell: Wo steht der eigene Stand? "outcome" = über Sieg/Niederlage bestimmen
  // nur stats:
  layout?: "fixed" | "board";
  fields?: StatField[]; // fixed: Bereich des Werts · board: Spalte (über die ganze Tabellenhöhe)
  board?: Region; // board: die ganze Tabelle inkl. Spielernamen
};
export type StoredCalibrations = Partial<Record<CalibrationKind, CalibrationData>>;

const MAX_STAT_FIELDS = 12;
const statName = (v: unknown) => (typeof v === "string" ? v.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 40) : "");
const statKey = (v: string) => v.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");

const REGION_KEYS = ["scoreLeft", "scoreRight", "outcome", "placement", "score"] as const;

function parseRegion(r: unknown): Region | null {
  if (!r || typeof r !== "object") return null;
  const o = r as Record<string, unknown>;
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v * 10000) / 10000 : NaN);
  const x = n(o.x), y = n(o.y), w = n(o.w), h = n(o.h);
  if ([x, y, w, h].some(Number.isNaN)) return null;
  if (x < 0 || y < 0 || w < 0.004 || h < 0.004 || x + w > 1.0001 || y + h > 1.0001) return null;
  return { x, y, w, h };
}

/** Prüft und säubert die Daten aus der App (wirft mit verständlicher Meldung). */
export function parseCalibration(input: unknown): CalibrationData {
  if (!input || typeof input !== "object") throw new Error("Keine Kalibrierung übergeben.");
  const o = input as Record<string, unknown>;
  const kind = CALIBRATION_KINDS.includes(o.kind as CalibrationKind) ? o.kind as CalibrationKind : null;
  if (!kind) throw new Error("Art fehlt (Duell oder Stat-Werte).");
  const aspect = typeof o.aspect === "number" && o.aspect > 0.5 && o.aspect < 5 ? Math.round(o.aspect * 1000) / 1000 : null;
  if (!aspect) throw new Error("Seitenverhältnis fehlt.");
  const src = (o.regions && typeof o.regions === "object" ? o.regions : {}) as Record<string, unknown>;
  const regions: CalibrationData["regions"] = {};
  for (const k of REGION_KEYS) {
    if (src[k] == null) continue;
    const r = parseRegion(src[k]);
    if (!r) throw new Error(`Bereich „${k}“ ist ungültig.`);
    regions[k] = r;
  }
  if (kind === "stats") return parseStats(o, aspect);
  const data: CalibrationData = { v: 1, kind, aspect, regions };
  if (kind === "duel") {
    if (!regions.scoreLeft || !regions.scoreRight) throw new Error("Für ein Duell braucht es beide Zahlen (links und rechts).");
    const side = o.mineSide === "left" || o.mineSide === "right" || o.mineSide === "outcome" ? o.mineSide : "left";
    if (side === "outcome" && !regions.outcome) throw new Error("Für „über Sieg/Niederlage bestimmen“ fehlt der Bereich für Sieg/Niederlage.");
    data.mineSide = side;
    delete regions.placement;
    delete regions.score;
  } else {
    if (!regions.placement && !regions.score) throw new Error("Bitte mindestens Platzierung oder Punkte markieren.");
    delete regions.scoreLeft;
    delete regions.scoreRight;
  }
  return data;
}

function parseStats(o: Record<string, unknown>, aspect: number): CalibrationData {
  const layout = o.layout === "board" ? "board" : "fixed";
  const raw = Array.isArray(o.fields) ? o.fields : [];
  if (raw.length > MAX_STAT_FIELDS) throw new Error(`Höchstens ${MAX_STAT_FIELDS} Werte.`);
  const fields: StatField[] = [];
  const seen = new Set<string>();
  for (const f of raw) {
    const name = statName((f as Record<string, unknown>)?.name);
    if (!name || !statKey(name)) throw new Error("Jeder Wert braucht einen Namen (z. B. „Kills“).");
    if (seen.has(statKey(name))) throw new Error(`„${name}“ ist doppelt.`);
    seen.add(statKey(name));
    const region = parseRegion((f as Record<string, unknown>)?.region);
    if (!region) throw new Error(`Der Bereich für „${name}“ ist ungültig.`);
    fields.push({ name, region });
  }
  if (!fields.length) throw new Error("Bitte mindestens einen Wert markieren.");
  const data: CalibrationData = { v: 1, kind: "stats", aspect, regions: {}, layout, fields };
  if (layout === "board") {
    const board = parseRegion(o.board);
    if (!board) throw new Error("Für ein Scoreboard bitte die ganze Tabelle (mit den Spielernamen) markieren.");
    data.board = board;
  }
  return data;
}

/** Gespeicherte Zeile lesen: neues Format { v: 2, byKind } oder eine einzelne ältere Kalibrierung. */
export function readStored(json: string): StoredCalibrations {
  const raw = JSON.parse(json) as Record<string, unknown>;
  const out: StoredCalibrations = {};
  if (raw && raw.v === 2 && raw.byKind && typeof raw.byKind === "object") {
    for (const [k, d] of Object.entries(raw.byKind as Record<string, unknown>)) {
      try { const c = parseCalibration(d); if (c.kind === k) out[c.kind] = c; } catch { /* kaputte Art überspringen */ }
    }
    return out;
  }
  const c = parseCalibration(raw);
  out[c.kind] = c;
  return out;
}

/** Eine Art ersetzen. Stat-Werte lösen die alte Platzierung/Punkte-Kalibrierung ab (die App rechnet sie um). */
export function storeKind(stored: StoredCalibrations, data: CalibrationData): string {
  const next: StoredCalibrations = { ...stored, [data.kind]: data };
  if (data.kind === "stats") delete next.ffa;
  return JSON.stringify({ v: 2, byKind: next });
}

/**
 * Wer darf kalibrieren? Moderatoren/Admins sowie alle, die Events oder Eventreihen verwalten
 * (Ersteller eines Events/einer Reihe oder Captain eines Squads mit Events/Reihen — wie lib/roles.ts).
 */
export async function canCalibrate(user: { id: string; role: string } | null): Promise<boolean> {
  if (!user) return false;
  if (hasMinRole(user.role, "moderator")) return true;
  const [ownEvent, ownSeries] = await Promise.all([
    prisma.event.findFirst({ where: { createdById: user.id }, select: { id: true } }),
    prisma.eventSeries.findFirst({ where: { createdById: user.id }, select: { id: true } }),
  ]);
  if (ownEvent || ownSeries) return true;
  const captainOf = await prisma.squadMembership.findMany({ where: { userId: user.id, role: "captain" }, select: { squadId: true } });
  if (!captainOf.length) return false;
  const squadIds = captainOf.map((c) => c.squadId);
  const [squadEvent, squadSeries] = await Promise.all([
    prisma.event.findFirst({ where: { squadId: { in: squadIds } }, select: { id: true } }),
    prisma.eventSeries.findFirst({ where: { squadId: { in: squadIds } }, select: { id: true } }),
  ]);
  return Boolean(squadEvent || squadSeries);
}
