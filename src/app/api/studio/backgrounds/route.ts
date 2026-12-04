import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStudioUser } from "@/lib/studio/auth";
import { studioBackgrounds } from "@/lib/studio/backgrounds";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/studio/backgrounds — Hintergrundbilder und Event-Cover als Kamera-Hintergrund in der App (nur verbundene Mitglieder). */
export async function GET(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  const since = new Date(Date.now() - 180 * 24 * 3600 * 1000);
  const [wallpapers, series, events] = await Promise.all([
    prisma.hubDownload.findMany({
      where: { published: true, category: "wallpaper", mimeType: { startsWith: "image/" } },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      select: { id: true, title: true, fileUrl: true, imageWidth: true, imageHeight: true, variantOfId: true },
    }),
    prisma.eventSeries.findMany({ where: { coverImageUrl: { startsWith: "https://" } }, select: { id: true, name: true, coverImageUrl: true }, take: 40 }),
    prisma.event.findMany({
      where: { coverImageUrl: { startsWith: "https://" }, startAt: { gte: since }, OR: [{ publishAt: null }, { publishAt: { lte: new Date() } }] },
      orderBy: { startAt: "desc" },
      select: { id: true, title: true, coverImageUrl: true },
      take: 40,
    }),
  ]);
  const body = studioBackgrounds({
    origin: req.nextUrl.origin,
    wallpapers,
    series: series.map((s) => ({ id: s.id, title: s.name, coverImageUrl: s.coverImageUrl })),
    events,
  });
  return NextResponse.json(body, { headers: NO_STORE });
}
