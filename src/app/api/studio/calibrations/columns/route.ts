import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStudioUser } from "@/lib/studio/auth";
import { canCalibrate, parseColumns, putColumns, readRow, resolveGameKey, writeRow, type StoredRow } from "@/lib/studio/calibration";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * PUT /api/studio/calibrations/columns — { game, headers, fields }: Spalten eines Scoreboards für alle festlegen.
 * Die App schickt das, wenn jemand mit Berechtigung (canCalibrate) eine Spalte des KI-Modells korrigiert.
 * Enthält nur Überschriften und Zuordnung – keine Spieler, Werte oder Bilder. Ausgeliefert über GET ../calibrations.
 */
export async function PUT(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  if (!(await canCalibrate(user))) {
    return NextResponse.json({ error: "Spalten für alle festlegen dürfen Moderatoren, Admins und alle, die Events oder Eventreihen verwalten." }, { status: 403, headers: NO_STORE });
  }
  const body = await req.json().catch(() => null);
  const rawName = typeof body?.game === "string" ? body.game.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 80) : "";
  const game = await resolveGameKey(rawName);
  if (!game) return NextResponse.json({ error: "Spiel fehlt." }, { status: 400, headers: NO_STORE });
  let input;
  try { input = parseColumns(body); } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400, headers: NO_STORE });
  }
  const existing = await prisma.studioResultCalibration.findUnique({ where: { gameKey: game.key }, select: { data: true, updatedAt: true, updatedById: true } });
  let row: StoredRow = { byKind: {}, meta: {}, history: {}, hits: {} };
  if (existing) {
    // Unlesbare Kalibrierung nicht überschreiben, nur weil jemand eine Spalte korrigiert
    try { row = readRow(existing.data, { at: existing.updatedAt.toISOString(), by: existing.updatedById }); } catch {
      return NextResponse.json({ error: "Die gespeicherte Kalibrierung ist nicht lesbar." }, { status: 409, headers: NO_STORE });
    }
  }
  const json = writeRow(putColumns(row, input, user.id));
  await prisma.studioResultCalibration.upsert({
    where: { gameKey: game.key },
    create: { gameKey: game.key, gameName: game.name, data: json, updatedById: user.id },
    update: { data: json },
  });
  return NextResponse.json({ ok: true, game: game.name }, { headers: NO_STORE });
}
