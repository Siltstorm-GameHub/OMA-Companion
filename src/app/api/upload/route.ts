import { NextRequest, NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { randomUUID } from "crypto";
import { getSessionUser } from "@/lib/roles";
import sharp from "sharp";
import { resolveStoreId } from "@/lib/blob-store";
import { getStudioUser } from "@/lib/studio/auth";
import { prisma } from "@/lib/prisma";

/**
 * Bild-Upload nach Vercel Blob.
 *
 * Erwartet multipart/form-data mit den Feldern:
 *   file  — die Bilddatei
 *   kind  — "event-cover" | "battle-card-avatar" | "tactic-card-art" | "community-job-asset"
 *
 * Antwort: { url: string }
 *
 * Authentifizierung gegen den Blob-Store — der SDK kennt zwei Wege und prüft
 * sie in dieser Reihenfolge (siehe getBlobCredentials im SDK):
 *
 *   1. OIDC: VERCEL_OIDC_TOKEN + Store-ID. Das ist der Weg neuerer Stores;
 *      Vercel injiziert das OIDC-Token auf Deployments automatisch.
 *   2. Statisches Schreib-Token: BLOB_READ_WRITE_TOKEN. Älterer Weg.
 *
 * Beide werden unterstützt, weil sonst je nach Alter des Stores gar nichts geht.
 */

/**
 * Prüft nur das, was sich vorab zuverlässig prüfen lässt: ob ein gesetztes
 * BLOB_READ_WRITE_TOKEN überhaupt wie ein Blob-Token aussieht.
 *
 * Das ist kein Selbstzweck — Vercel legt neben dem Store mehrere Variablen mit
 * ähnlichem Namen an, darunter einen WEBHOOK_PUBLIC_KEY und eine STORE_ID.
 * Trägt man eine davon versehentlich als Schreib-Token ein, nähme der SDK sie
 * anstandslos an und scheiterte erst beim Upload mit einer nichtssagenden
 * Meldung.
 *
 * Bewusst NICHT geprüft wird der OIDC-Weg: `getVercelOidcToken` aus @vercel/oidc
 * beschafft bzw. erneuert den Token dynamisch und liest nicht bloss
 * process.env.VERCEL_OIDC_TOKEN. Eine Vorab-Prüfung auf diese Variable war zu
 * streng und blockierte in der Produktion einen Weg, der funktioniert hätte —
 * die Route antwortete dort mit 503, obwohl der Store erreichbar war. Ob die
 * Zugangsdaten tragen, entscheidet jetzt der SDK; sein Fehler wird unten
 * übersetzt.
 */
function checkBlobToken(): { ok: true } | { ok: false; reason: string } {
  const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();

  if (token && !token.startsWith("vercel_blob_")) {
    return {
      ok: false,
      reason:
        "BLOB_READ_WRITE_TOKEN ist gesetzt, hat aber nicht das Format eines Blob-Tokens " +
        "(erwartet: beginnt mit 'vercel_blob_'). Vermutlich wurde der WEBHOOK_PUBLIC_KEY " +
        "oder die STORE_ID eingetragen — beide taugen nicht zur Authentifizierung.",
    };
  }
  return { ok: true };
}

/** Was hochgeladen werden darf, und wer. Bewusst eine Whitelist: `kind` landet
 *  im Blob-Pfad, ein freier String wäre ein Path-Traversal-Vektor. */
const KINDS = {
  "event-cover":         { minRole: "moderator", maxBytes: 4_000_000 },
  "team-cover":          { minRole: "user",      maxBytes: 4_000_000 }, // nur Captains/Co-Captains (Prüfung unten), Mods immer
  "battle-card-avatar":  { minRole: "admin",     maxBytes: 8_000_000 },
  "tactic-card-art":     { minRole: "admin",     maxBytes: 8_000_000 },
  "match-proof":         { minRole: "user",      maxBytes: 4_000_000 }, // Ergebnis-Nachweis (Screenshots) für Match-Meldungen
  "registration-proof":  { minRole: "user",      maxBytes: 4_000_000 }, // Nachweis zur Anmeldung (lib/registration-requests.ts)
  "feedback-shot":       { minRole: "user",      maxBytes: 6_000_000 }, // Screenshots zu Feedback auf /funktionen
  "story-image":         { minRole: "admin",     maxBytes: 4_000_000 }, // Eigene Bilder in OMA Stories (Admin → OMA Stories)
  "community-job-asset": { minRole: "user",      maxBytes: 6_000_000 }, // Fotograf-Uploads (Clips-Standbild/Collage/Screenshot/Banner/Grafik)
} as const;

type Kind = keyof typeof KINDS;

const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];

const ROLE_ORDER = ["user", "moderator", "admin"];

export async function POST(req: NextRequest) {
  const credentials = checkBlobToken();
  if (!credentials.ok) {
    return NextResponse.json({ error: credentials.reason }, { status: 503 });
  }

  const sessionUser = await getSessionUser();

  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Ungültiger Request-Body" }, { status: 400 });

  const kind = String(form.get("kind") ?? "");
  // Die verbundene Desktop-App (Geräte-Schlüssel) darf nur Nachweis-Screenshots für Match-Meldungen hochladen
  const user = sessionUser ?? (kind === "match-proof" ? await getStudioUser(req) : null);
  if (!user) return NextResponse.json({ error: "Nicht autorisiert" }, { status: 401 });
  if (!(kind in KINDS)) {
    return NextResponse.json({ error: "Unbekannter Upload-Typ" }, { status: 400 });
  }
  const cfg = KINDS[kind as Kind];

  // requireRole() wird hier bewusst nicht verwendet: das redirected, was in
  // einem fetch() aus dem Client als undurchsichtiger Fehler ankäme.
  if (ROLE_ORDER.indexOf(user.role) < ROLE_ORDER.indexOf(cfg.minRole)) {
    return NextResponse.json({ error: "Keine Berechtigung für diesen Upload" }, { status: 403 });
  }

  // Team-Cover: wer kein Mod ist, muss ein Team führen (Captain/Co-Captain)
  if (kind === "team-cover" && ROLE_ORDER.indexOf(user.role) < ROLE_ORDER.indexOf("moderator")) {
    const leads = await prisma.squadMembership.count({ where: { userId: user.id, role: { in: ["captain", "co_captain"] } } });
    if (!leads) return NextResponse.json({ error: "Nur Captains dürfen ein Team-Cover hochladen" }, { status: 403 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Keine Datei übermittelt" }, { status: 400 });
  }
  if (!ALLOWED_TYPES.includes(file.type)) {
    return NextResponse.json(
      { error: `Nicht unterstütztes Format (${file.type || "unbekannt"}). Erlaubt: PNG, JPEG, WebP, GIF.` },
      { status: 415 }
    );
  }
  if (file.size > cfg.maxBytes) {
    return NextResponse.json(
      { error: `Datei zu gross (max. ${Math.round(cfg.maxBytes / 1_000_000)} MB).` },
      { status: 413 }
    );
  }

  // Dateiname wird nie vom Client übernommen — nur die Endung, und die aus dem
  // geprüften MIME-Typ abgeleitet.
  let ext = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" }[file.type]!;
  let body: Blob | Buffer = file;
  let contentType = file.type;

  // Nachweis-Screenshots verkleinern (max. 1920 px, WebP): spart auf dem kostenlosen
  // Blob-Kontingent ca. 80–90 % Speicher, Text/Scoreboards bleiben gut lesbar.
  // Team-Cover ebenso (max. 1600 px) — Captains laden oft Handyfotos in voller Größe hoch.
  if (kind === "match-proof" || kind === "registration-proof" || kind === "team-cover" || kind === "story-image") {
    const edge = kind === "team-cover" || kind === "story-image" ? 1600 : 1920;
    try {
      body = await sharp(Buffer.from(await file.arrayBuffer()))
        .rotate()
        .resize({ width: edge, height: edge, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer();
      ext = "webp";
      contentType = "image/webp";
    } catch {
      return NextResponse.json({ error: "Bild konnte nicht verarbeitet werden" }, { status: 422 });
    }
  }
  const path = `${kind}/${randomUUID()}.${ext}`;

  // Store-ID explizit mitgeben: bei OIDC-Auth sucht der SDK sie unter
  // BLOB_STORE_ID, Vercel legt sie aber unter dem Store-Präfix ab.
  const storeId = resolveStoreId();

  try {
    const blob = await put(path, body, {
      access: "public",
      contentType,
      // Vercel Blob hängt sonst ein Zufallssuffix an — wir vergeben mit der
      // UUID bereits einen kollisionsfreien Namen.
      addRandomSuffix: false,
      ...(storeId ? { storeId } : {}),
    });
    return NextResponse.json({ url: blob.url });
  } catch (err) {
    console.error("[upload] Vercel Blob fehlgeschlagen:", err);

    // Fehlende Zugangsdaten sind ein Konfigurationsproblem, kein Upload-Fehler —
    // 503 mit der Meldung des SDK ist für den Betreiber deutlich brauchbarer als
    // ein generisches "Upload fehlgeschlagen".
    const message = err instanceof Error ? err.message : "";
    if (/no blob credentials/i.test(message)) {
      return NextResponse.json(
        {
          error:
            "Uploads sind nicht konfiguriert: der Blob-Store ist nicht erreichbar. " +
            "Erwartet wird BLOB_READ_WRITE_TOKEN oder aktiviertes OIDC zusammen mit der Store-ID.",
        },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: "Upload fehlgeschlagen" }, { status: 502 });
  }
}
