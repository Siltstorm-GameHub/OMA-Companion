/*
 * Verweis auf einen Clip im Community-Board — für Beiträge zu einem Clip (JobReport.clipRef), die Clip-Karten im
 * Feed und die Clip-Seite /community-board/clip/[ref]. Zwei Quellen:
 *  - "s-<id>": Clip aus OMA Hub Studio (StudioClip, freigegeben)
 *  - "n-<id>": Clip aus dem Clip des Monats (ClipNomination, Twitch/Community)
 * Client-sicher (ohne DB).
 */

export type ClipSource = "studio" | "nomination";
export type ParsedClipRef = { source: ClipSource; id: string };

const ID = /^[A-Za-z0-9_]{6,64}$/;

export function parseClipRef(ref: string | null | undefined): ParsedClipRef | null {
  if (!ref) return null;
  const m = /^([sn])-(.+)$/.exec(ref);
  if (!m || !ID.test(m[2])) return null;
  return { source: m[1] === "s" ? "studio" : "nomination", id: m[2] };
}

export function clipRefOf(source: ClipSource, id: string): string {
  return `${source === "studio" ? "s" : "n"}-${id}`;
}

export function clipPath(ref: string): string {
  return `/community-board/clip/${ref}`;
}

/** Verfassen-Feld mit vorgemerktem Clip (compose.ts liest ?clip=) */
export function clipPostHref(ref: string): string {
  return `/community-board?neu=beitrag&clip=${encodeURIComponent(ref)}`;
}

/** Clip-Karte im Board (Feed, Beitrag, Clip-Seite) */
export type BoardClip = {
  ref: string;
  title: string;
  thumbnailUrl: string | null;
  /** Abspiel-URL (Twitch-Clip, YouTube oder eigenes Video) */
  videoUrl: string;
  game: string | null;
  /** Wer ihn eingereicht hat bzw. Kanal */
  by: string | null;
  byUserId: string | null;
  /** z. B. "Clip des Monats Oktober 2026" */
  award: string | null;
};
