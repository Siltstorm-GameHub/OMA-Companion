import { ImageResponse } from "next/og";
import { prisma } from "@/lib/prisma";
import { BRAND, OG_SIZE } from "@/lib/brand";
import { OgFrame, OgBrandRow, OgPill, loadLogoDataUri, loadRemoteImageDataUri } from "@/lib/og";
import { ideaCategoryLabel, ideaLifecycleMeta, summarizeStars } from "@/lib/idea-lifecycle";

/**
 * Share-Karte für eine Idee (Community-Board): erstes Bild/Mockup links, rechts Kategorie, Titel, Autor
 * und Bewertung. Ausgeblendete Ideen geben nichts preis.
 *
 * Route Handler statt opengraph-image.tsx: siehe app/api/og/event/[id]/route.tsx.
 * Satori-Regeln beim Erweitern beachten — siehe Kopfkommentar in lib/og.tsx.
 */

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const logo = await loadLogoDataUri();

  const idea = await prisma.communityIdea
    .findUnique({
      where: { id },
      select: {
        title: true, category: true, lifecycle: true, hiddenByAdminAt: true, imageUrls: true,
        author: { select: { username: true, name: true } },
        votes: { select: { stars: true } },
      },
    })
    .catch(() => null);

  if (!idea || idea.hiddenByAdminAt) {
    return new ImageResponse(
      (
        <OgFrame footer="COMMUNITY-BOARD">
          <OgBrandRow logo={logo} subtitle="Community-Board" />
          <div style={{ display: "flex", fontSize: 58, fontWeight: 800, color: BRAND.text }}>Idee</div>
          <div style={{ display: "flex", fontSize: 27, color: BRAND.textDim, marginTop: 14 }}>
            Ideen der Community in der Companion App.
          </div>
        </OgFrame>
      ),
      { ...OG_SIZE },
    );
  }

  const image = await loadRemoteImageDataUri(idea.imageUrls[0] ?? null, 350_000);
  const author = idea.author.username ?? idea.author.name ?? "Mitglied";
  const stars = summarizeStars(idea.votes.map(v => v.stars));
  const category = ideaCategoryLabel(idea.category) ?? "Idee";
  const status = idea.lifecycle !== "OPEN" ? ideaLifecycleMeta(idea.lifecycle).label : null;

  return new ImageResponse(
    (
      <OgFrame footer="COMMUNITY-BOARD">
        <div style={{ display: "flex", alignItems: "center", gap: 44 }}>
          {image && (
            // eslint-disable-next-line @next/next/no-img-element -- Satori rendert kein next/image
            <img src={image} width={420} height={420} alt=""
              style={{ objectFit: "cover", borderRadius: 24, border: `3px solid ${BRAND.teal}` }} />
          )}
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <OgBrandRow logo={logo} subtitle={`💡 ${category}`} />
            <div style={{ display: "flex", fontSize: image ? 46 : 58, fontWeight: 800, color: BRAND.text, lineHeight: 1.15 }}>
              {clip(idea.title, 90)}
            </div>
            <div style={{ display: "flex", fontSize: 26, color: BRAND.tealLight, marginTop: 16 }}>
              von {clip(author, 30)}
            </div>
            <div style={{ display: "flex", gap: 12, marginTop: 26 }}>
              {stars.count > 0
                ? <OgPill text={`⭐ ${stars.average.toFixed(1).replace(".", ",")} · ${stars.count} ${stars.count === 1 ? "Bewertung" : "Bewertungen"}`} tone="teal" />
                : <OgPill text="Jetzt bewerten" tone="teal" />}
              {status && <OgPill text={status} tone="neutral" />}
            </div>
          </div>
        </div>
      </OgFrame>
    ),
    { ...OG_SIZE },
  );
}
