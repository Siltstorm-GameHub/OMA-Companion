import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/roles";
import { MAX_DEVICES_PER_USER, normalizeCode } from "@/lib/studio/auth";

export const dynamic = "force-dynamic";

/**
 * POST /api/studio/pair/confirm — eingeloggtes Mitglied bestätigt (oder lehnt ab) den Code aus seiner App.
 * Body: { code, approve: boolean, preview?: true }. Mit preview nur prüfen und den Gerätenamen zurückgeben.
 */
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Bitte zuerst einloggen" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { code?: unknown; approve?: unknown; preview?: unknown } | null;
  const code = normalizeCode(body?.code);
  if (!code) return NextResponse.json({ error: "Der Code hat 8 Zeichen, z. B. ABCD-EFGH" }, { status: 400 });

  const p = await prisma.studioPairing.findUnique({ where: { code } });
  if (!p || p.status !== "pending" || p.expiresAt < new Date()) {
    return NextResponse.json({ error: "Code ungültig oder abgelaufen — in der App einen neuen Code anfordern" }, { status: 404 });
  }
  if (body?.preview === true) return NextResponse.json({ deviceName: p.deviceName, expiresAt: p.expiresAt });

  if (body?.approve !== true) {
    await prisma.studioPairing.updateMany({ where: { id: p.id, status: "pending" }, data: { status: "denied" } });
    return NextResponse.json({ ok: true, denied: true });
  }
  const count = await prisma.studioDevice.count({ where: { userId: user.id } });
  if (count >= MAX_DEVICES_PER_USER) {
    return NextResponse.json({ error: `Höchstens ${MAX_DEVICES_PER_USER} verbundene Geräte — trenne zuerst ein altes` }, { status: 409 });
  }
  const done = await prisma.studioPairing.updateMany({
    where: { id: p.id, status: "pending" },
    data: { status: "approved", userId: user.id },
  });
  if (done.count !== 1) return NextResponse.json({ error: "Code wurde gerade schon verwendet" }, { status: 409 });
  return NextResponse.json({ ok: true, deviceName: p.deviceName });
}
