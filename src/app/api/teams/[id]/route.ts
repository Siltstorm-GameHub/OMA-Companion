import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { acceptPendingRequests, getTeamActor, notifyTeamUsers, requireCaptain, teamErrorResponse, TeamError } from "@/lib/teams";
import { normalizeJoinMode, TEAM_DESCRIPTION_MAX, TEAM_NAME_MAX } from "@/lib/teams-shared";

/** Teamdaten ändern (Captain bzw. Mod/Admin). Sichtbarkeit (hidden) nur Mods/Admins. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const actor = await getTeamActor(id);
    requireCaptain(actor);
    const body = await req.json().catch(() => ({}));
    const data: Record<string, unknown> = {};

    if (body.name !== undefined) {
      const name = typeof body.name === "string" ? body.name.trim() : "";
      if (!name) throw new TeamError("Name fehlt");
      if (name.length > TEAM_NAME_MAX) throw new TeamError(`Der Name darf höchstens ${TEAM_NAME_MAX} Zeichen haben`);
      const taken = await prisma.squad.findFirst({ where: { id: { not: id }, name: { equals: name, mode: "insensitive" } }, select: { id: true } });
      if (taken) throw new TeamError("Ein Team mit diesem Namen gibt es schon", 409);
      data.name = name;
    }
    if (body.description !== undefined) data.description = typeof body.description === "string" ? body.description.trim().slice(0, TEAM_DESCRIPTION_MAX) || null : null;
    if (body.game !== undefined) data.game = typeof body.game === "string" ? body.game.trim().slice(0, 80) || null : null;
    if (body.icon !== undefined) data.icon = typeof body.icon === "string" ? body.icon.trim().slice(0, 60) || null : null;
    if (body.joinMode !== undefined) data.joinMode = normalizeJoinMode(body.joinMode);
    // Cover: nur selbst hochgeladene Bilder (Upload-Art "team-cover" im Blob-Store), keine fremden Links
    if (body.coverImageUrl !== undefined) {
      const url = typeof body.coverImageUrl === "string" ? body.coverImageUrl.trim() : "";
      // Ein schon gespeichertes Cover (z. B. früher vom Team gesetzt) darf unverändert bleiben
      const current = url ? (await prisma.squad.findUnique({ where: { id }, select: { coverImageUrl: true } }))?.coverImageUrl : null;
      if (url && url !== current && (url.length > 500 || !/^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i.test(url))) {
        throw new TeamError("Bitte das Cover hier hochladen — fremde Bild-Links gehen nicht");
      }
      data.coverImageUrl = url || null;
    }

    if (body.hidden !== undefined) {
      if (!actor.isModerator) throw new TeamError("Nur Mods können Teams ausblenden", 403);
      data.hidden = body.hidden === true;
    }

    await prisma.squad.update({ where: { id }, data });
    // Wechsel auf „Offen“: wer schon angefragt hat, wird gleich aufgenommen — sonst hingen die Anfragen
    // in einem Team, das gar keine Anfragen mehr braucht (Team-Limit beachten, Rest bleibt liegen)
    if (data.joinMode === "open") await acceptPendingRequests(id, actor.squad.name);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return teamErrorResponse(err);
  }
}

/** Team auflösen (Captain bzw. Mod/Admin). Team-Events bleiben, verlieren aber die Team-Bindung. */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const actor = await getTeamActor(id);
    requireCaptain(actor);
    const members = await prisma.squadMembership.findMany({ where: { squadId: id, userId: { not: actor.user.id } }, select: { userId: true } });
    await prisma.squad.delete({ where: { id } });
    await notifyTeamUsers(members.map(m => m.userId), {
      title: "Team aufgelöst",
      body: `Das Team „${actor.squad.name}“ wurde aufgelöst.`,
      url: "/teams",
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return teamErrorResponse(err);
  }
}
