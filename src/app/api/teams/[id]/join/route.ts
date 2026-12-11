import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { addTeamMember, assertTeamCapacity, displayName, getTeamActor, notifyTeamUsers, teamErrorResponse, teamLeadIds, TeamError } from "@/lib/teams";

/**
 * Beitreten. Je nach Lage:
 *   - offene Einladung an mich → annehmen
 *   - gültiger Einladungscode (body.code) oder Team „Offen“ → sofort Mitglied
 *   - Team „Auf Anfrage“ → Anfrage stellen (Captain/Co-Captains werden benachrichtigt)
 *   - Team „Nur mit Einladung“ → abgelehnt
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const actor = await getTeamActor(id);
    if (actor.role) throw new TeamError("Du bist schon in diesem Team", 409);
    if (actor.squad.hidden && !actor.isModerator) throw new TeamError("Team nicht gefunden", 404);
    const body = await req.json().catch(() => ({}));
    const team = await prisma.squad.findUnique({ where: { id }, select: { inviteCode: true } });
    const pending = await prisma.squadJoinRequest.findUnique({ where: { squadId_userId: { squadId: id, userId: actor.user.id } } });
    const codeOk = typeof body.code === "string" && !!team?.inviteCode && body.code === team.inviteCode;
    const name = displayName(actor.user);

    if (pending?.kind === "invite" || codeOk || actor.squad.joinMode === "open") {
      await addTeamMember(id, actor.user.id, { self: true });
      await notifyTeamUsers((await teamLeadIds(id)).filter(u => u !== actor.user.id), {
        title: "Neues Teammitglied",
        body: `${name} ist „${actor.squad.name}“ beigetreten.`,
        url: `/teams/${id}`,
      });
      return NextResponse.json({ status: "joined" });
    }

    if (actor.squad.joinMode === "invite") throw new TeamError("Diesem Team kannst du nur mit einer Einladung beitreten", 403);
    if (pending) return NextResponse.json({ status: "requested" });
    // Schon beim Anfragen prüfen — sonst wartet eine Anfrage, die beim Annehmen ohnehin scheitert
    await assertTeamCapacity(actor.user.id, true);
    await prisma.squadJoinRequest.create({ data: { squadId: id, userId: actor.user.id, kind: "request" } });
    await notifyTeamUsers(await teamLeadIds(id), {
      title: "Neue Beitrittsanfrage",
      body: `${name} möchte „${actor.squad.name}“ beitreten.`,
      url: `/teams/${id}`,
    });
    return NextResponse.json({ status: "requested" });
  } catch (err) {
    return teamErrorResponse(err);
  }
}

/** Eigene Anfrage zurückziehen bzw. eine Einladung ablehnen. */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const actor = await getTeamActor(id);
    await prisma.squadJoinRequest.deleteMany({ where: { squadId: id, userId: actor.user.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return teamErrorResponse(err);
  }
}
