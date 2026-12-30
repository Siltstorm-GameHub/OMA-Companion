import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { addTeamMember, getTeamActor, notifyTeamUsers, requireCaptain, requireLead, teamErrorResponse, TeamError } from "@/lib/teams";
import { normalizeTeamRole, TEAM_ROLE_LABELS } from "@/lib/teams-shared";

/** Mitglied ohne Einladung direkt aufnehmen (nur Mod/Admin). body: { userId } — Captains laden ein (…/invites). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const actor = await getTeamActor(id);
    if (!actor.isModerator) throw new TeamError("Nur Mods können Mitglieder direkt hinzufügen", 403);
    const { userId } = await req.json().catch(() => ({}));
    if (typeof userId !== "string" || !userId) throw new TeamError("userId fehlt");
    const target = await prisma.user.findFirst({ where: { id: userId, deletedAt: null }, select: { id: true } });
    if (!target) throw new TeamError("User nicht gefunden", 404);
    await addTeamMember(id, userId, { self: false });
    await notifyTeamUsers([userId], { title: "Willkommen im Team", body: `Du bist jetzt Mitglied von „${actor.squad.name}“.`, url: `/teams/${id}` });
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    return teamErrorResponse(err);
  }
}

/**
 * Rolle ändern (nur Captain bzw. Mod/Admin). body: { userId, role }
 * role "captain" = Captain-Rolle übergeben: der bisherige Captain wird Co-Captain.
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const actor = await getTeamActor(id);
    requireCaptain(actor);
    const body = await req.json().catch(() => ({}));
    const userId = typeof body.userId === "string" ? body.userId : "";
    const role = normalizeTeamRole(body.role);
    const target = await prisma.squadMembership.findUnique({ where: { squadId_userId: { squadId: id, userId } } });
    if (!target) throw new TeamError("Kein Mitglied dieses Teams", 404);
    if (target.role === role) return NextResponse.json({ ok: true });

    if (role === "captain") {
      // Übergabe: alle bisherigen Captains werden Co-Captain, damit es genau einen Captain gibt
      await prisma.$transaction([
        prisma.squadMembership.updateMany({ where: { squadId: id, role: "captain" }, data: { role: "co_captain" } }),
        prisma.squadMembership.update({ where: { id: target.id }, data: { role: "captain" } }),
      ]);
    } else {
      if (target.role === "captain") {
        const captains = await prisma.squadMembership.count({ where: { squadId: id, role: "captain" } });
        if (captains <= 1) throw new TeamError("Das Team braucht einen Captain — übergib die Rolle an ein anderes Mitglied", 409);
      }
      await prisma.squadMembership.update({ where: { id: target.id }, data: { role } });
    }
    if (userId !== actor.user.id) {
      await notifyTeamUsers([userId], {
        title: "Neue Rolle im Team",
        body: `Du bist jetzt ${TEAM_ROLE_LABELS[role]} von „${actor.squad.name}“.`,
        url: `/teams/${id}`,
      });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return teamErrorResponse(err);
  }
}

/** Mitglied entfernen. Co-Captains dürfen nur einfache Mitglieder entfernen, den Captain niemand. */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const actor = await getTeamActor(id);
    requireLead(actor);
    const { userId } = await req.json().catch(() => ({}));
    if (typeof userId !== "string" || !userId) throw new TeamError("userId fehlt");
    if (userId === actor.user.id) throw new TeamError("Zum Austreten „Team verlassen“ nutzen");
    const target = await prisma.squadMembership.findUnique({ where: { squadId_userId: { squadId: id, userId } } });
    if (!target) throw new TeamError("Kein Mitglied dieses Teams", 404);
    if (target.role === "captain" && !actor.isModerator) throw new TeamError("Der Captain kann nicht entfernt werden", 403);
    if (target.role === "co_captain" && !actor.isCaptain) throw new TeamError("Co-Captains kann nur der Captain entfernen", 403);

    await prisma.squadMembership.delete({ where: { id: target.id } });
    await notifyTeamUsers([userId], { title: "Aus dem Team entfernt", body: `Du bist nicht mehr Mitglied von „${actor.squad.name}“.`, url: "/teams" });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return teamErrorResponse(err);
  }
}
