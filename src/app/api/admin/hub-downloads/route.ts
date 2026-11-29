import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser, hasMinRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { checkVariantParent } from "@/lib/hub-downloads-server";
import { HUB_DOWNLOAD_CATEGORIES, HUB_DOWNLOAD_MAX_BYTES, isOwnHubBlobUrl } from "@/lib/hub-downloads";

const categoryKeys = HUB_DOWNLOAD_CATEGORIES.map((c) => c.key) as [string, ...string[]];

const createSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000).nullish(),
  category: z.enum(categoryKeys),
  version: z.string().trim().max(40).nullish(),
  fileUrl: z.string().url(),
  fileName: z.string().trim().min(1).max(200),
  fileSize: z.number().int().nonnegative().max(HUB_DOWNLOAD_MAX_BYTES),
  mimeType: z.string().trim().min(1).max(120),
  imageWidth: z.number().int().positive().max(100_000).nullish(),
  imageHeight: z.number().int().positive().max(100_000).nullish(),
  iconUrl: z.string().url().nullish(),
  /** Weiteres Format eines bestehenden Motivs */
  variantOfId: z.string().min(1).max(64).nullish(),
  published: z.boolean().optional(),
});

async function guard() {
  const user = await getSessionUser();
  return user && hasMinRole(user.role, "moderator") ? user : null;
}

export async function GET() {
  if (!(await guard())) return NextResponse.json({ error: "Keine Berechtigung" }, { status: 403 });
  const items = await prisma.hubDownload.findMany({
    orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { createdAt: "desc" }],
  });
  return NextResponse.json(items);
}

export async function POST(req: NextRequest) {
  const user = await guard();
  if (!user) return NextResponse.json({ error: "Keine Berechtigung" }, { status: 403 });

  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Ungültige Angaben" }, { status: 400 });
  const d = parsed.data;
  if (!isOwnHubBlobUrl(d.fileUrl) || (d.iconUrl && !isOwnHubBlobUrl(d.iconUrl))) return NextResponse.json({ error: "Ungültige Datei-URL" }, { status: 400 });

  let category = d.category;
  if (d.variantOfId) {
    if (!d.mimeType.startsWith("image/")) return NextResponse.json({ error: "Formate gibt es nur für Bilder" }, { status: 400 });
    const parent = await checkVariantParent(d.variantOfId);
    if ("error" in parent) return NextResponse.json({ error: parent.error }, { status: 400 });
    category = parent.category;
  }

  const item = await prisma.hubDownload.create({
    data: {
      title: d.title,
      description: d.description || null,
      category,
      variantOfId: d.variantOfId || null,
      version: d.version || null,
      fileUrl: d.fileUrl,
      fileName: d.fileName,
      fileSize: d.fileSize,
      mimeType: d.mimeType,
      imageWidth: d.imageWidth ?? null,
      imageHeight: d.imageHeight ?? null,
      iconUrl: d.iconUrl || null,
      published: d.published ?? true,
      createdById: user.id,
    },
  });
  return NextResponse.json(item);
}
