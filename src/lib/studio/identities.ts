/**
 * Namen im Spiel (GameIdentity) nachschlagen — auch wenn der Name unter einer anderen Schreibweise des Spiels
 * gespeichert wurde ("Rainbow Six Siege" vs. "Tom Clancy's Rainbow Six Siege", siehe gameKeysMatch).
 */
import { prisma } from "@/lib/prisma";
import { gameKeysMatch } from "@/lib/games/slug";

export type IngameLookup = (userId: string, gameKey: string | null | undefined) => string | null;

export async function ingameNames(userIds: string[]): Promise<IngameLookup> {
  const rows = userIds.length
    ? await prisma.gameIdentity.findMany({ where: { userId: { in: userIds } }, select: { userId: true, gameKey: true, name: true }, take: 5000 })
    : [];
  return (userId, gameKey) => {
    if (!gameKey) return null;
    const mine = rows.filter((r) => r.userId === userId);
    return (mine.find((r) => r.gameKey === gameKey) ?? mine.find((r) => gameKeysMatch(r.gameKey, gameKey)))?.name ?? null;
  };
}
