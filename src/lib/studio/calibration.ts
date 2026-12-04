import { prisma } from "@/lib/prisma";
import { hasMinRole } from "@/lib/roles";

/**
 * Ergebniserkennung in der Desktop-App "OMA Hub Studio": Je Spiel wird einmal festgelegt, wo auf dem
 * Ergebnis-Bildschirm Spielstand, Platzierung oder Punkte stehen. Die App liest dann nur diese Stellen
 * (Windows-Texterkennung, lokal auf dem PC) und schlägt das Ergebnis im Melde-Dialog vor.
 *
 * Bereiche sind relativ zum Bild (0..1) angegeben, damit sie für jede Auflösung desselben Seitenverhältnisses passen.
 */

export type Region = { x: number; y: number; w: number; h: number };
export type CalibrationData = {
  v: 1;
  kind: "duel" | "ffa";
  aspect: number; // Breite / Höhe des Bildschirms, auf dem kalibriert wurde
  regions: Partial<Record<"scoreLeft" | "scoreRight" | "outcome" | "placement" | "score", Region>>;
  mineSide?: "left" | "right" | "outcome"; // Duell: Wo steht der eigene Stand? "outcome" = über Sieg/Niederlage bestimmen
};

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
  const kind = o.kind === "duel" || o.kind === "ffa" ? o.kind : null;
  if (!kind) throw new Error("Art fehlt (Duell oder Jeder gegen jeden).");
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
