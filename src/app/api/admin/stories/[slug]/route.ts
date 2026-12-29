import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasMinRole } from "@/lib/roles";
import { del } from "@vercel/blob";
import { resolveStoreId } from "@/lib/blob-store";
import { parseEdits, parseStorySlug, sanitizeEdits, storyImages } from "@/lib/stories/types";

/** Admins: Folien einer OMA Story anpassen und veröffentlichen. Body: { edits?: StoryEdits, published?: boolean } */
export async function PATCH(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const user = await getSessionUser();
  if (!user || !hasMinRole(user.role, "admin")) return NextResponse.json({ error: "Keine Berechtigung" }, { status: 403 });
  const { slug } = await params;
  if (!parseStorySlug(slug)) return NextResponse.json({ error: "Story nicht gefunden" }, { status: 404 });

  const body = (await req.json().catch(() => null)) as { edits?: unknown; published?: unknown } | null;
  const data: { editsJson?: string; publishedAt?: Date | null } = {};
  const edits = body?.edits && typeof body.edits === "object" ? sanitizeEdits(body.edits) : null;
  if (edits) data.editsJson = JSON.stringify(edits);
  if (typeof body?.published === "boolean") data.publishedAt = body.published ? new Date() : null;
  if (Object.keys(data).length === 0) return NextResponse.json({ error: "Nichts zu ändern" }, { status: 400 });

  const before = edits ? await prisma.communityStory.findUnique({ where: { slug }, select: { editsJson: true } }) : null;
  await prisma.communityStory.upsert({ where: { slug }, create: { slug, ...data }, update: data });
  // Ersetzte und entfernte Bilder aus dem Speicher löschen (Fehlschlag ist unkritisch)
  const kept = new Set(edits ? storyImages(edits) : []);
  const unused = edits ? storyImages(parseEdits(before?.editsJson)).filter(u => !kept.has(u)) : [];
  if (unused.length > 0) {
    const storeId = resolveStoreId();
    await del(unused, storeId ? { storeId } : undefined).catch(err => console.warn("[stories] Bild nicht gelöscht:", err));
  }
  return NextResponse.json({ ok: true });
}
