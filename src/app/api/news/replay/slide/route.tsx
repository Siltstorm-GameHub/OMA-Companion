import { getSessionUser } from "@/lib/roles";
import { loadReplaySlides } from "@/lib/news/replay-slides";
import { pickSlide, renderSlideImage, slideFormat } from "@/lib/news/slide-image";

export const runtime = "nodejs";

/**
 * Eine Folie von „Dein Replay“ als PNG: /api/news/replay/slide?k=<schlüssel>&format=portrait|landscape
 * Nur für die eingeloggte Person selbst (eigene Woche), nie zwischengespeichert. Fassung zum Teilen:
 * andere Mitglieder, die Bildkarten abgeschaltet haben, erscheinen als „Mitglied“.
 */
export async function GET(req: Request) {
  const me = await getSessionUser();
  if (!me) return new Response("Nur für Mitglieder", { status: 401 });
  const url = new URL(req.url);
  const slides = await loadReplaySlides(me.id, new Date(), { forSharing: true });
  const picked = slides ? pickSlide(slides, url) : null;
  if (!picked) return new Response("Folie nicht gefunden", { status: 404 });
  return renderSlideImage(picked, slideFormat(url), "private, no-store");
}
