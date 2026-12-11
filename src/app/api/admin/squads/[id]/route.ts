import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { normalizeJoinMode } from "@/lib/teams-shared";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireRole("moderator");
  const squad = await prisma.squad.findUnique({
    where: { id },
    include: {
      memberships: {
        orderBy: [{ role: "asc" }, { joinedAt: "asc" }],
        include: { user: { select: { id: true, name: true, username: true, image: true } } },
      },
    },
  });
  if (!squad) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });
  return NextResponse.json(squad);
}

// Admin-Bearbeitung inkl. Cover und Sichtbarkeit — Captains ändern Name, Spiel, Beschreibung, Icon und
// Beitrittsmodus selbst über /api/teams/[id].
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await requireRole("admin");
  const { id } = await params;
  const body = await req.json();
  const { name, game, description, icon, color, coverImageUrl, hidden, joinMode } = body;

  const squad = await prisma.squad.update({
    where: { id },
    data: {
      ...(name !== undefined && { name: name.trim() }),
      ...(game !== undefined && { game: game?.trim() || null }),
      ...(description !== undefined && { description: description?.trim() || null }),
      ...(icon !== undefined && { icon: icon || null }),
      ...(color !== undefined && { color: color || null }),
      ...(coverImageUrl !== undefined && { coverImageUrl: coverImageUrl || null }),
      ...(hidden !== undefined && { hidden }),
      ...(joinMode !== undefined && { joinMode: normalizeJoinMode(joinMode) }),
    },
  });
  return NextResponse.json(squad);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await requireRole("admin");
  const { id } = await params;
  await prisma.squad.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
