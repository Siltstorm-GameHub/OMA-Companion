import { prisma } from "@/lib/prisma";
import { buildHoldersMap, WANDERPOKAL_SCOPE, type WanderpocalHoldersMap } from "./wanderpocal";

/**
 * Server-side helper: fetch all current trophy holders and return a keyed map.
 * Call once per RSC page that renders player names.
 */
export async function getWanderpocalHoldersMap(): Promise<WanderpocalHoldersMap> {
  const rows = await prisma.wanderpocalHolder.findMany({ where: { scopeType: WANDERPOKAL_SCOPE } });
  return buildHoldersMap(rows);
}
