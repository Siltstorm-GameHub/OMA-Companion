// Seiten, die auch ohne Discord-Login sichtbar sein sollen ("Schaufenster" für
// nicht eingeloggte Besucher). Bewusst nur die exakten Übersichtsseiten, keine
// Unterseiten wie /events/series/[id] oder /tournament/[id] — die verlangen
// weiterhin ein Login. Wird sowohl serverseitig (Layout) als auch im Client
// (Navigation/GateLink) genutzt, damit beide dieselbe Definition teilen.
// /community ist nur die Kachel-Übersicht der unteren Leiste (Handy) — reine Links.
export const GUEST_ALLOWED_PATHS = ["/dashboard", "/events", "/leaderboard", "/clip-galerie", "/community", "/wir"];

// OMA Rewind: das Archiv und jede Monatsausgabe (Artikel und Story) sind öffentlich — "Dein Replay"
// (/replay) ist persönlich und bleibt hinter dem Login.
const GUEST_NEWS_PATH = /^\/rewind(\/\d{4}-\d{2}(\/story)?)?$/;

// Wer wir sind (/wir) und die veröffentlichten OMA Stories dazu — das Ziel aller Links von außen
const GUEST_STORY_PATH = /^\/wir\/(wir|jahr-\d{4})$/;

export function isGuestAllowedPath(href: string): boolean {
  const path = href.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  return GUEST_ALLOWED_PATHS.includes(path) || GUEST_NEWS_PATH.test(path) || GUEST_STORY_PATH.test(path);
}

// Teaser-Limits für Gäste: genug, um Lust auf mehr zu machen, der Rest
// (vollständige Rangliste / alle Events) bleibt hinter dem Login.
export const GUEST_LEADERBOARD_LIMIT = 10;
export const GUEST_UPCOMING_EVENTS_LIMIT = 6;
export const GUEST_FINISHED_EVENTS_LIMIT = 3;
