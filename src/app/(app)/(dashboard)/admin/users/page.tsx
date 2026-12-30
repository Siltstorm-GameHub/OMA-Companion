import { requireRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import AdminUsersClient from "./AdminUsersClient";
import type { AdminUserRow } from "@/lib/admin-users";
import { MEMBER_SYNC_KEY, parseMemberSyncRun } from "@/lib/member-sync-status";

export default async function AdminUsersPage() {
  const me = await requireRole("admin");

  const lastSync = await prisma.botConfig.findUnique({ where: { key: MEMBER_SYNC_KEY } });
  const rawUsers = await prisma.user.findMany({
    // Auf eigenen Wunsch gelöschte (anonymisierte) Konten gehören nicht mehr in die Verwaltung
    where: { deletedAt: null },
    select: {
      id: true, name: true, username: true, email: true,
      image: true, role: true, extraRights: true, points: true, rankPoints: true,
      discordId: true, createdAt: true, lastLoginAt: true, leftServerAt: true,
      _count: { select: { eventRegistrations: true } },
      // Nur prüfen ob irgendein Account existiert (kein access_token laden)
      accounts: { select: { id: true }, take: 1 },
    },
  });

  // Serialisierbar für den Client; Suche, Filter und Sortierung passieren dort
  const users: AdminUserRow[] = rawUsers.map(u => ({
    id: u.id,
    name: u.name,
    username: u.username,
    email: u.email,
    image: u.image,
    role: u.role,
    extraRights: u.extraRights,
    points: u.points,
    rankPoints: u.rankPoints,
    discordId: u.discordId,
    hasLogin: u.accounts.length > 0,
    createdAt: u.createdAt.toISOString(),
    lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
    leftServerAt: u.leftServerAt ? u.leftServerAt.toISOString() : null,
    eventCount: u._count.eventRegistrations,
  }));

  return (
    <AdminUsersClient users={users} meId={me.id} lastSync={parseMemberSyncRun(lastSync?.value)} />
  );
}
