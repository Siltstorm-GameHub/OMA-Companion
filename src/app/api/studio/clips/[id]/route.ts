import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStudioUser } from "@/lib/studio/auth";
import { deleteStudioClipFiles } from "@/lib/studio/clip-files";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * DELETE /api/studio/clips/:id — eigenen Clip zurückziehen (Eintrag und Dateien weg).
 * Ist er schon für einen Clip des Monats nominiert, bleibt die Nominierung bestehen — die Abstimmung läuft weiter.
 */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  const { id } = await params;
  const clip = await prisma.studioClip.findFirst({ where: { id, userId: user.id } });
  if (!clip) return NextResponse.json({ error: "Clip nicht gefunden" }, { status: 404, headers: NO_STORE });
  const nominated = await prisma.clipNomination.findFirst({ where: { clipUrl: clip.videoUrl }, select: { id: true } });
  await prisma.studioClip.delete({ where: { id: clip.id } });
  if (!nominated) await deleteStudioClipFiles(clip);
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
