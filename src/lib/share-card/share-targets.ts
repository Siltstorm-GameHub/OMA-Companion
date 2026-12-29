/**
 * Wohin geteilt wird: Format, Beitragstext und Hinweise je Plattform. Reine Definitionen für den Teilen-Dialog.
 * Die sicheren Ränder stecken in den Formaten (kinds.ts).
 */
import type { ShareFormat, ShareTarget, ShareVariant } from "./kinds";

export interface TargetFormat { key: ShareFormat; label: string }
export interface TargetInfo {
  label:  string;
  /** Wählbare Formate, das erste ist voreingestellt */
  images: TargetFormat[];
  video:  TargetFormat[];
  /** Beim Auswählen gleich auf Video stellen, wo es eins gibt */
  prefersVideo?: boolean;
  /** Obergrenze der Videodatei in MB */
  maxMb?: number;
  /** Ein Satz unter dem Text */
  imageHint: string;
  videoHint: string;
  /** Dialoge ohne Beitragstext: Tipp zum Link */
  linkHint?: string;
}

const STORY_POST: TargetFormat[] = [{ key: "story", label: "Status" }, { key: "post", label: "Chat" }];
const POST_STORY: TargetFormat[] = [{ key: "post", label: "Beitrag" }, { key: "story", label: "Hochkant" }];
const TALL: TargetFormat[] = [{ key: "short", label: "Hochkant" }];

export const SHARE_TARGET_INFO: Record<ShareTarget, TargetInfo> = {
  instagram: {
    label: "Instagram",
    images: [{ key: "story", label: "Story" }, { key: "post", label: "Beitrag" }],
    video:  [{ key: "short", label: "Reel" }, { key: "story", label: "Story" }, { key: "post", label: "Beitrag" }],
    imageHint: "Kopiere den Text vorher, Instagram übernimmt ihn oft nicht.",
    videoHint: "Kopiere den Text vorher. Musik fügst du in Instagram hinzu.",
    linkHint: "In Storys kannst du den Link als Link-Sticker einfügen.",
  },
  tiktok: {
    label: "TikTok", prefersVideo: true, images: TALL, video: TALL,
    imageHint: "Kopiere den Text vorher, TikTok übernimmt ihn oft nicht.",
    videoHint: "Kopiere den Text vorher. Musik fügst du in TikTok hinzu.",
  },
  shorts: {
    label: "Shorts", prefersVideo: true, images: [], video: TALL,
    imageHint: "", videoHint: "Kopiere Titel und Beschreibung und füge sie in YouTube ein.",
  },
  whatsapp: {
    label: "WhatsApp", maxMb: 15, images: STORY_POST, video: STORY_POST,
    imageHint: "Der Link im Text lässt sich direkt antippen.", videoHint: "Der Link im Text lässt sich direkt antippen.",
  },
  discord: {
    label: "Discord", maxMb: 19, images: POST_STORY, video: POST_STORY,
    imageHint: "Füge den Text mit den Bildern in den Kanal ein.", videoHint: "Füge den Text mit dem Video in den Kanal ein.",
  },
};

/** Shorts sind immer Videos */
export const targetFormats = (target: ShareTarget, variant: ShareVariant): TargetFormat[] =>
  variant === "bilder" ? SHARE_TARGET_INFO[target].images : SHARE_TARGET_INFO[target].video;

/** Höchstens fünf Hashtags; der letzte (das Spiel) bleibt immer dabei */
export function limitTags(tags: string, max = 5): string {
  const list = tags.split(/\s+/).filter(Boolean);
  return (list.length <= max ? list : [...list.slice(0, max - 1), list[list.length - 1]]).join(" ");
}

/** Vorschlag für das Textfeld. Ohne caption gibt es keinen. */
export function targetText(target: ShareTarget, { caption, link, tags }: { caption: string; link: string; tags: string }): string {
  if (!caption) return "";
  const parts = caption.split("\n\n");
  switch (target) {
    // Links sind dort nicht anklickbar; der QR-Code steht im Bild
    case "tiktok":   return [caption, limitTags(tags)].filter(Boolean).join("\n\n");
    // Überschrift und das Wichtigste (Podium, Termin oder eigener Platz)
    case "whatsapp": return [...parts.slice(0, 2), link].join("\n\n");
    case "discord":  return [caption, link].join("\n\n");
    // Die Überschrift steht im Titel
    case "shorts":   return [...parts.slice(1), link, limitTags(tags)].filter(Boolean).join("\n\n");
    default:         return [caption, link, limitTags(tags)].filter(Boolean).join("\n\n");
  }
}

/** YouTube erlaubt höchstens 100 Zeichen im Titel */
export const TITLE_MAX = 100;
export function targetTitle(target: ShareTarget, caption: string): string | null {
  if (target !== "shorts") return null;
  const t = caption.split("\n")[0].trim();
  return t.length > TITLE_MAX ? `${t.slice(0, TITLE_MAX - 1).trimEnd()}…` : t;
}
