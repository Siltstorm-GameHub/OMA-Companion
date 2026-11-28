import { NextRequest, NextResponse } from "next/server";
import { issueSignedToken } from "@vercel/blob";
import { handleUploadPresigned, type HandleUploadPresignedBody } from "@vercel/blob/client";
import { getSessionUser } from "@/lib/roles";
import { canWorkCommunityJobs } from "@/lib/community-job-access";
import { isStaleClientRequest, resolveStoreId, resolveWebhookPublicKey } from "@/lib/blob-store";
import { CLIP_MAX_BYTES, CLIP_ALLOWED_TYPES, CLIP_UPLOAD_PREFIX } from "@/lib/upload-limits";

/**
 * Direct-to-Blob-Upload für Fotograf-Video-Clips: die Datei geht vom Browser
 * direkt zu Vercel Blob statt durch diese Funktion — Video-Dateien sprengen
 * sonst schnell das Body-Limit von Vercel Functions. Diese Route signiert nur
 * eine kurzlebige Upload-URL; Größen-/Typ-Grenze (CLIP_MAX_BYTES/-TYPES)
 * erzwingt Vercel Blob selbst anhand der Signatur, nicht diese Route — ein
 * manipulierter Client kann die Grenze also nicht umgehen.
 *
 * Vorab signierte URL (issueSignedToken über OIDC) statt handleUpload: die klassischen
 * Client-Tokens brauchen einen BLOB_READ_WRITE_TOKEN, unser Store ist aber nur per OIDC
 * verbunden — siehe /api/admin/hub-downloads/upload.
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as HandleUploadPresignedBody | null;
  if (!body) return NextResponse.json({ error: "Ungültiger Request-Body" }, { status: 400 });
  if (isStaleClientRequest(body)) {
    console.warn("[clip-upload] Alte Seitenversion im Browser (generate-client-token) — Seite neu laden");
    return NextResponse.json({ error: "Veraltete Seitenversion — bitte die Seite neu laden (Strg+F5)" }, { status: 409 });
  }

  const storeId = resolveStoreId();
  const allowedContentTypes = [...CLIP_ALLOWED_TYPES];
  try {
    const result = await handleUploadPresigned({
      body,
      request: req,
      webhookPublicKey: resolveWebhookPublicKey(),
      getSignedToken: async (pathname) => {
        if (!(await canWorkCommunityJobs(user.id))) {
          throw new Error("Community-Jobs sind für dein Konto nicht verfügbar");
        }
        // Fester Ziel-Ordner statt frei wählbarem Pfad — sonst wäre `pathname`
        // ein Path-Traversal-Vektor (siehe gleiche Überlegung in /api/upload).
        if (!pathname.startsWith(CLIP_UPLOAD_PREFIX) || pathname.includes("..")) {
          throw new Error("Ungültiger Zielpfad");
        }
        const token = await issueSignedToken({
          pathname,
          operations: ["put"],
          allowedContentTypes,
          maximumSizeInBytes: CLIP_MAX_BYTES,
          validUntil: Date.now() + 60 * 60 * 1000,
          ...(storeId ? { storeId } : {}),
        });
        return {
          token,
          urlOptions: { allowedContentTypes, maximumSizeInBytes: CLIP_MAX_BYTES, addRandomSuffix: false },
        };
      },
    });
    return NextResponse.json(result);
  } catch (err) {
    console.error("[clip-upload]", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Upload-URL konnte nicht erstellt werden" }, { status: 400 });
  }
}
