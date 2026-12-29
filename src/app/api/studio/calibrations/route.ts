import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStudioUser } from "@/lib/studio/auth";
import {
  CALIBRATION_KINDS, cachedGameNames, canCalibrate, parseCalibration, putKind, readRow, removeKind, writeRow, type CalibrationKind, type StoredRow,
} from "@/lib/studio/calibration";
import { gameKeysMatch, gameNameKey } from "@/lib/games/slug";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/** Spieleliste: Name + alle Schreibweisen als Schlüssel ("RL" = "Rocket League"), um Kalibrierungen zuzuordnen. */
async function gameIndex() {
  const games = await cachedGameNames(); // 10 Min. zwischengespeichert, nicht bei jedem Abruf der App
  const byKey = new Map<string, { name: string; key: string; keys: string[] }>();
  for (const g of games) {
    const entry = { name: g.name, key: g.nameKey, keys: [...new Set([g.nameKey, ...g.aliases.map(gameNameKey)].filter(Boolean))] };
    for (const k of entry.keys) if (!byKey.has(k)) byKey.set(k, entry);
  }
  return byKey;
}

/** Alle Schreibweisen zu einem gespeicherten Schlüssel – auch wenn unter einem anderen gängigen Namen kalibriert wurde. */
function keysFor(index: Awaited<ReturnType<typeof gameIndex>>, key: string): string[] {
  const exact = index.get(key);
  if (exact) return exact.keys;
  const near = [...new Set([...index.values()].filter((g) => g.keys.some((k) => gameKeysMatch(k, key))))];
  return near.length === 1 ? [...new Set([key, ...near[0].keys])] : [key];
}

/**
 * GET /api/studio/calibrations — alle Kalibrierungen (für die Erkennung) und ob man selbst kalibrieren darf.
 * Ein Eintrag je Spiel und Art. Ältere Apps (ohne ?v=2) kennen nur "duel"/"ffa" und bekommen nur diese.
 * Wer kalibrieren darf, bekommt zusätzlich den Verlauf (letzte Fassungen) zum Wiederherstellen.
 */
export async function GET(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  const [rows, index, allowed] = await Promise.all([
    prisma.studioResultCalibration.findMany({ orderBy: { gameName: "asc" }, take: 500 }),
    gameIndex(),
    canCalibrate(user),
  ]);
  const modern = req.nextUrl.searchParams.get("v") === "2";
  const parsed = rows.flatMap((r) => {
    try { return [{ r, row: readRow(r.data, { at: r.updatedAt.toISOString(), by: r.updatedById }) }]; } catch { return []; }
  });
  const editorIds = new Set<string>();
  for (const { row } of parsed) {
    for (const m of Object.values(row.meta)) if (m) editorIds.add(m.by);
    if (allowed) for (const list of Object.values(row.history)) for (const h of list ?? []) editorIds.add(h.by);
  }
  const editors = await prisma.user.findMany({ where: { id: { in: [...editorIds] } }, select: { id: true, name: true, username: true } });
  const nameOf = (id: string | undefined) => {
    const e = editors.find((x) => x.id === id);
    return e?.name || e?.username || null;
  };
  const calibrations = parsed.flatMap(({ r, row }) =>
    CALIBRATION_KINDS.filter((k) => row.byKind[k] && (modern || k !== "stats")).map((k) => ({
      game: r.gameName,
      keys: keysFor(index, r.gameKey),
      kind: k,
      data: row.byKind[k]!,
      updatedAt: row.meta[k]?.at ?? r.updatedAt.toISOString(),
      updatedBy: nameOf(row.meta[k]?.by),
      hits: row.hits[k] ?? { used: 0, edited: 0 },
      ...(allowed && modern
        ? { history: (row.history[k] ?? []).map((h) => ({ data: h.data, at: h.at, by: nameOf(h.by) })) }
        : {}),
    })),
  );
  // Spalten für das KI-Modell der App (siehe ./columns)
  const columns = modern
    ? parsed.filter(({ row }) => row.columns?.length).map(({ r, row }) => ({
        game: r.gameName,
        keys: keysFor(index, r.gameKey),
        layouts: row.columns!.map((l) => ({ headers: l.headers, fields: l.fields })),
      }))
    : [];
  return NextResponse.json({ canCalibrate: allowed, calibrations, columns }, { headers: NO_STORE });
}

/** PUT /api/studio/calibrations — { game, data } speichern (nur mit Berechtigung, siehe canCalibrate).
 *  Die bisherige Fassung derselben Art kommt in den Verlauf. Wiederherstellen = alte Fassung erneut speichern. */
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
  const existing = await prisma.studioResultCalibration.findUnique({ where: { gameKey }, select: { data: true, updatedAt: true, updatedById: true } });
  let row: StoredRow = { byKind: {}, meta: {}, history: {}, hits: {} };
  try { if (existing) row = readRow(existing.data, { at: existing.updatedAt.toISOString(), by: existing.updatedById }); } catch { /* unlesbar -> neu anlegen */ }
  const json = writeRow(putKind(row, data, user.id));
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
  // Die Spalten für das KI-Modell bleiben erhalten – sie gehören nicht zur Kalibrierung
  const kindParam = req.nextUrl.searchParams.get("kind");
  const kind = CALIBRATION_KINDS.includes(kindParam as CalibrationKind) ? kindParam as CalibrationKind : null;
  const rows = await prisma.studioResultCalibration.findMany({ where: { gameKey: { in: keys } }, select: { id: true, data: true, updatedAt: true, updatedById: true } });
  for (const r of rows) {
    let row: StoredRow | null;
    try {
      const stored = readRow(r.data, { at: r.updatedAt.toISOString(), by: r.updatedById });
      row = kind ? removeKind(stored, kind) : { byKind: {}, meta: {}, history: {}, hits: {}, columns: stored.columns };
    } catch { row = null; }
    if (row && (Object.keys(row.byKind).length || row.columns?.length)) {
      await prisma.studioResultCalibration.update({ where: { id: r.id }, data: { data: writeRow(row) } });
    } else {
      await prisma.studioResultCalibration.delete({ where: { id: r.id } });
    }
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
