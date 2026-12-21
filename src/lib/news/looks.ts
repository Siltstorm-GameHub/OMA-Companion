import { getUserLooks } from "@/lib/cosmetics/service";
import type { NewsLook, NewsPerson, NewsSlide } from "./types";

/**
 * Hängt jeder Person auf den Folien ihr Profildesign an (Rahmen, Aura, Namensfarbe, Titel).
 * Anonymisierte Personen (öffentliche Fassung, id "") bekommen keins. Ein Abruf für alle Folien.
 */
export async function withLooks(slides: NewsSlide[]): Promise<NewsSlide[]> {
  const ids = new Set<string>();
  const visit = (ps?: NewsPerson[]) => ps?.forEach(p => { if (p.id) ids.add(p.id); });
  for (const s of slides) {
    visit(s.people);
    visit(s.faces);
    s.items?.forEach(i => visit(i.people));
  }
  if (ids.size === 0) return slides;
  const looks = await getUserLooks([...ids]).catch(() => ({} as Awaited<ReturnType<typeof getUserLooks>>));
  const dress = (ps?: NewsPerson[]) => ps?.map(p => {
    const l = p.id ? looks[p.id] : undefined;
    if (!l) return p;
    const look: NewsLook = { frame: l.frame, aura: l.aura, nameColor: l.nameColor, title: l.title };
    return { ...p, look };
  });
  return slides.map(s => ({
    ...s,
    ...(s.people ? { people: dress(s.people) } : {}),
    ...(s.faces ? { faces: dress(s.faces) } : {}),
    ...(s.items ? { items: s.items.map(i => (i.people ? { ...i, people: dress(i.people) } : i)) } : {}),
  }));
}
