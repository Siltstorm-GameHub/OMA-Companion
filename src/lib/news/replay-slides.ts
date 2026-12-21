import { withLooks } from "./looks";
import { publicPerson } from "./monthly-slides";
import { loadWeekData } from "./weekly-data";
import { buildWeeklySlides } from "./weekly-slides";
import type { NewsPerson, NewsSlide } from "./types";

/**
 * Folien von „Dein Replay“ mit Profildesign — für Story, Folienbilder, Teilen-Karten und Video.
 * forSharing: Bilder verlassen die App. Andere Mitglieder, die Bildkarten abgeschaltet haben,
 * erscheinen dann als „Mitglied“ (wie in der öffentlichen Fassung von OMA Rewind); man selbst nie.
 */
export async function loadReplaySlides(userId: string, now: Date, opts: { forSharing?: boolean } = {}): Promise<NewsSlide[] | null> {
  const data = await loadWeekData(userId, now, { full: true });
  const built = data ? buildWeeklySlides(data) : null;
  if (!built) return null;
  const slides = opts.forSharing ? built.map(s => shareSafe(s, userId)) : built;
  return withLooks(slides);
}

function shareSafe(slide: NewsSlide, selfId: string): NewsSlide {
  const safe = (ps?: NewsPerson[]) => ps?.map(p => (p.id === selfId ? p : publicPerson(p, "public")));
  return {
    ...slide,
    ...(slide.people ? { people: safe(slide.people) } : {}),
    ...(slide.faces ? { faces: safe(slide.faces) } : {}),
    ...(slide.items ? { items: slide.items.map(i => (i.people ? { ...i, people: safe(i.people) } : i)) } : {}),
  };
}
