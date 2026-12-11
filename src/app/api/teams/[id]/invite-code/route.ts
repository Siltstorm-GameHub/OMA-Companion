import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getTeamActor, newInviteCode, requireLead, teamErrorResponse } from "@/lib/teams";

/** Einladungslink erzeugen/erneuern ({ enabled: true }) oder abschalten ({ enabled: false }). Captain/Co-Captain. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const actor = await getTeamActor(id);
    requireLead(actor);
    const { enabled } = await req.json().catch(() => ({ enabled: true }));
    const inviteCode = enabled === false ? null : await newInviteCode();
    await prisma.squad.update({ where: { id }, data: { inviteCode } });
    return NextResponse.json({ inviteCode });
  } catch (err) {
    return teamErrorResponse(err);
  }
}
