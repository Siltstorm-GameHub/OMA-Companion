import { readFile } from "node:fs/promises";
import { join, normalize } from "node:path";
import QRCode from "qrcode";
import sharp from "sharp";
import { appBaseUrl } from "@/lib/brand";
import { getGameCoverUrlAsync } from "@/lib/game-cover-server";
import { loadRemoteImageDataUri } from "@/lib/og";
import { crystalTrophySrc } from "@/lib/trophy-art";
import { shareTargetPath, withShareRef, type ShareKind } from "./kinds";

/**
 * Bild-Bausteine der Share-Karten. Satori lädt nichts selbst nach: Alles kommt als data-URI rein.
 * Fehlschläge geben null zurück — eine Karte ohne Cover ist besser als gar keine.
 */

/** Bild aus public/ (Pfad mit führendem "/") oder von außen, als PNG/JPEG-data-URI. */
export async function loadImage(url: string | null | undefined, maxBytes = 400_000): Promise<string | null> {
  if (!url) return null;
  try {
    if (url.startsWith("data:")) return url;
    let buf: Buffer;
    if (url.startsWith("/")) {
      const path = normalize(join(process.cwd(), "public", url.split("?")[0]));
      if (!path.startsWith(join(process.cwd(), "public"))) return null;
      buf = await readFile(path);
    } else {
      const uri = await loadRemoteImageDataUri(url, 3_000_000);
      if (!uri) return null;
      buf = Buffer.from(uri.slice(uri.indexOf(",") + 1), "base64");
    }
    // Einheitlich nach JPEG/PNG umrechnen (Satori kann kein WebP/AVIF) und verkleinern.
    const img = sharp(buf).resize({ width: 1080, height: 1080, fit: "inside", withoutEnlargement: true });
    const meta = await sharp(buf).metadata();
    const out = meta.hasAlpha ? await img.png().toBuffer() : await img.jpeg({ quality: 82 }).toBuffer();
    if (out.byteLength > maxBytes) {
      const smaller = await sharp(out).resize({ width: 640, fit: "inside" }).jpeg({ quality: 75 }).toBuffer();
      return `data:image/jpeg;base64,${smaller.toString("base64")}`;
    }
    return `data:image/${meta.hasAlpha ? "png" : "jpeg"};base64,${out.toString("base64")}`;
  } catch {
    return null;
  }
}

/** Profilbild klein (Avatare auf Karten). */
export async function loadAvatar(url: string | null | undefined): Promise<string | null> {
  if (!url) return null;
  try {
    const uri = url.startsWith("/") ? await loadImage(url) : await loadRemoteImageDataUri(url, 1_500_000);
    if (!uri) return null;
    const buf = Buffer.from(uri.slice(uri.indexOf(",") + 1), "base64");
    const out = await sharp(buf).resize(192, 192, { fit: "cover" }).jpeg({ quality: 80 }).toBuffer();
    return `data:image/jpeg;base64,${out.toString("base64")}`;
  } catch {
    return null;
  }
}

/** Ziel-Link einer Karte: absolute URL mit ?ref=share, dazu die lesbare Kurzform ohne Protokoll/Parameter. */
export function shareLink(kind: ShareKind, id: string): { url: string; label: string } {
  const base = appBaseUrl();
  const path = shareTargetPath(kind, id);
  return { url: base + withShareRef(path, kind), label: (base + path.split("#")[0]).replace(/^https?:\/\//, "") };
}

export async function qrDataUri(url: string): Promise<string | null> {
  try {
    return await QRCode.toDataURL(url, { margin: 1, width: 320, errorCorrectionLevel: "M", color: { dark: "#0b0b14", light: "#ffffff" } });
  } catch {
    return null;
  }
}

/** Wanderpokal als quadratische PNG-data-URI (Bilder siehe lib/trophy-art.ts). */
export async function emblemDataUri(trophy: string, { size = 400 }: { size?: number } = {}): Promise<string | null> {
  const src = crystalTrophySrc(trophy);
  if (!src) return null;
  try {
    const png = await sharp(await readFile(join(process.cwd(), "public", src))).resize(size, size).png().toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}

/** Sichtbarer Name auf Karten: wer Karten anderer abgeschaltet hat, erscheint als "Mitglied" ohne Bild. */
export interface CardPerson {
  id:     string;
  name:   string;
  image:  string | null;
  hidden: boolean;
}

export function cardPerson(
  u: { id: string; name: string | null; username: string | null; image: string | null; shareCardHidden: boolean },
  sharerId: string | null,
): CardPerson {
  const hidden = u.shareCardHidden && u.id !== sharerId;
  return {
    id:     u.id,
    name:   hidden ? "Mitglied" : (u.name ?? u.username ?? "Mitglied"),
    image:  hidden ? null : u.image,
    hidden,
  };
}

export const personSelect = { id: true, name: true, username: true, image: true, shareCardHidden: true } as const;

export async function withAvatars(people: CardPerson[]): Promise<(CardPerson & { avatar: string | null })[]> {
  return Promise.all(people.map(async p => ({ ...p, avatar: await loadAvatar(p.image) })));
}

/** Hintergrundbild: eigenes Bild, sonst das der Reihe, sonst das Spiel-Cover */
export async function coverFor(own: string | null | undefined, seriesCover: string | null | undefined, game: string | null | undefined): Promise<string | null> {
  return loadImage(own ?? seriesCover ?? (await getGameCoverUrlAsync(game)));
}
