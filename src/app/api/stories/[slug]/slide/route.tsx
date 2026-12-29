import { getSessionUser, hasMinRole } from "@/lib/roles";
import { pickSlide, renderSlideImage, slideFormat } from "@/lib/news/slide-image";
import { getStory } from "@/lib/stories/service";

export const runtime = "nodejs";

/**
 * Eine Folie der OMA Stories als PNG: /api/stories/<slug>/slide?i=<nr>|k=<schlüssel>&format=portrait|landscape|post
 * Öffentlich nur für veröffentlichte Stories; mit preview=1 sehen Admins den aktuellen Entwurf (ungecacht).
 * Kurzer Cache, damit eine zurückgezogene Zustimmung schnell ankommt.
 */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const url = new URL(req.url);
  const preview = url.searchParams.get("preview") === "1";
  if (preview) {
    const me = await getSessionUser();
    if (!me || !hasMinRole(me.role, "admin")) return new Response("Keine Berechtigung", { status: 403 });
  }
  const story = await getStory((await params).slug, { preview });
  if (!story) return new Response("Story nicht gefunden", { status: 404 });
  const picked = pickSlide(story.slides, url);
  if (!picked) return new Response("Folie nicht gefunden", { status: 404 });
  return renderSlideImage(picked, slideFormat(url), preview ? "private, no-store" : "public, max-age=60, s-maxage=300");
}
