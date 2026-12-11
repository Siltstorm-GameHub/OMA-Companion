import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, hasMinRole } from "@/lib/roles";
import { deleteRoadmapNews, updateRoadmapNews } from "@/lib/roadmap-news";

async function requireTeam() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  if (!hasMinRole(user.role, "moderator")) return NextResponse.json({ error: "Nur für das Team" }, { status: 403 });
  return null;
}

/** Team: Neuigkeit bearbeiten */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireTeam();
  if (denied) return denied;
  const { id } = await params;
  const result = await updateRoadmapNews(id, await req.json().catch(() => ({})));
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json(result);
}

/** Team: Neuigkeit löschen */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireTeam();
  if (denied) return denied;
  const { id } = await params;
  return NextResponse.json(await deleteRoadmapNews(id));
}
