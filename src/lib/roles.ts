import { auth } from "@/auth";
import { prisma } from "./prisma";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { getStudioUser } from "@/lib/studio/auth";
import { hasRight, type ExtraRight } from "@/lib/extra-rights";

export type Role = "user" | "moderator" | "admin";

export const ROLE_LABELS: Record<Role, string> = {
  user:      "Mitglied",
  moderator: "Moderator",
  admin:     "Admin",
};

export const ROLE_STYLES: Record<Role, string> = {
  user:      "bg-gray-800 text-gray-400",
  moderator: "bg-blue-900/50 text-blue-300",
  admin:     "bg-purple-900/50 text-purple-300",
};

// Server-side helper: holt Session + User mit Rolle
export async function getSessionUser() {
  const session = await auth();
  if (!session?.user?.id) return null;
  // deletedAt: gelöschte Konten (src/lib/account-deletion.ts) gelten als nicht eingeloggt
  const user = await prisma.user.findFirst({
    where: { id: session.user.id, deletedAt: null },
    select: { id: true, name: true, username: true, email: true, image: true, role: true, extraRights: true, points: true, rankPoints: true },
  });
  return user;
}

const ROLE_HIERARCHY: Role[] = ["user", "moderator", "admin"];

export function hasMinRole(role: string, minRole: Role) {
  return ROLE_HIERARCHY.indexOf(role as Role) >= ROLE_HIERARCHY.indexOf(minRole);
}

// Server-side guard: leitet weiter wenn Rolle nicht ausreicht
export async function requireRole(minRole: Role) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasMinRole(user.role, minRole)) {
    redirect("/dashboard?error=unauthorized");
  }
  return user;
}

/** Wie requireRole, aber für ein Zusatzrecht (lib/extra-rights.ts), z.B. den Kassenwart. */
export async function requireRight(right: ExtraRight) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasRight(user, right)) redirect("/dashboard?error=unauthorized");
  return user;
}

/** Moderator/Admin dürfen immer, sonst nur Captain/Co-Captain des Teams (Squad) — z.B. um ein Event
 *  oder eine Reihe an dieses Team zu binden. */
export async function requireModeratorOrSquadCaptain(squadId: string) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (hasMinRole(user.role, "moderator")) return user;
  const membership = await prisma.squadMembership.findUnique({
    where: { squadId_userId: { squadId, userId: user.id } },
  });
  if (membership?.role !== "captain" && membership?.role !== "co_captain") redirect("/dashboard?error=unauthorized");
  return user;
}

/** IDs aller Teams (Squads), die dieser User als Captain oder Co-Captain leitet. Nur noch dafür da,
 *  Events/Reihen an diese Teams binden zu dürfen — verwalten darf man ausschließlich eigene Events. */
export async function getCaptainedSquadIds(userId: string) {
  const rows = await prisma.squadMembership.findMany({
    where: { userId, role: { in: ["captain", "co_captain"] } },
    select: { squadId: true },
  });
  return rows.map(r => r.squadId);
}

// ── Event-Verwaltung ─────────────────────────────────────────────────────────
// Ein Event (bzw. eine Reihe) verwalten dürfen:
//   - Moderatoren/Admins: immer
//   - der Ersteller (Event.createdById, bzw. Ersteller der Reihe, zu der das Event gehört)
// Team-Captains haben seit dem Teams-Umbau (2026-12) keine Verwaltungsrechte mehr über Team-Events.
// Belohnungen von Nicht-Moderatoren sind gekappt (lib/captain-reward-limits.ts), Team-Events für alle.

/** Darf `user` dieses Event verwalten? (ohne Redirect, z.B. für Anzeige-Entscheidungen) */
export async function canManageEvent(user: { id: string; role: string } | null, eventId: string) {
  if (!user) return false;
  if (hasMinRole(user.role, "moderator")) return true;
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { createdById: true, series: { select: { createdById: true } } },
  });
  if (!event) return false;
  return event.createdById === user.id || event.series?.createdById === user.id;
}

/** Darf `user` diese Eventreihe verwalten? */
export async function canManageSeries(user: { id: string; role: string } | null, seriesId: string) {
  if (!user) return false;
  if (hasMinRole(user.role, "moderator")) return true;
  const series = await prisma.eventSeries.findUnique({ where: { id: seriesId }, select: { createdById: true } });
  return !!series && series.createdById === user.id;
}

/** Zugriff auf ein bestehendes Event (siehe oben), sonst Redirect.
 *  Auch mit dem Geräte-Schlüssel von OMA Hub Studio (Event-Leitung in der App) — die Rechte sind dieselben. */
export async function requireEventManager(eventId: string) {
  const user = (await getSessionUser()) ?? (await getStudioUser(await headers()));
  if (!user) redirect("/login");
  if (!(await canManageEvent(user, eventId))) redirect("/dashboard?error=unauthorized");
  return user;
}

/** Analog zu requireEventManager, aber für eine ganze Eventreihe. */
export async function requireSeriesManager(seriesId: string) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!(await canManageSeries(user, seriesId))) redirect("/dashboard?error=unauthorized");
  return user;
}

/** Was ein Nicht-Moderator in der Event-Verwaltung sieht: eigene Events/Reihen. captainedSquadIds =
 *  Teams, an die er neue Events binden darf (nicht: deren Events verwalten). null = Moderator/Admin (alles). */
export type EventScope = { userId: string; captainedSquadIds: string[] } | null;

/** Einstieg in die Event-Verwaltung ("Neues Event", Event-Liste): jeder eingeloggte User. */
export async function requireEventArea() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (hasMinRole(user.role, "moderator")) return { user, scope: null as EventScope, captainedSquadIds: null as string[] | null };
  const captainedSquadIds = await getCaptainedSquadIds(user.id);
  const scope: EventScope = { userId: user.id, captainedSquadIds };
  return { user, scope, captainedSquadIds };
}

/** Prisma-Filter: Events, die im Scope liegen (eigene oder in einer eigenen Reihe). */
export function eventScopeWhere(scope: EventScope) {
  if (!scope) return {};
  return {
    OR: [
      { createdById: scope.userId },
      { series: { createdById: scope.userId } },
    ],
  };
}

/** Prisma-Filter: Reihen, die im Scope liegen. */
export function seriesScopeWhere(scope: EventScope) {
  if (!scope) return {};
  return { createdById: scope.userId };
}
