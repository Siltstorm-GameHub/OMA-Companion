import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/roles";
import { assertTeamCapacity, teamErrorResponse, TeamError } from "@/lib/teams";
import { normalizeJoinMode, TEAM_DESCRIPTION_MAX, TEAM_NAME_MAX } from "@/lib/teams-shared";

/** Team gründen — jeder eingeloggte User; der Gründer wird Captain. */
export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) throw new TeamError("Nicht angemeldet", 401);
    const body = await req.json().catch(() => ({}));
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) throw new TeamError("Name fehlt");
    if (name.length > TEAM_NAME_MAX) throw new TeamError(`Der Name darf höchstens ${TEAM_NAME_MAX} Zeichen haben`);
    const description = typeof body.description === "string" ? body.description.trim().slice(0, TEAM_DESCRIPTION_MAX) || null : null;
    const game = typeof body.game === "string" ? body.game.trim().slice(0, 80) || null : null;
    const icon = typeof body.icon === "string" ? body.icon.trim().slice(0, 60) || null : null;

    const taken = await prisma.squad.findFirst({ where: { name: { equals: name, mode: "insensitive" } }, select: { id: true } });
    if (taken) throw new TeamError("Ein Team mit diesem Namen gibt es schon", 409);
    await assertTeamCapacity(user.id, true);

    const squad = await prisma.squad.create({
      data: {
        name, description, game, icon,
        joinMode: normalizeJoinMode(body.joinMode),
        createdById: user.id,
        memberships: { create: { userId: user.id, role: "captain" } },
      },
      select: { id: true },
    });
    return NextResponse.json(squad, { status: 201 });
  } catch (err) {
    return teamErrorResponse(err);
  }
}
