import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { issueSignedToken, presignUrl, parseStoreIdFromDelegationToken } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { getStudioUser } from "@/lib/studio/auth";
import { resolveStoreId } from "@/lib/blob-store";
import {
  STUDIO_CLIP_KINDS, STUDIO_CLIP_MAX_PENDING, STUDIO_CLIP_MAX_PER_DAY, isStudioClipKind, studioClipPath,
} from "@/lib/studio/clips";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * POST /api/studio/clips/upload-url — vorab signierte Upload-Adresse für Video oder Vorschaubild.
 * Die Datei geht von der App direkt zu Vercel Blob (Videos sprengen sonst das Body-Limit der Functions).
 * Pfad, Dateityp und Höchstgröße stecken in der Signatur — Vercel Blob erzwingt sie selbst.
 */
export async function POST(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });

  const body = (await req.json().catch(() => null)) as { kind?: unknown; sizeBytes?: unknown } | null;
  if (!body || !isStudioClipKind(body.kind)) return NextResponse.json({ error: "Ungültige Anfrage" }, { status: 400, headers: NO_STORE });
  const kind = STUDIO_CLIP_KINDS[body.kind];
  const size = Number(body.sizeBytes);
  if (!Number.isFinite(size) || size < 1) return NextResponse.json({ error: "Ungültige Dateigröße" }, { status: 400, headers: NO_STORE });
  if (size > kind.maxBytes) {
    return NextResponse.json({ error: `Die Datei ist zu groß (höchstens ${Math.round(kind.maxBytes / 1_000_000)} MB).` }, { status: 413, headers: NO_STORE });
  }

  // Grenzen schon vor dem Upload prüfen, damit niemand umsonst hochlädt
  const [pending, today] = await Promise.all([
    prisma.studioClip.count({ where: { userId: user.id, status: "pending" } }),
    prisma.studioClip.count({ where: { userId: user.id, createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } } }),
  ]);
  if (pending >= STUDIO_CLIP_MAX_PENDING) {
    return NextResponse.json({ error: `Du hast schon ${pending} Clips, die noch geprüft werden. Bitte warte auf die Freigabe.` }, { status: 429, headers: NO_STORE });
  }
  if (today >= STUDIO_CLIP_MAX_PER_DAY) {
    return NextResponse.json({ error: "Für heute hast du genug Clips eingereicht – morgen geht es weiter." }, { status: 429, headers: NO_STORE });
  }

  const pathname = studioClipPath(user.id, body.kind, randomBytes(12).toString("base64url"));
  const storeId = resolveStoreId();
  try {
    const token = await issueSignedToken({
      pathname,
      operations: ["put"],
      allowedContentTypes: [kind.contentType],
      maximumSizeInBytes: kind.maxBytes,
      validUntil: Date.now() + 30 * 60 * 1000,
      ...(storeId ? { storeId } : {}),
    });
    const { presignedUrl } = await presignUrl(token, {
      operation: "put",
      access: "public",
      pathname,
      allowedContentTypes: [kind.contentType],
      maximumSizeInBytes: kind.maxBytes,
      addRandomSuffix: false,
    });
    // Kopfzeilen wie im Blob-SDK (uploadPresigned) — die App schickt sie beim PUT mit
    const headers: Record<string, string> = {
      "x-api-version": "12",
      "x-vercel-blob-access": "public",
      "x-content-type": kind.contentType,
      "x-content-length": String(size),
    };
    const blobStoreId = parseStoreIdFromDelegationToken(token.delegationToken);
    if (blobStoreId) headers["x-vercel-blob-store-id"] = blobStoreId;
    return NextResponse.json({ uploadUrl: presignedUrl, method: "PUT", headers, pathname }, { headers: NO_STORE });
  } catch (err) {
    console.error("[studio/clips/upload-url]", err);
    return NextResponse.json({ error: "Upload-Adresse konnte nicht erstellt werden" }, { status: 503, headers: NO_STORE });
  }
}
