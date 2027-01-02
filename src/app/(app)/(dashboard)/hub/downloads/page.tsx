import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/button-styles";
import { getSessionUser, hasMinRole } from "@/lib/roles";
import { EmptyStateBox } from "@/components/hub/EmptyStateBox";
import FileIcon from "@/components/hub/FileIcon";
import WallpaperGallery from "@/components/hub/WallpaperGallery";
import { ChevronRight, Download, Music, Settings2, Wand2 } from "@/components/icons";
import { HUB_DOWNLOAD_CATEGORIES, formatBytes, groupWallpaperMotifs, isImageMime, isNewDownload, studioFormat } from "@/lib/hub-downloads";
import { formatBerlinDate } from "@/lib/time";

export const metadata: Metadata = { title: "Downloads | OMA Hub" };

/** OMA Hub → Downloads: Hintergrundbilder, Setup-Dateien und weitere Assets des Teams. */
export default async function HubDownloadsPage() {
  const [user, items] = await Promise.all([
    getSessionUser(),
    prisma.hubDownload.findMany({
      where: { published: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    }),
  ]);

  const sections = HUB_DOWNLOAD_CATEGORIES.map((c) => ({ ...c, items: items.filter((i) => i.category === c.key) }))
    .filter((s) => s.items.length > 0);

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
        <div className="flex items-center gap-2 text-primary">
          <Download className="size-5" />
          <span className="text-xs font-semibold uppercase tracking-widest">OMA Downloads</span>
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-fg sm:text-3xl">Digitale Assets</h1>
        <p className="text-sm text-muted">Hintergrundbilder, Setup-Dateien und mehr — kostenlos für die Community.</p>
        </div>
        {user && hasMinRole(user.role, "moderator") && (
          <Link href="/hub/downloads/verwalten" className={buttonClasses("outline", "sm")}><Settings2 className="size-4" /> Verwalten</Link>
        )}
      </header>

      {/* Teaser: eigenes Wallpaper bauen */}
      <Link
        href="/hub/wallpaper"
        className="card-hover flex items-center gap-4 rounded-card border border-primary/30 bg-primary-soft p-4 sm:p-5"
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-control bg-primary text-primary-ink">
          <Wand2 className="size-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold text-fg">Wallpaper-Studio</span>
          <span className="block text-sm text-muted">Mach aus deinem Profilbild (oder einem Bild deiner Wahl) dein persönliches OMA-Hintergrundbild.</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-subtle" />
      </Link>

      {/* Teaser: Soundtrack anhören */}
      <Link href="/hub/soundtrack" className="card-hover relative isolate flex items-center gap-4 overflow-hidden rounded-card border border-line bg-[#06080f] p-4 sm:p-5">
        <Image src="/overlay/pause/synthwave.jpg" alt="" fill sizes="(min-width: 1024px) 1024px, 100vw" className="-z-20 object-cover" />
        <span className="absolute inset-0 -z-10 bg-gradient-to-r from-[#06080f] via-[#06080f]/80 to-[#06080f]/30" />
        <span className="grid size-12 shrink-0 place-items-center rounded-control bg-primary text-primary-ink">
          <Music className="size-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold text-white">OMA Soundtrack</span>
          <span className="block text-sm text-white/80">Sieben Lieder aus unseren Events, Streams und Spielen: reinhören und kostenlos holen.</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-white/70" />
      </Link>

      {sections.length === 0 && <EmptyStateBox text="Hier gibt es bald Hintergrundbilder, Setup-Dateien und mehr." />}

      {sections.map((s) => (
        <section key={s.key} className="space-y-3">
          <h2 className="text-lg font-bold text-fg">{s.label}</h2>

          {s.key === "wallpaper" ? (
            <WallpaperGallery
              motifs={groupWallpaperMotifs(s.items.filter((i) => isImageMime(i.mimeType))).map(({ main, formats }) => ({
                id: main.id, title: main.title, description: main.description,
                // "Neu", sobald ein Format neu dazukommt
                createdAt: new Date(Math.max(...formats.map((f) => f.createdAt.getTime()))).toISOString(),
                downloadCount: formats.reduce((n, f) => n + f.downloadCount, 0),
                formats: formats.map((f) => ({ id: f.id, fileUrl: f.fileUrl, fileSize: f.fileSize, imageWidth: f.imageWidth, imageHeight: f.imageHeight })),
                studioId: studioFormat(formats).id,
              }))}
            />
          ) : null}

          {/* Dateien (auch Nicht-Bilder, die als Hintergrund einsortiert sind) als Liste */}
          {(s.key === "wallpaper" ? s.items.filter((i) => !isImageMime(i.mimeType)) : s.items).length > 0 && (
            <ul className="space-y-2">
              {(s.key === "wallpaper" ? s.items.filter((i) => !isImageMime(i.mimeType)) : s.items).map((i) => (
                <li key={i.id}>
                  <Card padded={false} className="flex items-center gap-3 p-3 sm:gap-4 sm:p-4">
                    <FileIcon iconUrl={i.iconUrl} fileName={i.fileName} size={52} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-fg">{i.title}</p>
                        {i.version && <Badge tone="primary">v{i.version}</Badge>}
                        {isNewDownload(i.createdAt) && <Badge tone="success">Neu</Badge>}
                      </div>
                      {i.description && <p className="text-sm text-muted">{i.description}</p>}
                      <p className="text-xs text-subtle">
                        {i.fileName} · {formatBytes(i.fileSize)} · {formatBerlinDate(i.updatedAt, { day: "2-digit", month: "2-digit", year: "numeric" })}
                        {i.downloadCount > 0 ? ` · ${i.downloadCount}× geladen` : ""}
                      </p>
                    </div>
                    <a
                      href={`/api/hub/downloads/${i.id}`}
                      aria-label={`${i.title} herunterladen`}
                      rel="nofollow"
                      className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-control bg-primary px-3 text-sm font-bold text-primary-ink hover:bg-primary-hover"
                    >
                      <Download className="size-4" />
                      <span className="hidden sm:inline">Herunterladen</span>
                    </a>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
