/**
 * Bereiche des Büros: Beiträge und Coaching, für alle offen. Bis 2026-12 waren das „Community-Jobs“ mit
 * Gehalt und Ansehen — die Schlüssel und der Name im Code stammen daher und stehen so in der Datenbank.
 * Reiner Code ohne Prisma.
 */

export interface CommunityJobDef {
  key: string;
  label: string;
  emoji: string;
  description: string; // Deutsch, ein bis zwei Sätze
}

export const COMMUNITY_JOBS: CommunityJobDef[] = [
  {
    key: "content_creator",
    label: "Beiträge",
    emoji: "🎬",
    description: "Werbung für Events, Fotos und Clips oder Berichte — alles in einem, wie es passt.",
  },
  {
    key: "coach",
    label: "Coaching",
    emoji: "🎓",
    description: "Trainings, Hilfe und Anleitungen für neue oder unerfahrene Spieler.",
  },
];

/** Schlüssel der Beiträge (Berichte, Medien, Werbung) in der Datenbank. */
export const CONTENT_CREATOR_KEY = "content_creator";

/** Frühere Bereiche — nur noch für Historie, Labels und Emojis je Bereich. */
const LEGACY_COMMUNITY_JOBS: CommunityJobDef[] = [
  // Ideen für die App laufen als Wünsche über /funktionen (ohne Belohnung)
  { key: "visionaer", label: "Visionär", emoji: "💡", description: "" },
  { key: "journalist", label: "Journalist", emoji: "📰", description: "" },
  { key: "fotograf", label: "Fotograf", emoji: "📸", description: "" },
  { key: "marketing_manager", label: "Marketing Manager", emoji: "📣", description: "" },
];

/** Aktueller Bereich — oder ein früherer (Journalist/Fotograf/Marketing Manager) für Labels und Emojis. */
export function getCommunityJob(jobKey: string): CommunityJobDef | undefined {
  return COMMUNITY_JOBS.find(j => j.key === jobKey) ?? LEGACY_COMMUNITY_JOBS.find(j => j.key === jobKey);
}
