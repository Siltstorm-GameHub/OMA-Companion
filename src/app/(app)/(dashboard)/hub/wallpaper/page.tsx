import type { Metadata } from "next";
import { getSessionUser } from "@/lib/roles";
import WallpaperStudio, { type StudioScene } from "@/components/hub/WallpaperStudio";
import { prisma } from "@/lib/prisma";
import { groupWallpaperMotifs, imageFormatLabel, optimizedImageUrl, studioFormat } from "@/lib/hub-downloads";
import { Wand2 } from "@/components/icons";

export const metadata: Metadata = { title: "Wallpaper-Studio | OMA Hub" };

/**
 * Profilbild über den Next-Bildoptimierer (same-origin) laden: Ein direkt vom Discord-CDN geladenes
 * Bild würde das Canvas "verschmutzen" (tainted) und den PNG-Export blockieren. Discord liefert
 * mit ?size=1024 eine ausreichend große Vorlage.
 */
function avatarProxy(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.hostname === "cdn.discordapp.com") u.searchParams.set("size", "1024");
    return `/_next/image?url=${encodeURIComponent(u.toString())}&w=1080&q=75`;
  } catch {
    return null;
  }
}

export default async function HubWallpaperPage({ searchParams }: { searchParams: Promise<{ bg?: string }> }) {
  const [user, { bg }, wallpapers] = await Promise.all([
    getSessionUser(),
    searchParams,
    // Veröffentlichte Hintergrundbilder aus OMA Hub → Downloads als zusätzliche Hintergründe
    prisma.hubDownload.findMany({
      where: { published: true, category: "wallpaper", mimeType: { startsWith: "image/" } },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      select: { id: true, title: true, fileUrl: true, imageWidth: true, imageHeight: true, variantOfId: true },
    }),
  ]);

  // Je Motiv ein Hintergrund (am liebsten das Desktop-Format), nicht jedes Format einzeln.
  // Über den Bildoptimierer (same-origin), sonst blockiert das Canvas den PNG-Export.
  const motifs = groupWallpaperMotifs(wallpapers);
  const extraScenes: StudioScene[] = motifs.map(({ main, formats }) => ({ ...studioFormat(formats), title: main.title })).map((w) => ({
    key: `dl:${w.id}`,
    label: w.title,
    hint: imageFormatLabel(w.imageWidth, w.imageHeight)?.size ?? "Download",
    image: optimizedImageUrl(w.fileUrl, 3840),
    thumb: optimizedImageUrl(w.fileUrl, 640),
    lowRes: !!w.imageWidth && w.imageWidth < 2560,
  }));
  // ?bg= darf auf jedes Format eines Motivs zeigen — gewählt wird dessen Studio-Hintergrund
  const bgMotif = bg ? motifs.find((m) => m.formats.some((f) => f.id === bg)) : null;
  const initialSceneKey = bgMotif ? `dl:${studioFormat(bgMotif.formats).id}` : null;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="space-y-1">
        <div className="flex items-center gap-2 text-primary">
          <Wand2 className="size-5" />
          <span className="text-xs font-semibold uppercase tracking-widest">Wallpaper-Studio</span>
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-fg sm:text-3xl">Dein persönliches OMA-Wallpaper</h1>
        <p className="text-sm text-muted">
          Nimm dein Profilbild oder ein Bild deiner Wahl, such dir eine Vorlage aus und lade dein Hintergrundbild für Desktop oder Handy herunter.
        </p>
      </header>

      <WallpaperStudio
        userName={user?.name ?? user?.username ?? "OMA Member"}
        avatarSrc={avatarProxy(user?.image)}
        extraScenes={extraScenes}
        initialSceneKey={initialSceneKey}
      />
    </div>
  );
}
