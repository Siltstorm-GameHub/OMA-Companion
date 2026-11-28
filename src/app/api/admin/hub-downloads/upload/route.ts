import { NextRequest, NextResponse } from "next/server";
import { issueSignedToken } from "@vercel/blob";
import { handleUploadPresigned, type HandleUploadPresignedBody } from "@vercel/blob/client";
import { getSessionUser, hasMinRole } from "@/lib/roles";
import { isStaleClientRequest, resolveStoreId, resolveWebhookPublicKey } from "@/lib/blob-store";
import { HUB_DOWNLOAD_ALLOWED_TYPES, HUB_DOWNLOAD_MAX_BYTES, HUB_DOWNLOAD_PREFIX } from "@/lib/hub-downloads";

/**
 * Direct-to-Blob-Upload für OMA-Hub-Downloads über eine **vorab signierte URL**: der Browser lädt
 * die Datei direkt zu Vercel Blob (Setup-Dateien sprengen sonst das Body-Limit von Vercel
 * Functions), diese Route signiert nur die Upload-URL.
 *
 * Bewusst nicht handleUpload/upload(): die klassischen Client-Tokens werden mit einem
 * BLOB_READ_WRITE_TOKEN signiert — unser Store ist aber nur per OIDC verbunden, ein solches
 * Token gibt es nicht ("Failed to retrieve the client token"). issueSignedToken läuft dagegen
 * über OIDC, genau wie put() in /api/upload.
 *
 * Größe und Typ erzwingt Vercel Blob anhand der Signatur, nicht diese Route — ein manipulierter
 * Client kommt also nicht darum herum. Der Datensatz (HubDownload) entsteht erst danach über
 * POST /api/admin/hub-downloads.
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  if (!hasMinRole(user.role, "moderator")) return NextResponse.json({ error: "Keine Berechtigung" }, { status: 403 });

  const body = (await req.json().catch(() => null)) as HandleUploadPresignedBody | null;
  if (!body) return NextResponse.json({ error: "Ungültiger Request-Body" }, { status: 400 });
  if (isStaleClientRequest(body)) {
    console.warn("[hub-downloads upload] Alte Seitenversion im Browser (generate-client-token) — Seite neu laden");
    return NextResponse.json({ error: "Veraltete Seitenversion — bitte die Seite neu laden (Strg+F5)" }, { status: 409 });
  }

  const storeId = resolveStoreId();
  try {
    const result = await handleUploadPresigned({
      body,
      request: req,
      webhookPublicKey: resolveWebhookPublicKey(),
      getSignedToken: async (pathname) => {
        // Fester Ordner und kein "..": `pathname` kommt vom Client
        if (!pathname.startsWith(HUB_DOWNLOAD_PREFIX) || pathname.includes("..")) {
          throw new Error("Ungültiger Zielpfad");
        }
        const token = await issueSignedToken({
          pathname,
          operations: ["put"],
          allowedContentTypes: HUB_DOWNLOAD_ALLOWED_TYPES,
          maximumSizeInBytes: HUB_DOWNLOAD_MAX_BYTES,
          validUntil: Date.now() + 60 * 60 * 1000,
          ...(storeId ? { storeId } : {}),
        });
        return {
          token,
          urlOptions: {
            allowedContentTypes: HUB_DOWNLOAD_ALLOWED_TYPES,
            maximumSizeInBytes: HUB_DOWNLOAD_MAX_BYTES,
            addRandomSuffix: false,
          },
        };
      },
    });
    return NextResponse.json(result);
  } catch (err) {
    console.error("[hub-downloads upload]", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Upload-URL konnte nicht erstellt werden" }, { status: 400 });
  }
}
