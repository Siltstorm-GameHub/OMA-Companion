import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { contentAdmin, fail } from "@/lib/content/guard";
import { normalizeHashtags } from "@/lib/content/plan";
import { getContentSettings, getSeriesLooks } from "@/lib/content/service";
import { withKeys } from "@/lib/content/series";
import { applyLooks } from "@/lib/content/styles";
import { fromDatetimeLocalBerlin } from "@/lib/time";
import { CAPTION_MAX, HASHTAGS_MAX, isSeriesId, sanitizeSlides, seriesById, TITLE_MAX } from "@/lib/content/types";

/** Neuer Beitrag, leer aus der Startfassung der Serie oder aus einem Vorschlag. Body: { series, title?, slides?, caption?, hashtags?, sourceKey?, day? } */
export async function POST(req: Request) {
  const user = await contentAdmin();
  if (!user) return fail("Keine Berechtigung", 403);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || !isSeriesId(body.series)) return fail("Serie nicht gefunden");
  const def = seriesById(body.series)!;
  const slides = Array.isArray(body.slides) ? sanitizeSlides(def.id, body.slides) : applyLooks(def.id, withKeys(def.start), await getSeriesLooks());
  if (slides.length === 0) return fail("Der Beitrag hat keine Folien");
  const sourceKey = typeof body.sourceKey === "string" && body.sourceKey.length <= 200 ? body.sourceKey : null;
  let scheduledAt: Date | null = null;
  if (typeof body.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.day)) {
    try { scheduledAt = fromDatetimeLocalBerlin(`${body.day}T18:00`); } catch { return fail("Ungültiges Datum"); }
    if (Number.isNaN(scheduledAt.getTime())) return fail("Ungültiges Datum");
  }
  const { channels } = await getContentSettings();
  try {
    const post = await prisma.contentPost.create({
      data: {
        series: def.id, title: (typeof body.title === "string" ? body.title.trim().slice(0, TITLE_MAX) : "") || def.name,
        slidesJson: JSON.stringify(slides), caption: typeof body.caption === "string" ? body.caption.slice(0, CAPTION_MAX) : def.caption,
        hashtags: typeof body.hashtags === "string" ? normalizeHashtags(body.hashtags.slice(0, HASHTAGS_MAX)) : def.hashtags, sourceKey, scheduledAt,
        channels, instagram: def.format === "post" && channels.includes("instagram"), createdById: user.id, assigneeId: user.id,
      },
      select: { id: true },
    });
    return NextResponse.json(post);
  } catch (err) {
    // Derselbe Vorschlag wurde schon angelegt: dorthin statt ein zweites Mal
    if (sourceKey && err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      const existing = await prisma.contentPost.findUnique({ where: { sourceKey }, select: { id: true } });
      if (existing) return NextResponse.json(existing);
    }
    throw err;
  }
}
