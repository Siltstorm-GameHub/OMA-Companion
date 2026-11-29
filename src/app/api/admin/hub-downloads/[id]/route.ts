import { NextRequest, NextResponse } from "next/server";
import { del } from "@vercel/blob";
import { z } from "zod";
import { getSessionUser, hasMinRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { resolveStoreId } from "@/lib/blob-store";
import { checkVariantParent } from "@/lib/hub-downloads-server";
import { HUB_DOWNLOAD_CATEGORIES, isOwnHubBlobUrl } from "@/lib/hub-downloads";

const categoryKeys = HUB_DOWNLOAD_CATEGORIES.map((c) => c.key) as [string, ...string[]];

const patchSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(1000).nullish(),
  category: z.enum(categoryKeys).optional(),
  version: z.string().trim().max(40).nullish(),
  published: z.boolean().optional(),
  sortOrder: z.number().int().min(-10000).max(10000).optional(),
  imageWidth: z.number().int().positive().max(100_000).nullish(),
  imageHeight: z.number().int().positive().max(100_000).nullish(),
  /** null = Icon entfernen */
  iconUrl: z.string().url().nullish(),
  /** Als weiteres Format an ein Motiv hängen; null = wieder eigenes Motiv */
  variantOfId: z.string().min(1).max(64).nullish(),
});

async function guard() {
  const user = await getSessionUser();
  return user && hasMinRole(user.role, "moderator") ? user : null;
}

/** Blob-Dateien löschen; ein Fehler hier soll die eigentliche Änderung nicht verhindern. */
async function deleteBlobs(urls: (string | null | undefined)[]) {
  const list = urls.filter((u): u is string => !!u);
  if (list.length === 0) return;
  try {
    const storeId = resolveStoreId();
    await del(list, storeId ? { storeId } : undefined);
  } catch (err) {
    console.error("[hub-downloads] Blob konnte nicht gelöscht werden", err);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await guard())) return NextResponse.json({ error: "Keine Berechtigung" }, { status: 403 });
  const { id } = await params;
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Ungültige Angaben" }, { status: 400 });
  const d = parsed.data;
  if (d.iconUrl && !isOwnHubBlobUrl(d.iconUrl)) return NextResponse.json({ error: "Ungültige Icon-URL" }, { status: 400 });

  // Format eines Motivs: übernimmt dessen Kategorie
  let category = d.category;
  if (d.variantOfId) {
    const self = await prisma.hubDownload.findUnique({ where: { id }, select: { mimeType: true } });
    if (!self) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });
    if (!self.mimeType.startsWith("image/")) return NextResponse.json({ error: "Formate gibt es nur für Bilder" }, { status: 400 });
    const parent = await checkVariantParent(d.variantOfId, id);
    if ("error" in parent) return NextResponse.json({ error: parent.error }, { status: 400 });
    category = parent.category;
  }

  const before = d.iconUrl !== undefined ? await prisma.hubDownload.findUnique({ where: { id }, select: { iconUrl: true } }) : null;

  const item = await prisma.hubDownload
    .update({
      where: { id },
      data: {
        ...(d.title !== undefined && { title: d.title }),
        ...(d.description !== undefined && { description: d.description || null }),
        ...(category !== undefined && { category }),
        ...(d.variantOfId !== undefined && { variantOfId: d.variantOfId || null }),
        ...(d.version !== undefined && { version: d.version || null }),
        ...(d.published !== undefined && { published: d.published }),
        ...(d.sortOrder !== undefined && { sortOrder: d.sortOrder }),
        ...(d.imageWidth !== undefined && { imageWidth: d.imageWidth }),
        ...(d.imageHeight !== undefined && { imageHeight: d.imageHeight }),
        ...(d.iconUrl !== undefined && { iconUrl: d.iconUrl || null }),
      },
    })
    .catch(() => null);
  if (!item) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });

  // Formate eines Motivs wandern mit, wenn das Motiv die Kategorie wechselt
  if (d.category !== undefined && !item.variantOfId) {
    await prisma.hubDownload.updateMany({ where: { variantOfId: id }, data: { category: item.category } });
  }

  // Altes Icon aufräumen, wenn es ersetzt oder entfernt wurde
  if (before?.iconUrl && before.iconUrl !== item.iconUrl) await deleteBlobs([before.iconUrl]);
  return NextResponse.json(item);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await guard())) return NextResponse.json({ error: "Keine Berechtigung" }, { status: 403 });
  const { id } = await params;
  const item = await prisma.hubDownload.findUnique({ where: { id }, include: { variants: { select: { fileUrl: true, iconUrl: true } } } });
  if (!item) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });

  // Die weiteren Formate eines Motivs löscht die Datenbank mit (onDelete: Cascade)
  await prisma.hubDownload.delete({ where: { id } });
  // Dateien und Icons im Blob-Speicher mit entfernen
  await deleteBlobs([item.fileUrl, item.iconUrl, ...item.variants.flatMap((v) => [v.fileUrl, v.iconUrl])]);
  return NextResponse.json({ ok: true });
}
