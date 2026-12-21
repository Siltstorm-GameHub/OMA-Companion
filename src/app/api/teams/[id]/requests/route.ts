import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { addTeamMember, getTeamActor, notifyTeamUsers, requireLead, teamErrorResponse, TeamError } from "@/lib/teams";

/** Beitrittsanfrage annehmen oder ablehnen (Captain/Co-Captain). body: { userId, action: "accept" | "decline" } */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const actor = await getTeamActor(id);
    requireLead(actor);
    const { userId, action } = await req.json().catch(() => ({}));
    if (typeof userId !== "string" || !userId) throw new TeamError("userId fehlt");
    const request = await prisma.squadJoinRequest.findUnique({ where: { squadId_userId: { squadId: id, userId } } });
    if (!request || request.kind !== "request") throw new TeamError("Keine offene Anfrage", 404);

    if (action === "accept") {
      await addTeamMember(id, userId, { self: false });
      await notifyTeamUsers([userId], { title: "Anfrage angenommen", body: `Du bist jetzt Mitglied von „${actor.squad.name}“.`, url: `/teams/${id}` });
      return NextResponse.json({ status: "joined" });
    }
    if (action === "decline") {
      await prisma.squadJoinRequest.delete({ where: { id: request.id } });
      await notifyTeamUsers([userId], { title: "Anfrage abgelehnt", body: `Deine Anfrage bei „${actor.squad.name}“ wurde abgelehnt.`, url: "/teams" });
      return NextResponse.json({ status: "declined" });
    }
    throw new TeamError("Unbekannte Aktion");
  } catch (err) {
    return teamErrorResponse(err);
  }
}
