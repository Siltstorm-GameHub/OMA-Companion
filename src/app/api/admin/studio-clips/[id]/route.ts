import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasMinRole } from "@/lib/roles";
import { cleanClipTitle } from "@/lib/studio/clips";
import { deleteStudioClipFiles } from "@/lib/studio/clip-files";

/**
 * PATCH /api/admin/studio-clips/:id — App-Clip prüfen (Moderator).
 *   { action: "approve", title? }      → in Galerie und (falls gewünscht) Clip des Monats
 *   { action: "reject", reason? }       → abgelehnt, Dateien werden gelöscht
 *   { action: "contest", forContest }   → Teilnahme am Clip des Monats umschalten
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const me = await getSessionUser();
  if (!me || !hasMinRole(me.role, "moderator")) return NextResponse.json({ error: "Keine Berechtigung" }, { status: 403 });
  const { id } = await params;
  const body = (await req.json().catch(() => null)) as { action?: string; reason?: unknown; title?: unknown; forContest?: unknown } | null;
  const clip = await prisma.studioClip.findUnique({ where: { id } });
  if (!clip) return NextResponse.json({ error: "Clip nicht gefunden" }, { status: 404 });

  if (body?.action === "approve") {
    const title = cleanClipTitle(body.title);
    await prisma.studioClip.update({
      where: { id },
      data: { status: "approved", rejectReason: null, reviewedById: me.id, reviewedAt: new Date(), ...(title.length >= 2 ? { title } : {}) },
    });
    return NextResponse.json({ ok: true });
  }
  if (body?.action === "reject") {
    const reason = typeof body.reason === "string" ? body.reason.replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, 200) : "";
    await prisma.studioClip.update({
      where: { id },
      data: { status: "rejected", rejectReason: reason || null, reviewedById: me.id, reviewedAt: new Date() },
    });
    const nominated = await prisma.clipNomination.findFirst({ where: { clipUrl: clip.videoUrl }, select: { id: true } });
    if (!nominated) await deleteStudioClipFiles(clip);
    return NextResponse.json({ ok: true });
  }
  if (body?.action === "contest" && typeof body.forContest === "boolean") {
    await prisma.studioClip.update({ where: { id }, data: { forContest: body.forContest } });
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Unbekannte Aktion" }, { status: 400 });
}
