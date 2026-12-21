import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, hasMinRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { addTeamMember, teamErrorResponse, TeamError } from "@/lib/teams";
import { normalizeTeamRole } from "@/lib/teams-shared";

// Roster-Pflege im Admin-Bereich (Moderatoren/Admins). Captains verwalten ihr Team über /api/teams/[id]/….

async function requireModerator() {
  const user = await getSessionUser();
  if (!user) throw new TeamError("Nicht angemeldet", 401);
  if (!hasMinRole(user.role, "moderator")) throw new TeamError("Keine Berechtigung", 403);
  return user;
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: squadId } = await params;
    await requireModerator();
    const { userId, role } = await req.json();
    if (!userId) throw new TeamError("userId fehlt");
    const membership = await addTeamMember(squadId, userId, { self: false, role: normalizeTeamRole(role) });
    return NextResponse.json(membership, { status: 201 });
  } catch (err) {
    return teamErrorResponse(err);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: squadId } = await params;
    await requireModerator();
    const { userId, role } = await req.json();
    if (!userId) throw new TeamError("userId fehlt");
    const membership = await prisma.squadMembership.update({
      where: { squadId_userId: { squadId, userId } },
      data: { role: normalizeTeamRole(role) },
    });
    return NextResponse.json(membership);
  } catch (err) {
    return teamErrorResponse(err);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: squadId } = await params;
    await requireModerator();
    const { userId } = await req.json();
    if (!userId) throw new TeamError("userId fehlt");
    await prisma.squadMembership.deleteMany({ where: { squadId, userId } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return teamErrorResponse(err);
  }
}
