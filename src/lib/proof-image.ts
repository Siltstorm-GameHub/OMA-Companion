/**
 * Bereitet Nachweis-Bilder im Browser für den Upload vor: HEIF/HEIC (iPhone-Fotos) wird zu JPEG, große
 * Bilder werden verkleinert. Nötig, weil sharp auf dem Server kein HEIC lesen kann und Handyfotos sonst
 * am Größenlimit von /api/upload scheitern.
 */

/** Wie auf dem Server (match-proof / registration-proof): mehr Auflösung würde dort ohnehin verworfen. */
const MAX_EDGE = 1920;
/** Kleinere Dateien gehen unverändert raus, der Server verkleinert sie selbst. */
const PASS_THROUGH_BYTES = 1_500_000;

const HEIF_BRANDS = ["heic", "heix", "heim", "heis", "hevc", "hevx", "hevm", "hevs", "mif1", "msf1"];

/** Dateiauswahl für Nachweise. Die Endungen braucht es, weil Windows für HEIC oft keinen MIME-Typ kennt. */
export const PROOF_ACCEPT = "image/png,image/jpeg,image/webp,image/gif,image/heic,image/heif,.heic,.heif";

/** HEIF am Dateikopf erkennen (ftyp-Box) — Typ und Endung fehlen oder täuschen öfter mal. */
export function isHeifHeader(bytes: Uint8Array): boolean {
  const ascii = String.fromCharCode(...bytes.subarray(4, 12));
  return ascii.startsWith("ftyp") && HEIF_BRANDS.includes(ascii.slice(4));
}

/** Zielgröße mit längster Kante MAX_EDGE, ohne Vergrößern. */
export function fitProofSize(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

async function decodeHeif(file: File): Promise<ImageBitmap> {
  // Safari kann HEIF selbst; alle anderen laden den (rund 3 MB großen) Decoder erst hier nach.
  try {
    return await createImageBitmap(file);
  } catch {
    const { heicTo } = await import("heic-to/next");
    return heicTo({ blob: file, type: "bitmap" });
  }
}

async function toJpeg(bitmap: ImageBitmap, name: string): Promise<File> {
  try {
    const { width, height } = fitProofSize(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas nicht verfügbar");
    ctx.fillStyle = "#fff"; // JPEG kennt keine Transparenz
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (!blob) throw new Error("JPEG konnte nicht erzeugt werden");
    return new File([blob], name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } finally {
    bitmap.close();
  }
}

/** Liefert die Datei, die hochgeladen werden soll. Wirft nur, wenn ein HEIF-Bild nicht lesbar ist. */
export async function prepareProofImage(file: File): Promise<File> {
  if (isHeifHeader(new Uint8Array(await file.slice(0, 12).arrayBuffer()))) {
    return toJpeg(await decodeHeif(file), file.name);
  }
  if (file.size <= PASS_THROUGH_BYTES) return file;
  try {
    return await toJpeg(await createImageBitmap(file), file.name);
  } catch {
    return file; // Der Server prüft Format und Größe und nennt den Grund
  }
}
