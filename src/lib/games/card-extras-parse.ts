/**
 * Zusatzinfos für die Vorderseite der GameSwipe-Karten — Typen und Auswertung (rein, client-sicher,
 * ohne Netzwerk; Tests: card-extras.test.ts). Geladen werden sie serverseitig in card-extras.ts.
 *
 * - Screenshots:   Steam appdetails (screenshots) bzw. IGDB (screenshots.image_id)
 * - Erscheinen:    Steam appdetails (release_date), nur bei noch nicht erschienenen Spielen
 * - Bewertung:     Steam appreviews (query_summary)
 * - Spieldauer:    IGDB game_time_to_beats (Sekunden)
 */

export interface CardScreenshot {
  thumb: string;
  full: string;
}

export interface CardReviews {
  /** Steam-Stufe 1–9 (9 = Äußerst positiv) */
  score: number;
  label: string;
  /** Anteil positiver Reviews, 0–100 */
  positivePercent: number;
  total: number;
}

export interface CardTimeToBeat {
  /** Stunden, gerundet (null = unbekannt) */
  hastily: number | null;
  normally: number | null;
  completely: number | null;
}

export interface CardExtras {
  screenshots: CardScreenshot[];
  reviews: CardReviews | null;
  timeToBeat: CardTimeToBeat | null;
  /** Spielerzahl laut IGDB — die Karte nutzt sie, wenn sie selbst keine Höchstzahl kennt (Steam liefert keine) */
  players: { minPlayers: number | null; maxPlayers: number } | null;
  /** Noch nicht erschienen: fertiger Text, z. B. "Erscheint am 14. Feb. 2027" (sonst null) */
  release: string | null;
}

export const EMPTY_EXTRAS: CardExtras = { screenshots: [], reviews: null, timeToBeat: null, players: null, release: null };

/** So viele Bilder bekommt eine GameSwipe-Karte */
export const MAX_SCREENSHOTS = 3;
/** So viele zeigt die Spieleseite */
export const PAGE_SCREENSHOTS = 8;

const httpsUrl = (v: unknown): string | null => (typeof v === "string" && v.startsWith("https://") ? v : null);

// ── Screenshots ──────────────────────────────────────────────────────────────

/** Steam appdetails → Screenshots (die ersten `max` mit gültigen https-Adressen) */
export function parseSteamScreenshots(raw: unknown, max = MAX_SCREENSHOTS): CardScreenshot[] {
  if (!Array.isArray(raw)) return [];
  const out: CardScreenshot[] = [];
  for (const s of raw) {
    const thumb = httpsUrl((s as { path_thumbnail?: unknown })?.path_thumbnail);
    const full = httpsUrl((s as { path_full?: unknown })?.path_full);
    if (thumb || full) out.push({ thumb: thumb ?? full!, full: full ?? thumb! });
    if (out.length >= max) break;
  }
  return out;
}

const IGDB_IMG = "https://images.igdb.com/igdb/image/upload";
const IMAGE_ID = /^[a-z0-9]+$/i;

/** IGDB screenshots.image_id → Screenshots */
export function parseIgdbScreenshots(raw: unknown, max = MAX_SCREENSHOTS): CardScreenshot[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(s => (s as { image_id?: unknown })?.image_id)
    .filter((id): id is string => typeof id === "string" && IMAGE_ID.test(id))
    .slice(0, max)
    .map(id => ({ thumb: `${IGDB_IMG}/t_screenshot_med/${id}.jpg`, full: `${IGDB_IMG}/t_screenshot_big/${id}.jpg` }));
}

// ── Erscheinungsdatum ────────────────────────────────────────────────────────

/** Steam appdetails → release_date ({ coming_soon, date }). Das Datum ist freier Text: "14. Feb. 2027", "Q1 2027", "Demnächst". */
export function parseSteamRelease(raw: unknown): string | null {
  const r = raw as { coming_soon?: unknown; date?: unknown } | null | undefined;
  if (r?.coming_soon !== true) return null;
  const date = typeof r.date === "string" ? r.date.trim() : "";
  if (!/\d{4}/.test(date) || date.length > 24) return "Erscheint demnächst";
  if (/^\d{1,2}\./.test(date)) return `Erscheint am ${date}`;
  return /^\p{L}{3,}/u.test(date) ? `Erscheint im ${date}` : `Erscheint ${date}`;
}

// ── Steam-Bewertungen ────────────────────────────────────────────────────────

/** Steam-Bewertungsstufen wie im deutschen Store */
export const REVIEW_LABELS: Record<number, string> = {
  9: "Äußerst positiv",
  8: "Sehr positiv",
  7: "Positiv",
  6: "Größtenteils positiv",
  5: "Ausgeglichen",
  4: "Größtenteils negativ",
  3: "Negativ",
  2: "Sehr negativ",
  1: "Äußerst negativ",
};

/** Ab so vielen Reviews zeigt die Karte die Bewertung (Steam vergibt darunter keine Stufe) */
export const MIN_STEAM_REVIEWS = 10;

/** Steam appreviews → Bewertung (null = zu wenige Reviews oder keine Stufe) */
export function parseSteamReviews(raw: unknown): CardReviews | null {
  const q = (raw as { query_summary?: Record<string, unknown> } | null)?.query_summary;
  if (!q) return null;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0);
  const score = num(q.review_score);
  const positive = num(q.total_positive);
  const total = num(q.total_reviews) || positive + num(q.total_negative);
  if (!REVIEW_LABELS[score] || total < MIN_STEAM_REVIEWS) return null;
  return { score, label: REVIEW_LABELS[score], positivePercent: Math.min(100, Math.round((positive / total) * 100)), total };
}

// ── Spieldauer ───────────────────────────────────────────────────────────────

/** Sekunden → Stunden (unter 1 Std. → 1; null bei fehlenden/unsinnigen Werten) */
function hoursOf(v: unknown): number | null {
  if (typeof v !== "number" || !Number.isFinite(v) || v <= 0) return null;
  return Math.max(1, Math.round(v / 3600));
}

/** IGDB game_time_to_beats (erste Zeile) → Spieldauer in Stunden */
export function parseTimeToBeat(raw: unknown): CardTimeToBeat | null {
  const row = Array.isArray(raw) ? raw[0] : null;
  if (!row || typeof row !== "object") return null;
  const r = row as { hastily?: unknown; normally?: unknown; completely?: unknown };
  const t = { hastily: hoursOf(r.hastily), normally: hoursOf(r.normally), completely: hoursOf(r.completely) };
  return t.hastily === null && t.normally === null && t.completely === null ? null : t;
}

/** "~6 Std. Story" — Hauptwert für die Karte (normal, sonst zügig, sonst komplett) */
export function formatTimeToBeat(t: CardTimeToBeat | null): string | null {
  if (!t) return null;
  if (t.normally !== null) return `~${t.normally} Std. durchgespielt`;
  if (t.hastily !== null) return `~${t.hastily} Std. (zügig)`;
  if (t.completely !== null) return `~${t.completely} Std. (100 %)`;
  return null;
}

/** "2.341" */
export function formatCount(n: number): string {
  return n.toLocaleString("de-DE");
}
