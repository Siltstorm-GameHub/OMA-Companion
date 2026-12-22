/**
 * OMA Hub → Downloads: gemeinsame Konstanten für Server-Routen UND Client-Komponenten
 * (darum ohne prisma-Import).
 *
 * Dateien gehen per Direct-to-Blob-Upload vom Browser direkt zu Vercel Blob
 * (/api/admin/hub-downloads/upload liefert nur das Token) — Setup-Dateien sind oft
 * deutlich größer als das Body-Limit von Vercel Functions.
 */

export const HUB_DOWNLOAD_CATEGORIES = [
  { key: "wallpaper", label: "Hintergrundbilder", singular: "Hintergrundbild" },
  { key: "setup", label: "Setup-Dateien", singular: "Setup-Datei" },
  { key: "other", label: "Sonstiges", singular: "Datei" },
] as const;

export type HubDownloadCategory = (typeof HUB_DOWNLOAD_CATEGORIES)[number]["key"];

export function isHubDownloadCategory(v: unknown): v is HubDownloadCategory {
  return HUB_DOWNLOAD_CATEGORIES.some((c) => c.key === v);
}

/** Blob-Ordner — der Upload-Token wird nur für Pfade darunter ausgestellt. */
export const HUB_DOWNLOAD_PREFIX = "hub-downloads/";

/** Obergrenze je Datei. Achtung: der Blob-Speicher des Vercel-Plans ist insgesamt begrenzt. */
export const HUB_DOWNLOAD_MAX_BYTES = 500 * 1024 * 1024;

/**
 * Erlaubte MIME-Typen. Browser melden für .exe/.msi/.7z je nach System unterschiedliche
 * (oder gar keine) Typen — der Client fällt dann auf application/octet-stream zurück,
 * darum steht der hier mit drin. Hochladen dürfen ohnehin nur Moderatoren/Admins.
 */
export const HUB_DOWNLOAD_ALLOWED_TYPES = [
  "image/*",
  "video/*",
  "audio/*",
  "font/*",
  "application/pdf",
  "application/zip",
  "application/x-zip-compressed",
  "application/x-7z-compressed",
  "application/vnd.rar",
  "application/x-rar-compressed",
  "application/x-msdownload",
  "application/x-msi",
  "application/x-ms-installer",
  "application/vnd.microsoft.portable-executable",
  "application/x-apple-diskimage",
  "application/vnd.android.package-archive",
  "application/json",
  "text/plain",
  "application/octet-stream",
];

/** Ob ein MIME-Typ in HUB_DOWNLOAD_ALLOWED_TYPES steht (inkl. "image/*"-Platzhalter). */
export function isAllowedHubType(mime: string): boolean {
  return HUB_DOWNLOAD_ALLOWED_TYPES.some((t) => (t.endsWith("/*") ? mime.startsWith(t.slice(0, -1)) : mime === t));
}

/**
 * Content-Type für den Upload. Für Endungen ohne offiziellen Typ (Stream-Deck-Plugins u. Ä.) melden
 * Browser je nach installierter Software einen eigenen oder gar keinen Typ — den würde Vercel Blob
 * ablehnen. Alles, was nicht in der Liste steht, geht darum als application/octet-stream hoch
 * (wird dann auch sicher heruntergeladen statt im Browser geöffnet).
 */
export function uploadContentType(file: { name: string; type: string }): string {
  if (/\.streamdeck(plugin|profile)$/i.test(file.name)) return "application/octet-stream";
  return file.type && isAllowedHubType(file.type) ? file.type : "application/octet-stream";
}

/** Nur Dateien aus unserem Blob-Ordner zulassen, sonst ließe sich jede beliebige URL als Download/Icon eintragen. */
export function isOwnHubBlobUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return (
      u.protocol === "https:" &&
      u.hostname.endsWith(".public.blob.vercel-storage.com") &&
      u.pathname.startsWith(`/${HUB_DOWNLOAD_PREFIX}`)
    );
  } catch {
    return false;
  }
}

/** Dateiname für den Blob-Pfad: nur harmlose Zeichen, Endung bleibt erhalten. */
export function sanitizeFileName(name: string): string {
  const cleaned = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|-+$/g, "");
  return (cleaned || "datei").slice(0, 120);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let v = bytes / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v.toLocaleString("de-DE", { maximumFractionDigits: v < 10 ? 1 : 0 })} ${units[i]}`;
}

export function isImageMime(mime: string): boolean {
  return mime.startsWith("image/");
}

/** "3840 × 2160 · Desktop" — Gerät aus dem Seitenverhältnis (breiter als 2:1 = Ultrawide). */
export function imageFormatLabel(w: number | null, h: number | null): { size: string; device: string } | null {
  if (!w || !h) return null;
  const device = h > w ? "Handy" : w / h > 2.1 ? "Ultrawide" : "Desktop";
  return { size: `${w} × ${h}`, device };
}

/** Kurzname eines Bildformats für die Formatwahl: "4K", "QHD", "Full HD", "Ultrawide", "Handy". */
export function formatChipLabel(w: number | null, h: number | null): string {
  const f = imageFormatLabel(w, h);
  if (!f || !w) return "Bild";
  if (f.device !== "Desktop") return f.device;
  return w >= 3840 ? "4K" : w >= 2560 ? "QHD" : w >= 1920 ? "Full HD" : "Desktop";
}

/** Reihenfolge der Formate eines Motivs: Desktop (größtes zuerst), dann Ultrawide, dann Handy. */
export function formatRank(w: number | null, h: number | null): number {
  const device = imageFormatLabel(w, h)?.device;
  const group = device === "Desktop" ? 0 : device === "Ultrawide" ? 1 : device === "Handy" ? 2 : 3;
  return group * 1_000_000 - (w ?? 0);
}

type VariantLike = { id: string; variantOfId: string | null; imageWidth: number | null; imageHeight: number | null };

/**
 * Hintergrundbilder zu Motiven bündeln: Haupteintrag + seine weiteren Formate, sortiert
 * (Desktop → Ultrawide → Handy). Die Reihenfolge der Motive folgt der Eingabe.
 * Formate, deren Haupteintrag fehlt (z. B. versteckt), fallen weg.
 */
export function groupWallpaperMotifs<T extends VariantLike>(items: T[]): { main: T; formats: T[] }[] {
  const byParent = new Map<string, T[]>();
  for (const i of items) {
    if (!i.variantOfId) continue;
    const list = byParent.get(i.variantOfId) ?? [];
    list.push(i);
    byParent.set(i.variantOfId, list);
  }
  return items
    .filter((i) => !i.variantOfId)
    .map((main) => ({
      main,
      formats: [main, ...(byParent.get(main.id) ?? [])].sort((a, b) => formatRank(a.imageWidth, a.imageHeight) - formatRank(b.imageWidth, b.imageHeight)),
    }));
}

/** Format des Motivs fürs Wallpaper-Studio: am liebsten Desktop, sonst das erste. */
export function studioFormat<T extends VariantLike>(formats: T[]): T {
  return formats.find((f) => imageFormatLabel(f.imageWidth, f.imageHeight)?.device === "Desktop") ?? formats[0];
}

/**
 * Mehrfach-Upload: Dateien eines Motivs am Namen erkennen ("OMA-ring-4k.png", "OMA-ring-phone.png" → "OMA-ring").
 * Gibt den Motiv-Schlüssel zurück (Name ohne Endung und ohne Format-Zusatz).
 */
export function motifKeyFromFileName(name: string): string {
  return name
    .replace(/\.[^.]+$/, "")
    .replace(/[-_ ](4k|uhd|qhd|fhd|1080p?|1440p?|2160p?|desktop|ultrawide|uw|phone|handy|mobile|smartphone|tablet|\d{3,4}x\d{3,4})$/i, "")
    .trim();
}

/** Wie lange ein Eintrag als "Neu" markiert wird. */
export const HUB_DOWNLOAD_NEW_DAYS = 14;

export function isNewDownload(createdAt: string | Date, now = Date.now()): boolean {
  return now - new Date(createdAt).getTime() < HUB_DOWNLOAD_NEW_DAYS * 24 * 60 * 60 * 1000;
}

/** Dateiendung als Abzeichen für Dateien ohne eigenes Icon (Farbe je Dateiart). */
export function fileTypeBadge(fileName: string): { ext: string; color: string } {
  if (/\.streamdeck(plugin|profile)$/i.test(fileName)) return { ext: "SD", color: "#7C3AED" };
  const ext = (fileName.match(/\.([a-z0-9]{1,5})$/i)?.[1] ?? "datei").toUpperCase();
  const color =
    /^(EXE|MSI|DMG|APK|APPX|MSIX)$/.test(ext) ? "#3B82F6" :
    /^(ZIP|7Z|RAR|TAR|GZ)$/.test(ext) ? "#F59E0B" :
    /^(PDF)$/.test(ext) ? "#EF4444" :
    /^(PNG|JPE?G|WEBP|GIF)$/.test(ext) ? "#14B8A6" :
    /^(MP4|WEBM|MOV|MP3|WAV|OGG)$/.test(ext) ? "#8B5CF6" :
    "#64748B";
  return { ext, color };
}

/**
 * Same-origin-Variante einer Blob-Bild-URL über den Next-Bildoptimierer (Canvas-tauglich, verkleinert).
 * Bewusst hohe Qualität: Bei 75 verschwindet das feine Korn der Hintergrundbilder, und dunkle Verläufe bekommen
 * Stufen. Die Werte müssen in next.config unter images.qualities stehen, sonst antwortet der Optimierer mit 400.
 */
export function optimizedImageUrl(url: string, width: 640 | 1080 | 1920 | 3840): string {
  return `/_next/image?url=${encodeURIComponent(url)}&w=${width}&q=${width >= 1080 ? 100 : 90}`;
}

export type HubDownloadDTO = {
  id: string;
  title: string;
  description: string | null;
  category: string;
  version: string | null;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  imageWidth: number | null;
  imageHeight: number | null;
  iconUrl: string | null;
  variantOfId: string | null;
  published: boolean;
  sortOrder: number;
  downloadCount: number;
  createdAt: string;
};
