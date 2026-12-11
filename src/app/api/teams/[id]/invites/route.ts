import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { addTeamMember, assertTeamCapacity, displayName, getTeamActor, notifyTeamUsers, requireLead, teamErrorResponse, TeamError } from "@/lib/teams";

/** User einladen (Captain/Co-Captain). Hat er selbst schon angefragt, wird er gleich aufgenommen. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const actor = await getTeamActor(id);
    requireLead(actor);
    const { userId } = await req.json().catch(() => ({}));
    if (typeof userId !== "string" || !userId) throw new TeamError("userId fehlt");
    const target = await prisma.user.findFirst({ where: { id: userId, deletedAt: null }, select: { id: true } });
    if (!target) throw new TeamError("User nicht gefunden", 404);
    const member = await prisma.squadMembership.findUnique({ where: { squadId_userId: { squadId: id, userId } } });
    if (member) throw new TeamError("Schon Mitglied", 409);

    const pending = await prisma.squadJoinRequest.findUnique({ where: { squadId_userId: { squadId: id, userId } } });
    if (pending?.kind === "request") {
      await addTeamMember(id, userId, { self: false });
      await notifyTeamUsers([userId], { title: "Willkommen im Team", body: `Du bist jetzt Mitglied von „${actor.squad.name}“.`, url: `/teams/${id}` });
      return NextResponse.json({ status: "joined" });
    }
    if (pending) return NextResponse.json({ status: "invited" });

    await assertTeamCapacity(userId, false);
    await prisma.squadJoinRequest.create({ data: { squadId: id, userId, kind: "invite", invitedById: actor.user.id } });
    await notifyTeamUsers([userId], {
      title: "Team-Einladung",
      body: `${displayName(actor.user)} lädt dich in das Team „${actor.squad.name}“ ein.`,
      url: `/teams/${id}`,
    });
    return NextResponse.json({ status: "invited" }, { status: 201 });
  } catch (err) {
    return teamErrorResponse(err);
  }
}

/** Einladung zurückziehen (Captain/Co-Captain). */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const actor = await getTeamActor(id);
    requireLead(actor);
    const { userId } = await req.json().catch(() => ({}));
    if (typeof userId !== "string" || !userId) throw new TeamError("userId fehlt");
    await prisma.squadJoinRequest.deleteMany({ where: { squadId: id, userId, kind: "invite" } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return teamErrorResponse(err);
  }
}
