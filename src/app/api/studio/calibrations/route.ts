import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStudioUser } from "@/lib/studio/auth";
import { CALIBRATION_KINDS, canCalibrate, parseCalibration, readStored, storeKind, type CalibrationKind } from "@/lib/studio/calibration";
import { gameNameKey } from "@/lib/games/slug";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/** Spieleliste: Name + alle Schreibweisen als Schlüssel ("RL" = "Rocket League"), um Kalibrierungen zuzuordnen. */
async function gameIndex() {
  const games = await prisma.game.findMany({ select: { name: true, nameKey: true, aliases: true } });
  const byKey = new Map<string, { name: string; key: string; keys: string[] }>();
  for (const g of games) {
    const entry = { name: g.name, key: g.nameKey, keys: [...new Set([g.nameKey, ...g.aliases.map(gameNameKey)].filter(Boolean))] };
    for (const k of entry.keys) if (!byKey.has(k)) byKey.set(k, entry);
  }
  return byKey;
}

/** GET /api/studio/calibrations — alle Kalibrierungen (für die Erkennung) und ob man selbst kalibrieren darf.
 *  Ein Eintrag je Spiel und Art. Ältere Apps (ohne ?v=2) kennen nur "duel"/"ffa" und bekommen nur diese. */
export async function GET(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  const [rows, index, allowed] = await Promise.all([
    prisma.studioResultCalibration.findMany({ orderBy: { gameName: "asc" }, take: 500 }),
    gameIndex(),
    canCalibrate(user),
  ]);
  const editors = await prisma.user.findMany({
    where: { id: { in: [...new Set(rows.map((r) => r.updatedById))] } },
    select: { id: true, name: true, username: true },
  });
  const modern = req.nextUrl.searchParams.get("v") === "2";
  const calibrations = rows.flatMap((r) => {
    try {
      const editor = editors.find((e) => e.id === r.updatedById);
      const stored = readStored(r.data);
      return CALIBRATION_KINDS.filter((k) => stored[k] && (modern || k !== "stats")).map((k) => ({
        game: r.gameName,
        keys: index.get(r.gameKey)?.keys ?? [r.gameKey],
        kind: k,
        data: stored[k]!,
        updatedAt: r.updatedAt.toISOString(),
        updatedBy: editor?.name || editor?.username || null,
      }));
    } catch { return []; }
  });
  return NextResponse.json({ canCalibrate: allowed, calibrations }, { headers: NO_STORE });
}

/** PUT /api/studio/calibrations — { game, data } speichern (nur mit Berechtigung, siehe canCalibrate). */
export async function PUT(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  if (!(await canCalibrate(user))) {
    return NextResponse.json({ error: "Kalibrieren dürfen Moderatoren, Admins und alle, die Events oder Eventreihen verwalten." }, { status: 403, headers: NO_STORE });
  }
  const body = await req.json().catch(() => null);
  const rawName = typeof body?.game === "string" ? body.game.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 80) : "";
  if (!rawName || !gameNameKey(rawName)) return NextResponse.json({ error: "Spiel fehlt." }, { status: 400, headers: NO_STORE });
  let data;
  try { data = parseCalibration(body?.data); } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400, headers: NO_STORE });
  }
  // Bekanntes Spiel? Dann unter dessen Hauptnamen speichern, damit "RL" und "Rocket League" dasselbe treffen
  const known = (await gameIndex()).get(gameNameKey(rawName));
  const gameKey = known?.key ?? gameNameKey(rawName);
  const gameName = known?.name ?? rawName;
  // Andere Arten desselben Spiels bleiben erhalten (z. B. Duell + Stat-Werte)
  const row = await prisma.studioResultCalibration.findUnique({ where: { gameKey }, select: { data: true } });
  let stored = {};
  try { if (row) stored = readStored(row.data); } catch { /* unlesbar -> neu anlegen */ }
  const json = storeKind(stored, data);
  await prisma.studioResultCalibration.upsert({
    where: { gameKey },
    create: { gameKey, gameName, data: json, updatedById: user.id },
    update: { gameName, data: json, updatedById: user.id },
  });
  return NextResponse.json({ ok: true, game: gameName }, { headers: NO_STORE });
}

/** DELETE /api/studio/calibrations?game=…[&kind=…] — Kalibrierung eines Spiels entfernen (gleiche Berechtigung).
 *  Mit kind nur diese Art, ohne alle Arten des Spiels (ältere Apps). */
export async function DELETE(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  if (!(await canCalibrate(user))) return NextResponse.json({ error: "Keine Berechtigung." }, { status: 403, headers: NO_STORE });
  const name = req.nextUrl.searchParams.get("game") || "";
  const key = gameNameKey(name);
  if (!key) return NextResponse.json({ error: "Spiel fehlt." }, { status: 400, headers: NO_STORE });
  const known = (await gameIndex()).get(key);
  const keys = [...new Set([key, known?.key].filter((k): k is string => !!k))];
  const kindParam = req.nextUrl.searchParams.get("kind");
  const kind = CALIBRATION_KINDS.includes(kindParam as CalibrationKind) ? kindParam as CalibrationKind : null;
  if (!kind) {
    await prisma.studioResultCalibration.deleteMany({ where: { gameKey: { in: keys } } });
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  }
  const rows = await prisma.studioResultCalibration.findMany({ where: { gameKey: { in: keys } }, select: { id: true, data: true } });
  for (const r of rows) {
    let stored: ReturnType<typeof readStored> = {};
    try { stored = readStored(r.data); } catch { /* unlesbar -> löschen */ }
    delete stored[kind];
    if (Object.keys(stored).length) await prisma.studioResultCalibration.update({ where: { id: r.id }, data: { data: JSON.stringify({ v: 2, byKind: stored }) } });
    else await prisma.studioResultCalibration.delete({ where: { id: r.id } });
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
