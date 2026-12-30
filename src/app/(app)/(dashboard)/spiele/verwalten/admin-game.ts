import type { Game } from "@prisma/client";
import { gameFieldsOf } from "@/lib/games/service";
import type { GameFields } from "@/lib/games/draft";

/** Ein Spiel mit allem, was das Team zum Pflegen braucht (Liste und Bearbeiten-Seite). */
export interface AdminGame {
  id: string;
  slug: string;
  name: string;
  status: "APPROVED" | "PENDING" | "HIDDEN";
  steamAppId: number | null;
  igdbId: number | null;
  aliases: string[];
  subscriptions: string[];
  coverUrl: string | null;
  fields: GameFields;
  ratingCount: number;
  inCount: number;
  enriched: boolean;
  addedBy: string | null;
}

export function toAdminGame(g: Game & { addedBy: { name: string | null; username: string | null } | null }): AdminGame {
  return {
    id: g.id, slug: g.slug, name: g.name, status: g.status as AdminGame["status"],
    steamAppId: g.steamAppId, igdbId: g.igdbId, aliases: g.aliases, subscriptions: g.subscriptions, coverUrl: g.coverUrl,
    fields: gameFieldsOf(g), ratingCount: g.ratingCount, inCount: g.inCount, enriched: g.enrichedAt !== null,
    addedBy: g.addedBy ? g.addedBy.username ?? g.addedBy.name : null,
  };
}
