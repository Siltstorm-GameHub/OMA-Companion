import { prisma } from "@/lib/prisma";
import { contentAdmin, fail } from "@/lib/content/guard";
import { getContentSettings, postSlides } from "@/lib/content/service";
import { renderContentSlide } from "@/lib/content/slide-image";
import type { SeriesId } from "@/lib/content/series";

export const runtime = "nodejs";

/** Gespeicherte Folie als PNG. ?i=<Position>&format=post|portrait */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await contentAdmin())) return fail("Keine Berechtigung", 403);
  const post = await prisma.contentPost.findUnique({ where: { id: (await params).id }, select: { series: true, slidesJson: true, episode: true } });
  if (!post) return fail("Beitrag nicht gefunden", 404);
  const q = new URL(req.url).searchParams;
  const slides = postSlides(post), index = Number(q.get("i") ?? 0);
  if (!Number.isInteger(index) || !slides[index]) return fail("Folie nicht gefunden", 404);
  return renderContentSlide({ series: post.series as SeriesId, slides, index, format: q.get("format") === "portrait" ? "portrait" : "post", episode: post.episode, settings: await getContentSettings() });
}
