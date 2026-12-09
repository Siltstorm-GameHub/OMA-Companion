import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BotPreviewShell from "@/components/BotPreviewShell";
import { ideaCategoryLabel } from "@/lib/idea-lifecycle";
import { plainExcerpt } from "@/lib/report-text";
import { getSessionUser } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { enrichIdeaEntries, ideaFeedInclude, toIdeaFeedEntry } from "@/lib/idea-feed";
import IdeaPageClient from "./IdeaPageClient";

export const dynamic = "force-dynamic";

/** Link-Vorschau (WhatsApp, Discord …): Titel, Kategorie + Autor, Textauszug und Share-Karte */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const idea = await prisma.communityIdea
    .findUnique({ where: { id }, select: { title: true, description: true, category: true, hiddenByAdminAt: true, author: { select: { username: true, name: true } } } })
    .catch(() => null);
  if (!idea || idea.hiddenByAdminAt) return { title: "Idee – Old Masters Ally", robots: { index: false, follow: false } };
  const name = idea.author.username ?? idea.author.name ?? "Mitglied";
  const title = `${idea.title} – ${ideaCategoryLabel(idea.category) ?? "Idee"} von ${name}`;
  const description = plainExcerpt(idea.description, 180) || `Eine Idee von ${name} im Community-Board.`;
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: { title, description, images: [`/api/og/idea/${id}`] },
    twitter: { card: "summary_large_image", title, description, images: [`/api/og/idea/${id}`] },
  };
}

/** Eigene Seite für eine Idee — mit teilbarem Link, Ergebnis, Status und Kommentaren. */
export default async function IdeaPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  // Ohne Session kommt nur ein vom Layout durchgelassener Link-Vorschau-Bot hierher — der braucht nur die Meta-Tags.
  if (!user) return <BotPreviewShell />;

  const { id } = await params;
  const idea = await prisma.communityIdea.findUnique({ where: { id }, include: ideaFeedInclude() });
  if (!idea || idea.hiddenByAdminAt) notFound();

  // Datumsfelder für die Client-Komponente serialisieren.
  const [entry] = await enrichIdeaEntries([toIdeaFeedEntry(idea, user.id)]);
  return <IdeaPageClient entry={JSON.parse(JSON.stringify(entry))} />;
}
