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
 *  Alternativ (spart Speicher): Der Clip liegt auf dem YouTube-Kanal des Mitglieds (öffentlich oder nicht gelistet).
 *  Dann schickt die App nur { youtubeUrl, title, … } — wir speichern den Link, abgespielt wird über den YouTube-Player.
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

/** YouTube-Video-ID aus einem Link (watch, youtu.be, shorts, embed, live) — sonst null */
export function parseYouTubeId(url: unknown): string | null {
  if (typeof url !== "string" || url.length > 300) return null;
  try {
    const u = new URL(url.trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
    let id: string | null = null;
    if (host === "youtu.be") id = u.pathname.split("/")[1] ?? null;
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      const parts = u.pathname.split("/").filter(Boolean);
      if (parts[0] === "watch") id = u.searchParams.get("v");
      else if (["shorts", "embed", "live", "v"].includes(parts[0])) id = parts[1] ?? null;
    }
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}
export const youTubeWatchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;
export const youTubeThumbUrl = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
export const youTubeEmbedUrl = (id: string) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1`;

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
  if (b.youtubeUrl != null) return parseYouTubeClipInput(b);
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

/** Clip als YouTube-Link: keine Datei bei uns, Länge optional (0 = unbekannt), Vorschaubild von YouTube */
function parseYouTubeClipInput(b: Record<string, unknown>): { ok: true; value: StudioClipInput } | { ok: false; error: string } {
  const id = parseYouTubeId(b.youtubeUrl);
  if (!id) return { ok: false, error: "Das ist kein gültiger YouTube-Link." };
  const title = cleanClipTitle(b.title);
  if (title.length < 2) return { ok: false, error: "Bitte einen Titel angeben" };
  const raw = b.durationSec == null || b.durationSec === "" ? 0 : Math.round(Number(b.durationSec));
  if (!Number.isFinite(raw) || raw < 0) return { ok: false, error: "Ungültige Länge" };
  if (raw > STUDIO_CLIP_MAX_SECONDS) return { ok: false, error: `Clips dürfen höchstens ${STUDIO_CLIP_MAX_SECONDS} Sekunden lang sein` };
  return {
    ok: true,
    value: {
      videoUrl: youTubeWatchUrl(id),
      thumbnailUrl: youTubeThumbUrl(id),
      title,
      game: cleanGameName(b.game),
      durationSec: raw,
      sizeBytes: 0,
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
