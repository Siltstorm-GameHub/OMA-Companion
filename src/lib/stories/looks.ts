/**
 * Looks der OMA Stories: Gestaltung einer Folie, wählbar für die ganze Story und je Folie.
 * Gezeichnet werden sie in components/stories/LookCanvas.tsx, „klassisch“ ist das gemeinsame Design von
 * OMA Rewind (components/news/NewsSlideCanvas.tsx). Client-sicher.
 */
export const STORY_LOOKS = [
  { id: "klassisch", name: "Klassisch", fits: "Dunkel und schlicht, wie OMA Rewind. Passt immer." },
  { id: "plakat", name: "Plakat", fits: "Aufrufe und Ankündigungen, große Zahlen, „Wer wir sind“." },
  { id: "fotoalbum", name: "Fotoalbum", fits: "Persönliches: Eventabende, Danke sagen, Jubiläen. Am besten mit eigenen Bildern." },
  { id: "comic", name: "Comic", fits: "Lustiges: Clips, Pannen, ein Abend in Bildern." },
  { id: "sammelkarte", name: "Sammelkarte", fits: "Vorstellen: Spiele, Teams, Sieger, Mitglieder." },
  { id: "eintrittskarte", name: "Eintrittskarte", fits: "Einladungen und Termine." },
  { id: "arcade", name: "Arcade", fits: "Spielerisches: Bestenlisten, Partyspiele, Umfragen. Nur kurze Texte." },
] as const;

export type StoryLook = (typeof STORY_LOOKS)[number]["id"];
/** Looks mit eigener Gestaltung */
export type DrawnLook = Exclude<StoryLook, "klassisch">;

export function isStoryLook(v: unknown): v is StoryLook {
  return STORY_LOOKS.some(l => l.id === v);
}

/**
 * Schriften aus public/fonts/stories. `name` ist zugleich die font-family in components/stories/looks.css
 * (App) und in der Bildroute. OMA Text (Geist) ist überall für kleine Texte dabei.
 */
export const LOOK_FONTS: Record<DrawnLook, { name: string; file: string }> = {
  plakat: { name: "OMA Plakat", file: "anton.ttf" },
  fotoalbum: { name: "OMA Fotoalbum", file: "gochi-hand.ttf" },
  comic: { name: "OMA Comic", file: "bangers.ttf" },
  sammelkarte: { name: "OMA Sammelkarte", file: "passion-one-bold.ttf" },
  eintrittskarte: { name: "OMA Eintrittskarte", file: "alfa-slab-one.ttf" },
  arcade: { name: "OMA Arcade", file: "press-start-2p.ttf" },
};
export const LOOK_TEXT_FONT = { name: "OMA Text", file: "geist.ttf" };

/** Diese Looks leben von einem Bild — ohne eigenes nehmen sie eins mit unserem Logo. */
const FALLBACK_IMAGES: Partial<Record<StoryLook, string[]>> = {
  fotoalbum: ["/event-covers/logo-cozy.jpg", "/event-covers/logo-lounge.jpg", "/event-covers/logo-synthwave.jpg"],
  sammelkarte: ["/event-covers/logo-lounge.jpg", "/event-covers/logo-space.jpg", "/event-covers/logo-castle.jpg"],
};
export function lookFallbackImage(look: StoryLook, key: string): string | null {
  const list = FALLBACK_IMAGES[look];
  return list ? list[[...key].reduce((a, ch) => a + ch.charCodeAt(0), 0) % list.length] : null;
}

/** Hochgeladene Bilder: nur aus unserem Speicher (/api/upload, kind "story-image") — die Bildroute lädt die Adresse. */
export function isStoryImageUrl(v: unknown): v is string {
  return typeof v === "string" && /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/story-image\/[0-9a-f-]{36}\.webp$/i.test(v);
}
