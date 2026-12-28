import type { Metadata } from "next";
import { getSessionUser, hasMinRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { listApprovedGames, listGamesOnSale, listInFaces } from "@/lib/games/service";
import { buildSwipeDeck, markSwipeSeen } from "@/lib/games/deck";
import GameListClient from "./GameListClient";
import GamesSectionTabs from "@/components/games/GamesSectionTabs";
import GameSalesStrip from "@/components/games/GameSalesStrip";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "OMA GameSwipe | Games | OMA",
  description: "Was zocken wir heute? Spiele entdecken, bewerten und Mitspieler finden — OMA GameSwipe.",
};

export default async function SpielePage({ searchParams }: { searchParams: Promise<{ neu?: string }> }) {
  const { neu } = await searchParams;
  const user = await getSessionUser();
  const isModerator = !!user && hasMinRole(user.role, "moderator");

  const [games, pendingCount, swipe, sale, faces] = await Promise.all([
    listApprovedGames(user?.id),
    isModerator ? prisma.game.count({ where: { status: "PENDING" } }) : Promise.resolve(0),
    user ? buildSwipeDeck(user.id, 20) : Promise.resolve(null),
    user ? listGamesOnSale(user.id, 8) : Promise.resolve(null),
    listInFaces(user?.id),
  ]);
  if (user && swipe) await markSwipeSeen(user.id);

  return (
    <GameListClient
      games={games}
      faces={faces}
      openAdd={neu === "1"}
      pendingCount={pendingCount}
      isModerator={isModerator}
      tabs={<GamesSectionTabs active="gameswipe" />}
      sales={sale && sale.games.length > 0 ? <GameSalesStrip sale={sale} /> : null}
      saleCounts={sale ? { total: sale.total, wish: sale.wishTotal } : null}
      swipe={swipe}
      me={user ? { name: user.username ?? user.name ?? "Du", image: user.image } : null}
    />
  );
}
