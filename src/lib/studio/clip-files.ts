import { del } from "@vercel/blob";
import { resolveStoreId } from "@/lib/blob-store";
import { STUDIO_CLIP_PREFIX } from "@/lib/studio/clips";

/** Video und Vorschaubild eines App-Clips aus dem Blob-Store löschen (nur Dateien im Studio-Ordner). */
export async function deleteStudioClipFiles(clip: { videoUrl: string; thumbnailUrl: string | null }) {
  const urls = [clip.videoUrl, clip.thumbnailUrl].filter((u): u is string => {
    if (!u) return false;
    try { return new URL(u).pathname.replace(/^\//, "").startsWith(STUDIO_CLIP_PREFIX); } catch { return false; }
  });
  if (!urls.length) return;
  const storeId = resolveStoreId();
  await del(urls, storeId ? { storeId } : undefined).catch((err) => console.error("[studio-clips] Löschen fehlgeschlagen", err));
}
