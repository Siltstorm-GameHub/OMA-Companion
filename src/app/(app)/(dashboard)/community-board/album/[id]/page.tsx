import type { Metadata } from "next";
import Link from "next/link";
import BotPreviewShell from "@/components/BotPreviewShell";
import { isVideoUrl } from "@/lib/upload-limits";
import { Glyph } from "@/components/ui/Glyph";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/roles";
import { formatBerlinDate } from "@/lib/time";
import { AssetGrid } from "@/components/FotografGalleries";

export const dynamic = "force-dynamic";

/** Link-Vorschau (WhatsApp, Discord …): Albumtitel, Fotograf, Anzahl und das erste Bild */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const album = await prisma.jobMediaAlbum
    .findUnique({
      where: { id },
      select: {
        title: true, author: { select: { username: true, name: true } }, event: { select: { title: true } },
        assets: { where: { hiddenByAdminAt: null }, orderBy: { createdAt: "asc" }, select: { url: true } },
      },
    })
    .catch(() => null);
  if (!album) return { title: "Album – Old Masters Ally", robots: { index: false, follow: false } };
  const name = album.author.username ?? album.author.name ?? "Mitglied";
  const n = album.assets.length;
  const title = `${album.title} – Album von ${name}`;
  const description = `📸 ${n} ${n === 1 ? "Datei" : "Dateien"}${album.event ? ` vom Event „${album.event.title}“` : ""} im Community-Board.`;
  const image = album.assets.find(a => !isVideoUrl(a.url))?.url;
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: { title, description, ...(image ? { images: [image] } : {}) },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, ...(image ? { images: [image] } : {}) },
  };
}

/** Fotografen-Album: alle Bilder/Clips einer Serie, als Ganzes verlinkbar. */
export default async function AlbumPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  // Ohne Session kommt nur ein vom Layout durchgelassener Link-Vorschau-Bot hierher — der braucht nur die Meta-Tags.
  if (!user) return <BotPreviewShell />;

  const { id } = await params;
  const album = await prisma.jobMediaAlbum.findUnique({
    where: { id },
    include: {
      author: { select: { id: true, username: true, name: true } },
      event: { select: { id: true, title: true } },
      assets: {
        where: { hiddenByAdminAt: null }, orderBy: { createdAt: "asc" },
        select: { id: true, url: true, caption: true, report: { select: { _count: { select: { votes: true } } } } },
      },
    },
  });
  if (!album) notFound();

  return (
    <div className="max-w-3xl mx-auto space-y-4 px-4 py-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-fg flex items-center gap-2"><Glyph name="images" className="size-6 text-primary-fg" /> {album.title}</h1>
        <p className="text-xs text-gray-500 mt-0.5">
          von {album.author.username ?? album.author.name ?? "?"} · {formatBerlinDate(album.createdAt)} · {album.assets.length} {album.assets.length === 1 ? "Datei" : "Dateien"}
          {album.event && <> · <Link href={`/tournament/${album.event.id}`} className="hover:text-primary transition-colors">{album.event.title}</Link></>}
        </p>
      </div>
      {album.assets.length === 0
        ? <p className="text-sm text-gray-500">Dieses Album ist noch leer.</p>
        : <div className="glass rounded-2xl p-4"><AssetGrid assets={album.assets.map(a => ({ ...a, _count: { votes: a.report?._count.votes ?? 0 } }))} /></div>}
    </div>
  );
}
