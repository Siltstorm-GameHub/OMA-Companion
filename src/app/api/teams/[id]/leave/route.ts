import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { displayName, getTeamActor, notifyTeamUsers, teamErrorResponse, teamLeadIds, TeamError } from "@/lib/teams";

/** Team verlassen. Der Captain muss vorher übergeben — außer er ist allein, dann löst sich das Team auf. */
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const actor = await getTeamActor(id);
    if (!actor.role) throw new TeamError("Du bist nicht in diesem Team", 409);

    if (actor.role === "captain") {
      const otherCaptains = await prisma.squadMembership.count({ where: { squadId: id, role: "captain", userId: { not: actor.user.id } } });
      const others = await prisma.squadMembership.count({ where: { squadId: id, userId: { not: actor.user.id } } });
      if (others === 0) {
        await prisma.squad.delete({ where: { id } });
        return NextResponse.json({ status: "dissolved" });
      }
      if (otherCaptains === 0) throw new TeamError("Übergib erst die Captain-Rolle an ein anderes Mitglied", 409);
    }

    await prisma.squadMembership.delete({ where: { squadId_userId: { squadId: id, userId: actor.user.id } } });
    await notifyTeamUsers((await teamLeadIds(id)).filter(u => u !== actor.user.id), {
      title: "Mitglied ausgetreten",
      body: `${displayName(actor.user)} hat „${actor.squad.name}“ verlassen.`,
      url: `/teams/${id}`,
    });
    return NextResponse.json({ status: "left" });
  } catch (err) {
    return teamErrorResponse(err);
  }
}
