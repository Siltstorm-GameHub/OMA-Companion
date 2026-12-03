/**
 * Clips aus der Desktop-App "OMA Hub Studio" → Galerie und Clip des Monats.
 *
 *  1. App:  POST /api/studio/clips/upload-url { kind: "video" | "thumb", sizeBytes }
 *           → vorab signierte Blob-URL (nur dieser Pfad, nur dieser Typ, Größe begrenzt — erzwingt Vercel Blob)
 *  2. App:  PUT <uploadUrl> mit der Datei (geht direkt zu Vercel Blob, nicht durch unsere Functions)
 *  3. App:  POST /api/studio/clips { videoUrl, thumbnailUrl, title, … } → Eintrag mit status "pending"
 *  4. Mod:  /admin/studio-clips → freigeben oder ablehnen (abgelehnte Dateien werden gelöscht)
 *  5. Freigegebene Clips erscheinen in der Galerie und (wenn gewünscht) im nächsten Clip des Monats.
 *
 * Reine Regeln ohne Datenbank, damit sie testbar bleiben.
 */

export const STUDIO_CLIP_PREFIX = "studio-clip/";
export const STUDIO_CLIP_MAX_BYTES = 40_000_000; // 40 MB – die App exportiert Clips passend klein
export const STUDIO_CLIP_MAX_SECONDS = 90;
export const STUDIO_THUMB_MAX_BYTES = 2_000_000;
/** höchstens so viele ungeprüfte Clips pro Mitglied gleichzeitig */
export const STUDIO_CLIP_MAX_PENDING = 5;
/** höchstens so viele Einreichungen pro Mitglied in 24 Stunden */
export const STUDIO_CLIP_MAX_PER_DAY = 10;

export const STUDIO_CLIP_KINDS = {
  video: { contentType: "video/mp4", ext: "mp4", maxBytes: STUDIO_CLIP_MAX_BYTES },
  thumb: { contentType: "image/jpeg", ext: "jpg", maxBytes: STUDIO_THUMB_MAX_BYTES },
} as const;
export type StudioClipKind = keyof typeof STUDIO_CLIP_KINDS;

export const STUDIO_CLIP_STATUS = ["pending", "approved", "rejected"] as const;
export type StudioClipStatus = (typeof STUDIO_CLIP_STATUS)[number];

export function isStudioClipKind(k: unknown): k is StudioClipKind {
  return typeof k === "string" && Object.prototype.hasOwnProperty.call(STUDIO_CLIP_KINDS, k);
}

/** Fester Ordner je Mitglied: studio-clip/<userId>/<zufall>.<ext> — nie ein frei wählbarer Pfad */
export function studioClipPath(userId: string, kind: StudioClipKind, random: string): string {
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(userId) || !/^[A-Za-z0-9_-]{8,64}$/.test(random)) throw new Error("Ungültiger Pfad");
  return `${STUDIO_CLIP_PREFIX}${userId}/${random}.${STUDIO_CLIP_KINDS[kind].ext}`;
}

/** Gehört die Datei-Adresse zu unserem Blob-Store und in den Ordner dieses Mitglieds? */
export function isOwnStudioBlob(url: unknown, userId: string, kind: StudioClipKind): url is string {
  if (typeof url !== "string" || url.length > 500) return false;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" || !u.hostname.endsWith(".blob.vercel-storage.com") || u.search || u.hash) return false;
    const p = decodeURIComponent(u.pathname).replace(/^\//, "");
    if (p.includes("..")) return false;
    return p.startsWith(`${STUDIO_CLIP_PREFIX}${userId}/`) && p.endsWith(`.${STUDIO_CLIP_KINDS[kind].ext}`)
      && p.split("/").length === 3;
  } catch {
    return false;
  }
}

export function cleanClipTitle(input: unknown): string {
  const s = typeof input === "string" ? input.replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim() : "";
  return s.slice(0, 80);
}

export function cleanGameName(input: unknown): string | null {
  const s = cleanClipTitle(input).slice(0, 60);
  return s || null;
}

export type StudioClipInput = {
  videoUrl: string;
  thumbnailUrl: string | null;
  title: string;
  game: string | null;
  durationSec: number;
  sizeBytes: number;
  forContest: boolean;
};

/** Eingaben der App prüfen. Gibt die bereinigten Werte oder eine verständliche Fehlermeldung zurück. */
export function parseStudioClipInput(body: unknown, userId: string): { ok: true; value: StudioClipInput } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Ungültige Anfrage" };
  const b = body as Record<string, unknown>;
  if (!isOwnStudioBlob(b.videoUrl, userId, "video")) return { ok: false, error: "Ungültige Video-Adresse" };
  if (b.thumbnailUrl != null && !isOwnStudioBlob(b.thumbnailUrl, userId, "thumb")) return { ok: false, error: "Ungültige Vorschaubild-Adresse" };
  const title = cleanClipTitle(b.title);
  if (title.length < 2) return { ok: false, error: "Bitte einen Titel angeben" };
  const durationSec = Math.round(Number(b.durationSec));
  if (!Number.isFinite(durationSec) || durationSec < 1) return { ok: false, error: "Ungültige Länge" };
  if (durationSec > STUDIO_CLIP_MAX_SECONDS) return { ok: false, error: `Clips dürfen höchstens ${STUDIO_CLIP_MAX_SECONDS} Sekunden lang sein` };
  const sizeBytes = Math.round(Number(b.sizeBytes));
  if (!Number.isFinite(sizeBytes) || sizeBytes < 1 || sizeBytes > STUDIO_CLIP_MAX_BYTES) return { ok: false, error: "Ungültige Dateigröße" };
  return {
    ok: true,
    value: {
      videoUrl: b.videoUrl as string,
      thumbnailUrl: (b.thumbnailUrl as string | null | undefined) ?? null,
      title,
      game: cleanGameName(b.game),
      durationSec,
      sizeBytes,
      forContest: b.forContest !== false,
    },
  };
}

/** Freigegebene Clips mit "Clip des Monats" im Zeitraum → Nominierungen (Einreicher = Clip-Ersteller) */
export function studioClipNominations(clips: { videoUrl: string; thumbnailUrl: string | null; title: string; userId: string }[]) {
  return clips.map((c) => ({ clipUrl: c.videoUrl, thumbnailUrl: c.thumbnailUrl, clipTitle: c.title, submittedByUserId: c.userId }));
}

/** Datei-Adresse eines Videos (statt Twitch-Clip) — Galerie/Abstimmung spielen sie direkt ab */
export function isDirectVideoUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname.endsWith(".blob.vercel-storage.com") && /\.mp4$/i.test(u.pathname);
  } catch {
    return false;
  }
}
