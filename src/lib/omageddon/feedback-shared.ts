// ============================================
// OMAgeddon — Feedback zur Testversion: Themen, Grenzen, Zusammenfassung
// ============================================
// Ohne Prisma, wird auch im Browser genutzt.

/** Themen zum Antippen, für „gefallen“ und „nicht gefallen“ dieselben. Neue unten anfügen, Kennungen nicht ändern. */
export const FEEDBACK_TOPICS = [
  { id: "waffen", label: "Waffen" },
  { id: "figuren", label: "Figuren" },
  { id: "gegner", label: "Gegner" },
  { id: "schwierigkeit", label: "Schwierigkeit" },
  { id: "steuerung", label: "Steuerung" },
  { id: "laden", label: "Küchentisch" },
  { id: "grafik", label: "Grafik" },
  { id: "ton", label: "Ton" },
  { id: "laenge", label: "Länge" },
  { id: "raeume", label: "Räume" },
  { id: "endgegner", label: "Endgegner" },
] as const;
export const TOPIC_IDS = FEEDBACK_TOPICS.map((t) => t.id) as string[];
export const topicLabel = (id: string): string => FEEDBACK_TOPICS.find((t) => t.id === id)?.label ?? id;

export const FEEDBACK_TEXT_MAX = 1000;
/** Rückmeldungen je Mitglied und Tag (gegen Spam) */
export const FEEDBACK_PER_DAY = 40;

export interface FeedbackDraft { likedTopics: string[]; liked: string; dislikedTopics: string[]; disliked: string; ideas: string }
export const EMPTY_DRAFT: FeedbackDraft = { likedTopics: [], liked: "", dislikedTopics: [], disliked: "", ideas: "" };

export const isEmptyDraft = (d: FeedbackDraft): boolean =>
  d.likedTopics.length === 0 && d.dislikedTopics.length === 0 && !d.liked.trim() && !d.disliked.trim() && !d.ideas.trim();

/** Wie oft wurde ein Thema gelobt bzw. kritisiert? Meistgenannte zuerst, nie genannte fehlen. */
export function countTopics(rows: Pick<FeedbackDraft, "likedTopics" | "dislikedTopics">[]): { id: string; liked: number; disliked: number }[] {
  return TOPIC_IDS
    .map((id) => ({ id, liked: rows.filter((r) => r.likedTopics.includes(id)).length, disliked: rows.filter((r) => r.dislikedTopics.includes(id)).length }))
    .filter((t) => t.liked + t.disliked > 0)
    .sort((a, b) => b.liked + b.disliked - a.liked - a.disliked);
}
