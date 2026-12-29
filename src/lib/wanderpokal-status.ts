import { prisma } from "@/lib/prisma";
import { WANDERPOKALE, WANDERPOKAL_SCOPE } from "@/lib/wanderpocal";

export interface WanderpocalHolderInfo {
  userId:    string;
  name:      string;
  avatarUrl: string | null;
}

/**
 * Aktuelle Halter ALLER Wanderpokale (lib/wanderpocal.ts → WANDERPOKALE) für die Profilseite,
 * Schlüssel "scopeType:scopeValue". Leer, wenn der Pokal noch nie vergeben wurde; nach einem
 * Teamsieg oder Gleichstand stehen alle Halter drin (`userId` selbst zuerst).
 */
export async function loadWanderpokalHolders(userId: string): Promise<Record<string, WanderpocalHolderInfo[]>> {
  const rows = await prisma.wanderpocalHolder.findMany({
    where: { scopeType: WANDERPOKAL_SCOPE },
    include: { user: { select: { username: true, name: true, image: true } } },
  });
  return Object.fromEntries(WANDERPOKALE.map(w => [
    `${WANDERPOKAL_SCOPE}:${w.key}`,
    rows
      .filter(h => h.scopeValue === w.key)
      .sort((a, b) => Number(b.userId === userId) - Number(a.userId === userId))
      .map(h => ({ userId: h.userId, name: h.user.username ?? h.user.name ?? "Unbekannt", avatarUrl: h.user.image })),
  ]));
}
