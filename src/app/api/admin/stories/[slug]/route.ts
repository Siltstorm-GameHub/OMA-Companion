import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasMinRole } from "@/lib/roles";
import { parseStorySlug, sanitizeEdits } from "@/lib/stories/types";

/** Admins: Folien einer OMA Story anpassen und veröffentlichen. Body: { edits?: StoryEdits, published?: boolean } */
export async function PATCH(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const user = await getSessionUser();
  if (!user || !hasMinRole(user.role, "admin")) return NextResponse.json({ error: "Keine Berechtigung" }, { status: 403 });
  const { slug } = await params;
  if (!parseStorySlug(slug)) return NextResponse.json({ error: "Story nicht gefunden" }, { status: 404 });

  const body = (await req.json().catch(() => null)) as { edits?: unknown; published?: unknown } | null;
  const data: { editsJson?: string; publishedAt?: Date | null } = {};
  if (body?.edits && typeof body.edits === "object") data.editsJson = JSON.stringify(sanitizeEdits(body.edits));
  if (typeof body?.published === "boolean") data.publishedAt = body.published ? new Date() : null;
  if (Object.keys(data).length === 0) return NextResponse.json({ error: "Nichts zu ändern" }, { status: 400 });

  await prisma.communityStory.upsert({ where: { slug }, create: { slug, ...data }, update: data });
  return NextResponse.json({ ok: true });
}
