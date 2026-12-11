// Teams (im Code/DB: Squad) — serverseitige Regeln für Gründen, Beitreten, Einladen und Rollen.
// Konstanten und Labels für Client und Server: lib/teams-shared.ts.
//
// Rollen je Team:
//   - captain:    alles — Teamdaten, Rollen vergeben, Captain übergeben, Team auflösen
//   - co_captain: Mitglieder verwalten (einladen, Anfragen annehmen, Mitglieder entfernen) und
//                 Events/Reihen für das Team anlegen
//   - member:     Mitglied
// Moderatoren/Admins dürfen in jedem Team alles.

import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasMinRole } from "@/lib/roles";
import { createNotificationForUsers, PREF_KEY } from "@/lib/notifications";
import { sendPushToUsers } from "@/lib/push";
import { MAX_TEAMS_PER_USER, isTeamLead } from "@/lib/teams-shared";

export class TeamError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

export type SessionUser = NonNullable<Awaited<ReturnType<typeof getSessionUser>>>;

/** Der eingeloggte User und seine Rolle in diesem Team (null = kein Mitglied). */
export async function getTeamActor(squadId: string) {
  const user = await getSessionUser();
  if (!user) throw new TeamError("Nicht angemeldet", 401);
  const squad = await prisma.squad.findUnique({ where: { id: squadId }, select: { id: true, name: true, joinMode: true, hidden: true } });
  if (!squad) throw new TeamError("Team nicht gefunden", 404);
  const membership = await prisma.squadMembership.findUnique({
    where: { squadId_userId: { squadId, userId: user.id } },
    select: { role: true },
  });
  const isModerator = hasMinRole(user.role, "moderator");
  return {
    user, squad, isModerator,
    role: membership?.role ?? null,
    isLead: isModerator || isTeamLead(membership?.role),
    isCaptain: isModerator || membership?.role === "captain",
  };
}

export function requireLead(actor: { isLead: boolean }) {
  if (!actor.isLead) throw new TeamError("Nur Captain oder Co-Captain dürfen das", 403);
}

export function requireCaptain(actor: { isCaptain: boolean }) {
  if (!actor.isCaptain) throw new TeamError("Nur der Captain darf das", 403);
}

/** Wirft, wenn der User schon in MAX_TEAMS_PER_USER Teams ist. */
export async function assertTeamCapacity(userId: string, self: boolean) {
  const count = await prisma.squadMembership.count({ where: { userId } });
  if (count >= MAX_TEAMS_PER_USER) {
    throw new TeamError(self
      ? `Du bist schon in ${MAX_TEAMS_PER_USER} Teams. Verlasse erst ein Team, um einem neuen beizutreten.`
      : `Dieser User ist schon in ${MAX_TEAMS_PER_USER} Teams.`, 409);
  }
}

/** Nimmt einen User ins Team auf (prüft das Team-Limit) und räumt offene Anfragen/Einladungen weg. */
export async function addTeamMember(squadId: string, userId: string, opts: { self: boolean; role?: string }) {
  const existing = await prisma.squadMembership.findUnique({ where: { squadId_userId: { squadId, userId } } });
  if (existing) throw new TeamError(opts.self ? "Du bist schon in diesem Team" : "Schon Mitglied", 409);
  await assertTeamCapacity(userId, opts.self);
  const [membership] = await prisma.$transaction([
    prisma.squadMembership.create({ data: { squadId, userId, role: opts.role ?? "member" } }),
    prisma.squadJoinRequest.deleteMany({ where: { squadId, userId } }),
  ]);
  return membership;
}

/** Alle offenen Beitrittsanfragen annehmen (z. B. nach dem Wechsel auf „Offen“). Wer schon im
 *  Team-Limit steckt, bleibt mit seiner Anfrage stehen. */
export async function acceptPendingRequests(squadId: string, teamName: string) {
  const requests = await prisma.squadJoinRequest.findMany({ where: { squadId, kind: "request" }, select: { userId: true } });
  const accepted: string[] = [];
  for (const r of requests) {
    try {
      await addTeamMember(squadId, r.userId, { self: false });
      accepted.push(r.userId);
    } catch (err) {
      if (!(err instanceof TeamError)) throw err;
    }
  }
  await notifyTeamUsers(accepted, {
    title: "Willkommen im Team",
    body: `Du bist jetzt Mitglied von „${teamName}“.`,
    url: `/teams/${squadId}`,
  });
}

/** User-IDs von Captain und Co-Captains eines Teams. */
export async function teamLeadIds(squadId: string): Promise<string[]> {
  const rows = await prisma.squadMembership.findMany({
    where: { squadId, role: { in: ["captain", "co_captain"] } },
    select: { userId: true },
  });
  return rows.map(r => r.userId);
}

/** In-App + Push an alle, die Team-Meldungen nicht abgeschaltet haben. Fehler brechen nichts ab. */
export async function notifyTeamUsers(userIds: string[], msg: { title: string; body: string; url: string }) {
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return;
  try {
    await createNotificationForUsers(ids, { type: "team", ...msg });
    const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, notificationPrefs: true } });
    const eligible = users.filter(u => {
      try { return JSON.parse(u.notificationPrefs || "{}")[PREF_KEY.team] !== false; } catch { return true; }
    }).map(u => u.id);
    await sendPushToUsers(eligible, msg);
  } catch (err) {
    console.error("[teams] Benachrichtigung", err);
  }
}

/** Neuer Einladungscode — eindeutig (die DB-Spalte hat keinen Unique-Constraint, siehe schema.prisma). */
export async function newInviteCode(): Promise<string> {
  for (;;) {
    const code = randomBytes(9).toString("base64url");
    if (!(await prisma.squad.findFirst({ where: { inviteCode: code }, select: { id: true } }))) return code;
  }
}

export function displayName(u: { username: string | null; name: string | null }) {
  return u.username ?? u.name ?? "Jemand";
}

/** Fehler aus TeamError als JSON-Antwort, alles andere weiterwerfen. */
export function teamErrorResponse(err: unknown) {
  if (err instanceof TeamError) return Response.json({ error: err.message }, { status: err.status });
  throw err;
}
