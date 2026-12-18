import { getSessionUser } from "@/lib/roles";
import { buildIssue, getIssue } from "@/lib/news/service";
import { pickSlide, renderSlideImage, slideFormat } from "@/lib/news/slide-image";
import { parseNewsSlug } from "@/lib/news/types";

export const runtime = "nodejs";

/**
 * Eine Folie von OMA Rewind als PNG: /api/news/<slug>/slide?i=<nr>|k=<schlüssel>&format=portrait|landscape
 * Öffentliche Fassung (wie Stream-Overlay, Gäste und Link-Vorschau). Einzige Ausnahme: k=personal
 * („Dein Monat“) zeigt die eigenen Zahlen der eingeloggten Person — nur für sie, nicht zwischengespeichert.
 * Grundlage von Video-Export (Admin) und „Als Video teilen“ (Mitglieder).
 */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const url = new URL(req.url);
  const parsed = parseNewsSlug((await params).slug);
  const issue = parsed ? await getIssue(parsed.year, parsed.month) : null;
  if (!issue) return new Response("Ausgabe nicht gefunden", { status: 404 });

  const personal = url.searchParams.get("k") === "personal";
  const me = personal ? await getSessionUser() : null;
  if (personal && !me) return new Response("Nur für Mitglieder", { status: 401 });

  const data = await buildIssue(issue, me?.id ?? null, { audience: personal ? "member" : "public" });
  const picked = pickSlide(data.slides, url);
  if (!picked) return new Response("Folie nicht gefunden", { status: 404 });
  return renderSlideImage(picked, slideFormat(url), personal ? "private, no-store" : "public, s-maxage=3600, stale-while-revalidate=86400");
}
