import { requireRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import StudioClipsReview, { type ReviewClip } from "./StudioClipsReview";

export const dynamic = "force-dynamic";

/**
 * Admin → Clips aus der App "OMA Hub Studio" prüfen. Mitglieder reichen sie direkt aus der App ein;
 * erst nach Freigabe erscheinen sie in der Galerie und (wenn gewünscht) im nächsten Clip des Monats.
 */
export default async function AdminStudioClipsPage() {
  await requireRole("moderator");
  const [pending, recent] = await Promise.all([
    prisma.studioClip.findMany({
      where: { status: "pending" }, orderBy: { createdAt: "asc" }, take: 50,
      include: { user: { select: { name: true, username: true } } },
    }),
    prisma.studioClip.findMany({
      where: { status: { not: "pending" } }, orderBy: { reviewedAt: "desc" }, take: 30,
      include: { user: { select: { name: true, username: true } } },
    }),
  ]);
  const map = (c: (typeof pending)[number]): ReviewClip => ({
    id: c.id, title: c.title, game: c.game, videoUrl: c.videoUrl, thumbnailUrl: c.thumbnailUrl, durationSec: c.durationSec,
    sizeBytes: c.sizeBytes, forContest: c.forContest, status: c.status, rejectReason: c.rejectReason,
    createdAt: c.createdAt.toISOString(), by: c.user.name ?? c.user.username ?? "Unbekannt",
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-fg">Clips aus der App</h1>
        <p className="text-sm text-gray-400 mt-1">
          Mitglieder reichen Clips direkt aus OMA Hub Studio ein. Freigegebene Clips erscheinen in der Galerie
          und – wenn angehakt – im nächsten Clip des Monats. Abgelehnte Clips werden gelöscht.
        </p>
      </div>
      <StudioClipsReview pending={pending.map(map)} recent={recent.map(map)} />
    </div>
  );
}
