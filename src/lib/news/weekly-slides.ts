import { BRAND } from "@/lib/brand";
import { fill, pick, plural } from "./templates";
import { NEWS_BRAND, type NewsItem, type NewsPerson, type NewsSlide } from "./types";

/**
 * „Dein Replay“ — persönliche Mini-Story über die Vorwoche, ersetzt den früheren Wochenrückblick der Übersicht.
 * Folien: Woche in Zahlen · (Siege/Rang) · (Bestwerte) · Community-Highlight · (Games für dich) ·
 * (Noch offen für dich) · deine nächsten Events.
 * Wer in der Woche nichts gemacht hat, bekommt keine Story (null).
 * Reine Funktion — getestet in weekly-slides.test.ts.
 */

export interface WeekData {
  /** Montag der berichteten Woche (YYYY-MM-DD) */
  weekKey: string;
  /** "7.–13. Dez." */
  label: string;
  name: string;
  /** Eigenes Profilbild (mit Profildesign) fürs Cover */
  me?: NewsPerson;
  events: number;
  wins: number;
  coins: number;
  rankPoints: number;
  posts: number;
  quests: number;
  /** Platz in der Monatsrangliste jetzt und vor einer Woche */
  rank: number | null;
  rankBefore: number | null;
  /** Gewonnene Events der Woche (mit Cover) */
  wonEvents?: { id: string; title: string; game: string | null; image: string | null }[];
  /** Ausschnitt der Monatsrangliste rund um den eigenen Platz */
  rankWindow?: NewsPerson[];
  /** Das stärkste Community-Highlight der Woche */
  highlight: { kicker: string; title: string; text: string; image: string | null; href: string; people?: NewsPerson[] } | null;
  /** Eigene angemeldete Events der nächsten 7 Tage */
  upcoming: { id: string; title: string; startAt: string; game: string | null; image: string | null }[];
  /** Kalenderwoche der berichteten Woche (ISO) */
  week: number;
  /** Persönliche Bestwerte der Woche (neuer Blocks-Rekord, Tipp-Serie, gehaltener Pokal …) */
  bests: { title: string; subtitle?: string; image?: string | null }[];
  /** Neuigkeiten zu den eigenen Spielen (GameSwipe "Am Start"/"Würde ich holen"): Updates, Angebote, Erscheinungen */
  games: NewsItem[];
  /** Was man jetzt noch tun kann (offene Abstimmungen, Quests, Tipps) */
  todos: { title: string; subtitle?: string; href: string; image?: string | null }[];
}

const INTRO = ["Deine Woche bei OMA", "Das war deine Woche", "Kurzer Blick zurück"];
const INTRO_TEXT = ["{label} – mal sehen, was du so getrieben hast.", "Hier ist dein Wochenrückblick, {name}.", "Bereit für deine Zahlen, {name}?"];
const STATS_TITLE = {
  strong: ["Starke Woche!", "Ordentlich abgeliefert", "Da war was los"],
  normal: ["Deine Woche in Zahlen", "Das hast du geschafft", "Fleißig unterwegs"],
};

const BEST_TITLE = ["Neue Bestwerte!", "Du hast dich selbst übertroffen", "Rekordwoche"];
const GAMES_TITLE = ["Neues zu deinen Spielen", "Für dich aus der Gaming-Welt", "Das tut sich bei deinen Games"];
const TODO_TITLE = ["Da geht noch was", "Noch offen für dich", "Nicht vergessen"];

export function hasWeekActivity(d: Pick<WeekData, "events" | "coins" | "rankPoints" | "posts" | "quests">): boolean {
  return d.events + d.coins + d.rankPoints + d.posts + d.quests > 0;
}

export function buildWeeklySlides(d: WeekData): NewsSlide[] | null {
  if (!hasWeekActivity(d)) return null;
  const seed = `week:${d.weekKey}`;
  const say = (key: string, variants: readonly string[], vars: Record<string, string | number> = {}) =>
    fill(pick(`${seed}:${key}`, variants), { label: d.label, name: d.name, ...vars });

  const slides: NewsSlide[] = [];
  slides.push({
    key: "week-cover", kind: "cover", kicker: `${NEWS_BRAND.replay.short} · KW ${d.week} · ${d.label.toUpperCase()}`,
    title: say("intro", INTRO), text: say("intro-text", INTRO_TEXT), accent: BRAND.tealLight, score: 100, memberOnly: true,
    ...(d.me ? { people: [d.me] } : {}),
  });

  const stats = [
    { value: d.events, label: d.events === 1 ? "Event" : "Events" },
    { value: d.coins, label: "Münzen" },
    { value: d.rankPoints, label: "Rang-Punkte" },
    { value: d.quests, label: d.quests === 1 ? "Quest erfüllt" : "Quests erfüllt" },
    { value: d.posts, label: d.posts === 1 ? "Beitrag" : "Beiträge" },
  ].filter(s => s.value > 0);
  const strong = d.events >= 3 || d.wins > 0 || d.rankPoints >= 10;
  slides.push({
    key: "week-stats", kind: "numbers", kicker: "DEINE ZAHLEN",
    title: say("stats", strong ? STATS_TITLE.strong : STATS_TITLE.normal), accent: BRAND.tealLight,
    value: stats[0]?.value, stats, score: 90, memberOnly: true,
  });

  // Siege bzw. Bewegung in der Rangliste — nur wenn es etwas zu feiern gibt
  const climbed = d.rank !== null && d.rankBefore !== null ? d.rankBefore - d.rank : 0;
  if (d.wins > 0 || climbed > 0) {
    const lines: string[] = [];
    if (d.wins > 0) lines.push(`${plural(d.wins, "Sieg", "Siege")} diese Woche.`);
    if (climbed > 0 && d.rank !== null) lines.push(`${plural(climbed, "Platz", "Plätze")} nach oben – jetzt Platz ${d.rank}.`);
    const won = d.wins > 0 ? (d.wonEvents ?? []) : [];
    const ranking = d.wins === 0 && (d.rankWindow?.length ?? 0) > 1;
    slides.push({
      key: "week-rank", kind: ranking ? "ranking" : "personal", kicker: d.wins > 0 ? "DEINE SIEGE" : "DEIN AUFSTIEG",
      title: d.wins > 0 ? (d.wins === 1 ? "Sieg!" : `${d.wins} Siege!`) : `Platz ${d.rank}`,
      text: lines.join(" "), accent: "#fbbf24", score: 80, memberOnly: true,
      // Siege: die gewonnenen Events mit Cover; nur Aufstieg: die Rangliste rund um dich
      image: won[0]?.image ?? null,
      ...(won.length > 0 ? { items: won.slice(0, 3).map<NewsItem>(e => ({ title: e.title, subtitle: e.game ?? undefined, image: e.image, badge: "1. Platz", href: `/tournament/${e.id}` })) } : {}),
      ...(ranking ? { people: d.rankWindow } : won.length === 0 && d.me ? { people: [d.me] } : {}),
      cta: { label: "Zur Rangliste", href: "/leaderboard" },
    });
  }

  if (d.bests.length > 0) {
    slides.push({
      key: "week-best", kind: "record", kicker: "DEINE BESTWERTE",
      title: d.bests.length === 1 ? d.bests[0].title : say("best", BEST_TITLE),
      text: d.bests.length === 1 ? d.bests[0].subtitle : undefined, accent: "#fb923c",
      image: d.bests.find(b => b.image)?.image ?? null,
      items: d.bests.length > 1 || d.bests[0].image ? d.bests.slice(0, 3).map(b => ({ title: b.title, subtitle: b.subtitle, image: b.image })) : undefined,
      score: 75, memberOnly: true,
    });
  }

  if (d.highlight) {
    slides.push({
      key: "week-highlight", kind: "winners", kicker: d.highlight.kicker, title: d.highlight.title, text: d.highlight.text,
      accent: "#f472b6", image: d.highlight.image, cta: { label: "Ansehen", href: d.highlight.href }, score: 70,
      ...(d.highlight.people?.length ? { people: d.highlight.people } : {}),
    });
  }

  if (d.games.length > 0) {
    slides.push({
      key: "week-games", kind: "game", kicker: "FÜR DICH · GAMES", title: say("games", GAMES_TITLE),
      text: "Zu Spielen, die du in GameSwipe markiert hast.", accent: "#60a5fa", image: d.games[0].image ?? null,
      items: d.games.slice(0, 3), score: 65, memberOnly: true,
    });
  }

  if (d.todos.length > 0) {
    slides.push({
      key: "week-todo", kind: "todo", kicker: "NOCH OFFEN FÜR DICH", title: say("todo", TODO_TITLE),
      text: "Hier kannst du noch Münzen holen.", accent: "#34d399",
      image: d.todos.find(t => t.image)?.image ?? null,
      items: d.todos.slice(0, 3).map(t => ({ title: t.title, subtitle: t.subtitle, href: t.href, image: t.image })),
      cta: { label: "Los geht's", href: d.todos[0].href }, score: 62, memberOnly: true,
    });
  }

  if (d.upcoming.length > 0) {
    slides.push({
      key: "week-next", kind: "outlook", kicker: "DEINE NÄCHSTEN EVENTS", title: d.upcoming.length === 1 ? "Gleich geht's weiter" : "Deine Woche wird voll",
      accent: BRAND.tealLight, image: d.upcoming[0].image,
      items: d.upcoming.slice(0, 3).map<NewsItem>(e => ({
        title: e.title, image: e.image, href: `/tournament/${e.id}`,
        subtitle: [new Intl.DateTimeFormat("de-DE", { weekday: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }).format(new Date(e.startAt)) + " Uhr", e.game].filter(Boolean).join(" · "),
      })),
      score: 60, memberOnly: true,
    });
  } else {
    slides.push({
      key: "week-next", kind: "outro", kicker: "UND JETZT?", title: "Neue Woche, neue Events",
      text: "Schau, was ansteht, und sichere dir deinen Platz.", accent: BRAND.tealLight,
      cta: { label: "Zu den Events", href: "/events" }, score: 60, memberOnly: true,
    });
  }
  // Abschiedssatz der Marke auf der letzten Folie, alle Folien als "Replay" kennzeichnen
  const last = slides[slides.length - 1];
  last.text = [last.text, NEWS_BRAND.replay.signOff].filter(Boolean).join(" ");
  return slides.map(x => ({ ...x, series: "replay" as const }));
}
