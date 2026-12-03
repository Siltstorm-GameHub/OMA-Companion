import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStudioUser } from "@/lib/studio/auth";
import { STUDIO_CLIP_MAX_PENDING, parseStudioClipInput } from "@/lib/studio/clips";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

const SELECT = {
  id: true, title: true, game: true, videoUrl: true, thumbnailUrl: true, durationSec: true,
  status: true, rejectReason: true, forContest: true, createdAt: true, reviewedAt: true,
} as const;

/** GET /api/studio/clips — meine eingereichten Clips mit Prüfstatus (für die App). */
export async function GET(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  const clips = await prisma.studioClip.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 50, select: SELECT });
  return NextResponse.json({ clips }, { headers: NO_STORE });
}

/** POST /api/studio/clips — Clip einreichen, nachdem Video (und Vorschaubild) hochgeladen sind. Wartet auf Freigabe. */
export async function POST(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  const parsed = parseStudioClipInput(await req.json().catch(() => null), user.id);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400, headers: NO_STORE });

  const pending = await prisma.studioClip.count({ where: { userId: user.id, status: "pending" } });
  if (pending >= STUDIO_CLIP_MAX_PENDING) {
    return NextResponse.json({ error: "Zu viele Clips warten noch auf die Freigabe." }, { status: 429, headers: NO_STORE });
  }
  const exists = await prisma.studioClip.findFirst({ where: { videoUrl: parsed.value.videoUrl }, select: { id: true } });
  if (exists) return NextResponse.json({ error: "Dieser Clip wurde schon eingereicht." }, { status: 409, headers: NO_STORE });

  const clip = await prisma.studioClip.create({ data: { userId: user.id, ...parsed.value }, select: SELECT });
  return NextResponse.json({ clip }, { status: 201, headers: NO_STORE });
}
