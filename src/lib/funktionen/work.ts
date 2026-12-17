// "Jetzt in Arbeit" (vom Team gepflegt): Roadmap-Punkte mit Status PLANNED, optional einer Funktion zugeordnet.
import { prisma } from "../prisma";
import type { WorkItem } from "@/components/funktionen/WorkInProgress";

export async function listWorkInProgress(viewerId: string | null, feature?: string): Promise<WorkItem[]> {
  const rows = await prisma.roadmapItem.findMany({
    where: { status: "PLANNED", ...(feature ? { feature } : {}) },
    orderBy: { createdAt: "desc" },
    select: { id: true, title: true, description: true, feature: true, createdAt: true, followerIds: true },
  });
  return rows.map((r) => ({
    id: r.id, title: r.title, description: r.description, feature: r.feature,
    since: r.createdAt.toISOString(),
    following: !!viewerId && r.followerIds.includes(viewerId),
    followers: r.followerIds.length,
  }));
}
