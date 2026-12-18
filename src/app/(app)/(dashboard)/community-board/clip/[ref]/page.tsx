import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import BotPreviewShell from "@/components/BotPreviewShell";
import BoardSectionNav from "@/components/community/BoardSectionNav";
import { ChevronLeft } from "@/components/icons";
import { getSessionUser } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { loadClipCards, withClipCards } from "@/lib/board-clips";
import { reportFeedInclude, toReportFeedEntry } from "@/lib/report-feed";
import ClipPageClient from "./ClipPageClient";

export const dynamic = "force-dynamic";

/** Link-Vorschau: Clip-Titel, wer ihn eingereicht hat, Auszeichnung und das Vorschaubild */
export async function generateMetadata({ params }: { params: Promise<{ ref: string }> }): Promise<Metadata> {
  const { ref } = await params;
  const clip = (await loadClipCards([ref]).catch(() => new Map())).get(ref);
  if (!clip) return { title: "Clip – Old Masters Ally", robots: { index: false, follow: false } };
  const title = `🎬 ${clip.title}${clip.by ? ` – von ${clip.by}` : ""}`;
  const description = clip.award ? `🏆 ${clip.award} im OMA Community-Board.` : "Clip aus dem OMA Community-Board.";
  const images = clip.thumbnailUrl ? [clip.thumbnailUrl] : undefined;
  return {
    title, description, robots: { index: false, follow: false },
    openGraph: { title, description, ...(images ? { images } : {}) },
    twitter: { card: images ? "summary_large_image" : "summary", title, description, ...(images ? { images } : {}) },
  };
}

/**
 * Ein Clip im Community-Board: groß abspielbar, darunter alle Beiträge dazu (neueste zuerst) und
 * "Beitrag schreiben" (öffnet das Verfassen-Feld mit dem Clip, lib/clip-ref.ts → clipPostHref).
 */
export default async function ClipPage({ params }: { params: Promise<{ ref: string }> }) {
  const user = await getSessionUser();
  // Ohne Session kommt nur ein vom Layout durchgelassener Link-Vorschau-Bot hierher
  if (!user) return <BotPreviewShell />;

  const { ref } = await params;
  const clip = (await loadClipCards([ref])).get(ref);
  if (!clip) notFound();

  const reports = await prisma.jobReport.findMany({
    where: { clipRef: ref, isDraft: false, hiddenByAdminAt: null },
    orderBy: { publishedAt: "desc" }, take: 50, include: reportFeedInclude(user.id),
  });
  const posts = await withClipCards(reports.map(toReportFeedEntry));

  return (
    <div className="mx-auto w-full max-w-2xl min-w-0 space-y-4 px-4 pb-6 pt-0 sm:p-6">
      <BoardSectionNav active="clips" />
      <Link href="/clip-galerie" className="inline-flex items-center gap-1 text-xs text-subtle transition-colors hover:text-primary-fg">
        <ChevronLeft className="size-3.5" /> Alle Clips
      </Link>
      {/* Datumsfelder für die Client-Komponente serialisieren */}
      <ClipPageClient clip={clip} posts={JSON.parse(JSON.stringify(posts))} />
    </div>
  );
}
