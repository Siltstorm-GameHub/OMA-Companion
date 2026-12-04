import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStudioUser } from "@/lib/studio/auth";
import { canCalibrate, parseCalibration } from "@/lib/studio/calibration";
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

/** GET /api/studio/calibrations — alle Kalibrierungen (für die Erkennung) und ob man selbst kalibrieren darf. */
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
  const calibrations = rows.flatMap((r) => {
    try {
      const editor = editors.find((e) => e.id === r.updatedById);
      return [{
        game: r.gameName,
        keys: index.get(r.gameKey)?.keys ?? [r.gameKey],
        data: parseCalibration(JSON.parse(r.data)),
        updatedAt: r.updatedAt.toISOString(),
        updatedBy: editor?.name || editor?.username || null,
      }];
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
  await prisma.studioResultCalibration.upsert({
    where: { gameKey },
    create: { gameKey, gameName, data: JSON.stringify(data), updatedById: user.id },
    update: { gameName, data: JSON.stringify(data), updatedById: user.id },
  });
  return NextResponse.json({ ok: true, game: gameName }, { headers: NO_STORE });
}

/** DELETE /api/studio/calibrations?game=… — Kalibrierung eines Spiels entfernen (gleiche Berechtigung). */
export async function DELETE(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  if (!(await canCalibrate(user))) return NextResponse.json({ error: "Keine Berechtigung." }, { status: 403, headers: NO_STORE });
  const name = req.nextUrl.searchParams.get("game") || "";
  const key = gameNameKey(name);
  if (!key) return NextResponse.json({ error: "Spiel fehlt." }, { status: 400, headers: NO_STORE });
  const known = (await gameIndex()).get(key);
  await prisma.studioResultCalibration.deleteMany({ where: { gameKey: { in: [...new Set([key, known?.key].filter((k): k is string => !!k))] } } });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
