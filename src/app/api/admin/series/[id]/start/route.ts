import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { requireRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { SEASON_PLANNED, activatePlannedSeason } from "@/lib/series-planned-season";

/**
 * POST /api/admin/series/[id]/start — vorbereitete Saison von Hand starten (Mods). Normalerweise startet
 * sie automatisch mit dem Abschluss der laufenden Saison; das hier ist der Weg, wenn keine Saison mehr
 * läuft (z.B. wenn der automatische Start fehlgeschlagen ist).
 */
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await requireRole("moderator");
  const { id } = await params;
  const series = await prisma.eventSeries.findUnique({ where: { id }, select: { status: true, groupId: true } });
  if (!series) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });
  if (series.status !== SEASON_PLANNED || !series.groupId) {
    return NextResponse.json({ error: "Diese Saison ist nicht vorbereitet" }, { status: 400 });
  }
  const running = await prisma.eventSeries.findFirst({ where: { groupId: series.groupId, status: "active" }, select: { name: true } });
  if (running) {
    return NextResponse.json({ error: `„${running.name}“ läuft noch — die vorbereitete Saison startet mit deren Abschluss.` }, { status: 409 });
  }
  const started = await activatePlannedSeason(series.groupId);
  if (!started) return NextResponse.json({ error: "Die Saison konnte nicht gestartet werden" }, { status: 500 });
  revalidateTag("dashboard-global", { expire: 0 });
  return NextResponse.json({ ok: true, ...started });
}
