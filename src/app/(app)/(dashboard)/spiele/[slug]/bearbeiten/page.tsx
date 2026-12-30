import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "@/components/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import GamesSectionTabs from "@/components/games/GamesSectionTabs";
import { requireRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import GameTeamCard from "../../verwalten/GameTeamCard";
import { toAdminGame } from "../../verwalten/admin-game";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Spiel bearbeiten | OMA" };

/** Ein Spiel bearbeiten (nur Mods/Admins), erreichbar über den Stift auf der Spielseite. */
export default async function SpielBearbeitenPage({ params }: { params: Promise<{ slug: string }> }) {
  await requireRole("moderator");
  const { slug } = await params;
  const [game, targets] = await Promise.all([
    prisma.game.findUnique({ where: { slug }, include: { addedBy: { select: { name: true, username: true } } } }),
    prisma.game.findMany({ select: { id: true, slug: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  if (!game) notFound();

  return (
    <div className="mx-auto w-full min-w-0 max-w-4xl space-y-4 px-5 pb-6 animate-fade-in sm:px-6 sm:pt-4">
      <GamesSectionTabs active="gameswipe" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href={`/spiele/${game.slug}`} className="inline-flex min-h-9 items-center gap-1 text-sm text-muted hover:text-fg"><ChevronLeft className="size-4" /> {game.name}</Link>
        <Link href="/spiele/verwalten" className="inline-flex min-h-9 items-center text-sm text-muted hover:text-fg">Alle verwalten</Link>
      </div>
      <PageHeader title="Spiel bearbeiten" />
      {/* Nach einem Abgleich mit Steam/IGDB die neuen Angaben ins Formular laden */}
      <GameTeamCard key={game.enrichedAt?.toISOString() ?? "neu"} game={toAdminGame(game)} targets={targets} initialEditing standalone />
    </div>
  );
}
