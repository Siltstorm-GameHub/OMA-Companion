import type { Metadata } from "next";
import Link from "next/link";
import { getSessionUser } from "@/lib/roles";
import WallpaperStudio, { type StudioScene } from "@/components/hub/WallpaperStudio";
import { prisma } from "@/lib/prisma";
import { groupWallpaperMotifs, imageFormatLabel, optimizedImageUrl, studioFormat } from "@/lib/hub-downloads";
import { loadSeasonMotifs, loadWallpaperProfile, studioImage } from "@/lib/wallpaper/profile";
import { ArrowLeft, Wand2 } from "@/components/icons";

export const metadata: Metadata = { title: "Wallpaper-Studio | OMA Hub" };

const NO_PROFILE = { rank: null, title: null, teams: [], wins: [], trophies: [], frame: null, aura: null, nameColor: null };

export default async function HubWallpaperPage({ searchParams }: { searchParams: Promise<{ bg?: string; win?: string }> }) {
  const [user, { bg, win }, wallpapers, seasons] = await Promise.all([
    getSessionUser(),
    searchParams,
    // Veröffentlichte Hintergrundbilder aus OMA Hub → Downloads als zusätzliche Hintergründe
    prisma.hubDownload.findMany({
      where: { published: true, category: "wallpaper", mimeType: { startsWith: "image/" } },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      select: { id: true, title: true, fileUrl: true, imageWidth: true, imageHeight: true, variantOfId: true },
    }),
    loadSeasonMotifs(),
  ]);

  const profile = user ? await loadWallpaperProfile(user, win ?? null) : NO_PROFILE;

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
    // Unsere Motive tragen Schriftzug oder Logo in der Mitte
    hasLettering: true,
  }));
  // ?bg= darf auf jedes Format eines Motivs zeigen — gewählt wird dessen Studio-Hintergrund
  const bgMotif = bg ? motifs.find((m) => m.formats.some((f) => f.id === bg)) : null;
  const initialSceneKey = bgMotif ? `dl:${studioFormat(bgMotif.formats).id}` : null;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="space-y-1">
        <Link href="/hub/downloads" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-muted hover:text-fg">
          <ArrowLeft className="size-4" /> Downloads
        </Link>
        <div className="flex items-center gap-2 text-primary">
          <Wand2 className="size-5" />
          <span className="text-xs font-semibold uppercase tracking-widest">Wallpaper-Studio</span>
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-fg sm:text-3xl">Dein persönliches OMA-Wallpaper</h1>
        <p className="text-sm text-muted">
          Such dir ein Motiv aus — dein Profilbild und dein Name sitzen schon darin. Danach kannst du alles verschieben, umfärben und für Desktop, Handy, Twitch oder Discord herunterladen.
        </p>
      </header>

      <WallpaperStudio
        userName={user?.name ?? user?.username ?? "OMA Member"}
        avatarSrc={studioImage(user?.image, 1080)}
        profile={profile}
        seasons={seasons}
        initialWinId={win ?? null}
        extraScenes={extraScenes}
        initialSceneKey={initialSceneKey}
      />
    </div>
  );
}
