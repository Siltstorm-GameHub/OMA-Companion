import { BRAND } from "@/lib/brand";
import { T, fill, joinNames, pick, plural, trendOf } from "./templates";
import { NEWS_BRAND, NEWS_MONTHS, newsSlug, type GameNewsItem, type NewsItem, type NewsPerson, type NewsSlide } from "./types";

/**
 * Folien von „OMA Rewind“ (Monatsausgabe) — reine Funktion, getestet in monthly-slides.test.ts.
 *
 * Aufbau: Cover · Zahlen · (Folien nach Nachrichtenwert, höchstens MAX_MIDDLE) · Ausblick · Dein Monat · Schluss.
 * Folien ohne Inhalt entstehen gar nicht erst — so sieht jede Ausgabe anders aus.
 *
 * Öffentliche Fassung (Gäste, Stream-Overlay, Video): ohne persönliche Folie, und wer Bildkarten
 * abgeschaltet hat (User.shareCardHidden), erscheint als "Mitglied" ohne Bild.
 */

export interface MonthNumbers {
  events: number;
  activeMembers: number;
  coins: number;
  rankPoints: number;
  newMembers: number;
}

export interface MonthWinnerEvent {
  eventId: string;
  title: string;
  game: string | null;
  image: string | null;
  participants: number;
  winners: NewsPerson[];
}

export interface MonthTrophy {
  trophy: string;
  title: string;
  color: string;
  /** Pokal-Bild (absolute Adresse) */
  icon?: string;
  holders: NewsPerson[];
  /** "new" = neuer Halter, "defended" = im Monat verteidigt */
  kind: "new" | "defended";
  defenses: number;
}

export interface MonthClip {
  status: "voting" | "finished";
  /** Abstimmungsende (ISO) */
  votingEndsAt: string;
  nominations: number;
  /** Bei laufender Abstimmung: die meistgewählten bzw. ersten Nominierungen */
  top: { title: string; image: string | null }[];
  winner: { title: string; image: string | null; url: string; credit: string } | null;
}

export interface MonthRecord {
  label: string;
  value: string;
  person?: NewsPerson;
}

export interface MonthReport {
  id: string;
  title: string;
  excerpt: string;
  image: string | null;
  author: NewsPerson;
}

export interface MonthPoll {
  question: string;
  total: number;
  options: { label: string; votes: number }[];
}

export interface MonthOutlookEvent {
  id: string;
  title: string;
  startAt: string;
  game: string | null;
  image: string | null;
}

/** Umgesetzt in der App (Roadmap-Punkte und Update-Meldungen des Monats). */
export interface MonthAppUpdate {
  title: string;
  text?: string;
  /** Wessen Community-Idee dahintersteckt */
  ideaBy?: NewsPerson[];
}

/** Gemeinsamer Erfolg: "100. Event", "1 Jahr dabei", neuer Gameserver … */
export interface MonthMilestone {
  title: string;
  subtitle?: string;
  people?: NewsPerson[];
  /** Großer Meilenstein der ganzen Community (Event- bzw. Mitgliederzahl) */
  big?: boolean;
  href?: string;
  /** Bild, z. B. das Cover des Jubiläums-Events */
  image?: string | null;
}

export interface MonthData {
  year: number;
  month: number;
  numbers: MonthNumbers;
  previous: MonthNumbers | null;
  topGame: { name: string; image: string | null; events: number } | null;
  winners: MonthWinnerEvent[];
  trophies: MonthTrophy[];
  /** Top 3 nach Rang-Punkten des Monats (note = "+X Rang-Punkte") */
  ranking: NewsPerson[];
  clip: MonthClip | null;
  records: MonthRecord[];
  newMembers: NewsPerson[];
  /** Die Aktivsten des Monats (nach Events) — Gesichter auf Cover, Zahlen und Schluss */
  active?: NewsPerson[];
  /** Ein aktives Mitglied fürs Spotlight (rotiert, falls niemand neu ist) */
  spotlight: { person: NewsPerson; events: number } | null;
  report: MonthReport | null;
  poll: MonthPoll | null;
  outlook: MonthOutlookEvent[];
  appUpdates: MonthAppUpdate[];
  /** Behobene Fehler im Monat (Roadmap-Meldungen "fix") */
  appFixes: number;
  milestones: MonthMilestone[];
}

export interface PersonalMonth {
  name: string;
  /** Profilbild und -design auf der Folie "Dein Monat" */
  person?: NewsPerson;
  events: number;
  wins: number;
  coins: number;
  rankPoints: number;
  rank: number | null;
  quests: number;
}

export interface MonthlySlideOptions {
  audience: "member" | "public";
  personal?: PersonalMonth | null;
  hiddenKeys?: string[];
  /** Im Januar: Hinweis auf den Jahresrückblick des Vorjahres auf der Schlussfolie. */
  yearReview?: number | null;
  /** Fortlaufende Nummer der Ausgabe ("Rewind #3") */
  issueNumber?: number | null;
}

/** Höchstens so viele Folien zwischen Zahlen und Ausblick. */
export const MAX_MIDDLE = 10;
/** Höchstens so viele Games-Folien je Ausgabe. */
export const MAX_GAME_SLIDES = 3;

const ACCENT = {
  teal: BRAND.tealLight, gold: "#fbbf24", violet: "#a78bfa", blue: "#60a5fa", pink: "#f472b6", green: "#34d399", orange: "#fb923c",
};

/** Öffentliche Fassung: abgeschaltete Personen anonymisieren. */
export function publicPerson(p: NewsPerson, audience: "member" | "public"): NewsPerson {
  if (audience === "member" || !p.hidden) return p;
  return { ...p, id: "", name: "Mitglied", image: null, look: undefined };
}

export function buildMonthlySlides(data: MonthData, games: GameNewsItem[], opts: MonthlySlideOptions): NewsSlide[] {
  const monthName = NEWS_MONTHS[data.month - 1];
  const seed = newsSlug(data.year, data.month);
  const say = <V extends readonly string[]>(key: string, variants: V, vars: Record<string, string | number> = {}) =>
    fill(pick(`${seed}:${key}`, variants), { month: monthName, ...vars });
  const person = (p: NewsPerson) => publicPerson(p, opts.audience);
  const names = (ps: NewsPerson[]) => joinNames(ps.map(p => person(p).name));

  const middle: NewsSlide[] = [];

  // ── Turnier- und Event-Sieger ──
  if (data.winners.length > 0) {
    const top = [...data.winners].sort((a, b) => b.participants - a.participants).slice(0, 4);
    const single = data.winners.length === 1;
    middle.push({
      key: "winners", kind: "winners", kicker: "SIEGER DES MONATS",
      title: single ? say("winners", T.winnersTitle.one, { names: names(top[0].winners) }) : say("winners", T.winnersTitle.many),
      text: say("winners-text", T.winnersText, { count: data.winners.length }),
      accent: ACCENT.gold, image: top[0].image,
      items: top.map<NewsItem>(e => ({
        title: e.title, subtitle: [e.game, plural(e.participants, "Teilnehmer", "Teilnehmende")].filter(Boolean).join(" · "),
        image: e.image, href: `/tournament/${e.eventId}`, people: e.winners.map(person),
      })),
      cta: { label: "Zu den Ergebnissen", href: "/events" },
      score: 80 + Math.min(15, data.winners.length * 3),
    });
  }

  // ── Wanderpokale ──
  for (const t of data.trophies.slice(0, 2)) {
    const n = names(t.holders);
    middle.push({
      key: `trophy-${t.trophy}`, kind: "trophy", kicker: "WANDERPOKAL",
      title: t.kind === "new" ? say(`trophy-${t.trophy}`, T.trophyNew, { names: n }) : say(`trophy-${t.trophy}`, T.trophyDefended, { names: n, n: t.defenses }),
      text: say(`trophy-text-${t.trophy}`, T.trophyText, { trophy: t.title }),
      accent: t.color, people: t.holders.map(person), value: t.kind === "defended" ? t.defenses : undefined, image: t.icon ?? null,
      cta: { label: "Zur Pokalvitrine", href: "/leaderboard#pokalvitrine" },
      score: t.kind === "new" ? 78 : 60 + Math.min(20, t.defenses * 4),
    });
  }

  // ── Rangliste des Monats ──
  if (data.ranking.length > 0) {
    middle.push({
      key: "ranking", kind: "ranking", kicker: "RANGLISTE",
      title: say("ranking", T.rankingTitle), text: say("ranking-text", T.rankingText),
      accent: ACCENT.violet, people: data.ranking.slice(0, 3).map(person),
      cta: { label: "Zur Rangliste", href: "/leaderboard" },
      score: 70,
    });
  }

  // ── Clip des Monats: erst "Jetzt abstimmen", nach der Auswertung der Gewinner ──
  if (data.clip) {
    const c = data.clip;
    if (c.status === "finished" && c.winner) {
      middle.push({
        key: "clip", kind: "clip", kicker: "CLIP DES MONATS",
        title: say("clip", T.clipWinner), text: `„${c.winner.title}“ – ${c.winner.credit}`,
        accent: ACCENT.pink, image: c.winner.image,
        cta: { label: "Clip ansehen", href: "/clip-des-monats" },
        score: 85,
      });
    } else if (c.status === "voting") {
      const until = new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "long", timeZone: "Europe/Berlin" }).format(new Date(c.votingEndsAt));
      middle.push({
        key: "clip", kind: "clip", kicker: "CLIP DES MONATS",
        title: say("clip", T.clipVoting), text: say("clip-text", T.clipVotingText, { count: c.nominations, until }),
        accent: ACCENT.pink, image: c.top[0]?.image ?? null,
        items: c.top.slice(0, 3).map(n => ({ title: n.title, image: n.image })),
        cta: { label: "Jetzt abstimmen", href: "/clip-des-monats" },
        score: 88,
      });
    }
  }

  // ── Rekorde ──
  if (data.records.length > 0) {
    middle.push({
      key: "records", kind: "record", kicker: "BESTWERTE",
      title: say("records", T.recordTitle), accent: ACCENT.orange,
      items: data.records.slice(0, 3).map(r => ({ title: r.value, subtitle: r.person ? `${r.label} · ${person(r.person).name}` : r.label, people: r.person ? [person(r.person)] : undefined })),
      score: 55,
    });
  }

  // ── Spotlight: neue Mitglieder, sonst ein aktives Mitglied ──
  if (data.newMembers.length > 0) {
    middle.push({
      key: "spotlight", kind: "spotlight", kicker: "SPOTLIGHT",
      title: say("spotlight", T.spotlightNew), text: say("spotlight-text", T.spotlightNewText, { count: data.newMembers.length }),
      accent: ACCENT.green, people: data.newMembers.slice(0, 6).map(person),
      score: 50,
    });
  } else if (data.spotlight) {
    middle.push({
      key: "spotlight", kind: "spotlight", kicker: "SPOTLIGHT",
      title: say("spotlight", T.spotlightPick), text: say("spotlight-text", T.spotlightPickText, { events: plural(data.spotlight.events, "Event", "Events") }),
      accent: ACCENT.green, people: [person(data.spotlight.person)],
      score: 45,
    });
  }

  // ── Aus der Redaktion ──
  if (data.report) {
    const r = data.report;
    middle.push({
      key: "report", kind: "report", kicker: "AUS DER REDAKTION",
      title: r.title, text: r.excerpt, accent: ACCENT.blue, image: r.image, people: [person(r.author)],
      cta: { label: "Beitrag lesen", href: "/community-board" },
      score: 48,
    });
  }

  // ── Neu in der App ──
  if (data.appUpdates.length > 0) {
    const credited = data.appUpdates.flatMap(u => u.ideaBy ?? []);
    middle.push({
      key: "app", kind: "app", kicker: "NEU IN DER APP",
      title: data.appUpdates.length === 1 ? data.appUpdates[0].title : say("app", T.appTitle, { count: data.appUpdates.length }),
      text: [
        credited.length > 0 ? `Danke für die Ideen, ${names(credited.slice(0, 3))}!` : say("app-text", T.appText),
        data.appFixes > 0 ? `Dazu ${plural(data.appFixes, "Fehler", "Fehler")} behoben.` : "",
      ].filter(Boolean).join(" "),
      accent: ACCENT.blue,
      items: data.appUpdates.slice(0, 4).map(u => ({
        title: u.title, subtitle: u.ideaBy?.length ? `Idee von ${names(u.ideaBy)}` : u.text, people: u.ideaBy?.map(person),
      })),
      cta: { label: "Zur Roadmap", href: "/community-board/roadmap" },
      score: 74 + Math.min(10, data.appUpdates.length * 2),
    });
  }

  // ── Meilensteine ──
  if (data.milestones.length > 0) {
    const big = data.milestones.find(m => m.big);
    middle.push({
      key: "milestones", kind: "milestone", kicker: "MEILENSTEINE",
      title: big ? big.title : say("milestones", T.milestonesTitle),
      text: big ? big.subtitle : say("milestones-text", T.milestonesText),
      accent: ACCENT.gold, image: big?.image ?? null,
      ...(big?.people?.length ? { faces: big.people.map(person) } : {}),
      items: data.milestones.filter(m => m !== big).slice(0, 4).map(m => ({
        title: m.title,
        subtitle: m.subtitle ?? (m.people ? names(m.people.slice(0, 3)) + (m.people.length > 3 ? ` und ${m.people.length - 3} weitere` : "") : undefined),
        people: m.people?.slice(0, 6).map(person), href: m.href,
      })),
      score: big ? 82 : 47,
    });
  }

  // ── Umfrage ──
  if (data.poll && data.poll.total >= 3) {
    const p = data.poll;
    middle.push({
      key: "poll", kind: "poll", kicker: "COMMUNITY-STIMME",
      title: p.question, text: say("poll", T.pollTitle) + ` · ${plural(p.total, "Stimme", "Stimmen")}`, accent: ACCENT.teal,
      stats: p.options.slice(0, 4).map(o => ({ value: p.total > 0 ? Math.round((o.votes / p.total) * 100) : 0, label: o.label })),
      score: 40,
    });
  }

  // ── Games-News (höchstens MAX_GAME_SLIDES Folien) ──
  middle.push(...gameSlides(games, seed));

  // Nach Nachrichtenwert sortieren, ausgeblendete und überzählige weglassen
  const hidden = new Set(opts.hiddenKeys ?? []);
  const chosen = middle.filter(s => !hidden.has(s.key)).sort((a, b) => b.score - a.score).slice(0, MAX_MIDDLE);
  // Games-Folien gesammelt ans Ende des Mittelteils, damit die Community vorne steht
  const community = chosen.filter(s => s.kind !== "game");
  const gameBlock = chosen.filter(s => s.kind === "game");

  const slides: NewsSlide[] = [];
  const trend = trendOf(data.numbers.events, data.previous?.events);
  // Gesichter: die Aktivsten, öffentlich ohne die, die Bildkarten abgeschaltet haben
  const faces = (data.active ?? []).filter(p => opts.audience === "member" || !p.hidden).map(person);
  const facesOf = (n: number) => (faces.length >= 3 ? { faces: faces.slice(0, n) } : {});
  const issueKicker = `${NEWS_BRAND.rewind.short}${opts.issueNumber ? ` #${opts.issueNumber}` : ""} · ${monthName.toUpperCase()} ${data.year}`;
  slides.push({
    key: "cover", kind: "cover", kicker: issueKicker,
    title: say("cover", T.coverTitle), text: say("cover-text", T.coverText),
    accent: ACCENT.teal, image: data.topGame?.image ?? null, score: 100, ...facesOf(8),
  });
  slides.push({
    key: "numbers", kind: "numbers", kicker: "DER MONAT IN ZAHLEN",
    title: say("numbers", T.numbersTitle[trend]), accent: ACCENT.teal,
    value: data.numbers.events,
    stats: [
      { value: data.numbers.events, label: data.numbers.events === 1 ? "Event" : "Events", delta: delta(data.numbers.events, data.previous?.events) },
      { value: data.numbers.activeMembers, label: "aktive Mitglieder", delta: delta(data.numbers.activeMembers, data.previous?.activeMembers) },
      { value: data.numbers.coins, label: "Münzen verdient", delta: null },
      { value: data.numbers.rankPoints, label: "Rang-Punkte vergeben", delta: null },
    ],
    text: data.topGame ? `Meistgespielt: ${data.topGame.name} (${plural(data.topGame.events, "Event", "Events")})` : undefined,
    image: data.topGame?.image ?? null,
    score: 95, ...facesOf(10),
  });
  slides.push(...community, ...gameBlock);

  if (data.outlook.length > 0 && !hidden.has("outlook")) {
    slides.push({
      key: "outlook", kind: "outlook", kicker: "AUSBLICK",
      title: say("outlook", T.outlookTitle), text: say("outlook-text", T.outlookText), accent: ACCENT.teal,
      image: data.outlook[0].image,
      items: data.outlook.slice(0, 4).map(e => ({
        title: e.title, image: e.image, href: `/tournament/${e.id}`,
        subtitle: [new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }).format(new Date(e.startAt)) + " Uhr", e.game].filter(Boolean).join(" · "),
      })),
      cta: { label: "Zu den Events", href: "/events" },
      score: 60,
    });
  }

  const p = opts.audience === "member" ? opts.personal : null;
  if (p && (p.events > 0 || p.coins > 0 || p.rankPoints > 0)) {
    const stats = [
      { value: p.events, label: p.events === 1 ? "Event" : "Events" },
      { value: p.wins, label: p.wins === 1 ? "Sieg" : "Siege" },
      { value: p.rankPoints, label: "Rang-Punkte" },
      { value: p.coins, label: "Münzen" },
      { value: p.quests, label: p.quests === 1 ? "Quest" : "Quests" },
    ].filter(s => s.value > 0);
    slides.push({
      key: "personal", kind: "personal", kicker: "DEIN MONAT",
      title: p.rank ? `Platz ${p.rank} im ${monthName}` : `Stark, ${p.name}!`,
      text: p.rank && p.rank <= 3 ? "Ganz vorne mit dabei!" : "Danke, dass du dabei warst.",
      accent: ACCENT.violet, stats, memberOnly: true, score: 90,
      ...(p.person ? { people: [{ ...p.person, note: p.rank ? `Platz ${p.rank}` : undefined }] } : {}),
    });
  }

  slides.push({
    key: "outro", kind: "outro", kicker: issueKicker,
    title: say("outro", T.outroTitle),
    text: opts.yearReview ? `Und: Dein Jahresrückblick ${opts.yearReview} ist da!` : `${say("outro-text", T.outroText)} ${NEWS_BRAND.rewind.signOff}`,
    accent: ACCENT.teal, image: data.topGame?.image ?? null, ...facesOf(10),
    cta: opts.yearReview
      ? { label: `Mein Jahr ${opts.yearReview} ansehen`, href: `/profile/rueckblick/story?year=${opts.yearReview}` }
      : opts.audience === "public" ? { label: "Mitglied werden", href: "/login" } : { label: "Zu den Events", href: "/events" },
    score: 100,
  });
  return slides;
}

function delta(now: number, before: number | null | undefined): number | null {
  return before === null || before === undefined ? null : now - before;
}

/** Gratis-Aktionen, die beim Ansehen schon abgelaufen sind, fallen weg (Ausgabe vom 1., angesehen am 10.). */
export function activeGameNews(games: GameNewsItem[], now: Date): GameNewsItem[] {
  return games.filter(g => g.kind !== "free" || !g.freeUntil || new Date(g.freeUntil).getTime() > now.getTime());
}

/** Games-Folien: Gratis · Updates eurer Spiele · Sonstiges (Abo, Neuerscheinungen, Trends, Sales). */
export function gameSlides(games: GameNewsItem[], seed: string): NewsSlide[] {
  const say = <V extends readonly string[]>(key: string, variants: V) => pick(`${seed}:${key}`, variants);
  const toItem = (g: GameNewsItem): NewsItem => ({
    title: g.kind === "update" ? g.title : g.name,
    subtitle: [g.kind === "update" ? g.name : g.subtitle ?? g.title, g.source].filter(Boolean).join(" · "),
    image: g.image, href: g.url ?? undefined,
    badge: g.community ? "Spielt ihr" : g.interest ? `${g.interest} von euch wollen es` : undefined,
  });
  const relevance = (g: GameNewsItem) => (g.community ? 100 : 0) + (g.interest ?? 0);
  const out: NewsSlide[] = [];
  const free = games.filter(g => g.kind === "free").sort((a, b) => relevance(b) - relevance(a));
  const updates = games.filter(g => g.kind === "update").sort((a, b) => relevance(b) - relevance(a));
  const more = games.filter(g => g.kind !== "free" && g.kind !== "update").sort((a, b) => relevance(b) - relevance(a));
  if (free.length > 0) {
    out.push({
      key: "game-free", kind: "game", kicker: "GAMES · GRATIS", title: say("gfree", T.gamesFree),
      text: "Kostenlos im Store – nur für kurze Zeit.", accent: ACCENT.green, image: free[0].image,
      items: free.slice(0, 3).map(toItem), score: 66,
    });
  }
  if (updates.length > 0) {
    out.push({
      key: "game-updates", kind: "game", kicker: "GAMES · UPDATES", title: say("gupd", T.gamesUpdates),
      text: "Aus den offiziellen Steam-Meldungen der Spiele, die ihr spielt oder euch wünscht.", accent: ACCENT.blue, image: updates[0].image,
      items: updates.slice(0, 3).map(toItem), score: 64,
    });
  }
  if (more.length > 0) {
    out.push({
      key: "game-more", kind: "game", kicker: "GAMES · NEU & ANGESAGT", title: say("gmore", T.gamesMore),
      accent: ACCENT.orange, image: more[0].image, items: more.slice(0, 3).map(toItem), score: 52,
    });
  }
  return out.slice(0, MAX_GAME_SLIDES);
}

/** Runde Zahlen, die als Meilenstein gefeiert werden. */
const MILESTONES = [10, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500, 750, 1000];

/** Höchste Meilenstein-Zahl, die im Zeitraum überschritten wurde (vorher < m ≤ nachher), sonst null. */
export function crossedMilestone(before: number, after: number): number | null {
  const marks = [...MILESTONES];
  for (let m = 1500; m <= after; m += 500) marks.push(m);
  const hit = marks.filter(m => before < m && m <= after);
  return hit.length > 0 ? hit[hit.length - 1] : null;
}

/** Wer kommt in der Ausgabe vor? (für "Du bist diesmal dabei!") */
export function featuredUserIds(slides: NewsSlide[]): Set<string> {
  const ids = new Set<string>();
  for (const s of slides) {
    if (s.memberOnly) continue;
    for (const p of s.people ?? []) ids.add(p.id);
    for (const i of s.items ?? []) for (const p of i.people ?? []) ids.add(p.id);
  }
  return ids;
}

