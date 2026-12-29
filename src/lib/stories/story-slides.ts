import { fmt, plural } from "@/lib/news/templates";
import type { NewsPerson, NewsSlide } from "@/lib/news/types";
import { lookFallbackImage } from "./looks";
import { STORY_WIDE, type StoryEdits } from "./types";

/**
 * Folien der OMA Stories (reine Funktionen, getestet in stories.test.ts). Texte richten sich an Leute, die uns
 * nicht kennen: keine Rang-Punkte, keine Münzen, keine Insider ohne Erklärung. Alle Personen, die hier ankommen,
 * haben zugestimmt (story-data.ts filtert).
 */

const TEAL = "#2dd4bf", ORANGE = "#fb923c", VIOLET = "#a78bfa", GOLD = "#fbbf24", ROSE = "#fb7185", BLUE = "#60a5fa";

/** Anzeige von Links in Bildern (nicht klickbar) */
export const STORY_LINK = "oma-app.de/wir";

export interface StoryGame { name: string; events: number; image: string | null }

export interface WirData {
  /** Zahlen der letzten 90 Tage */
  events: number;
  players: number;
  games: StoryGame[];
  gameCount: number;
}

export interface YearData {
  year: number;
  /** Beginn der Zählung mitten im Jahr (Neustart der App), z. B. "November" — null = ganzes Jahr */
  countedSince: string | null;
  /** Eigenes Event-Bild fürs Titelbild — bewusst kein Spiel-Cover: Das Titelbild soll uns zeigen, nicht ein Spiel */
  coverImage: string | null;
  events: number;
  players: number;
  gameCount: number;
  voiceHours: number;
  games: StoryGame[];
  topMonth: { name: string; events: number } | null;
  biggest: { title: string; image: string | null; date: string; players: number }[];
  winners: { title: string; image: string | null; people: NewsPerson[] }[];
  clips: { title: string; image: string | null; by: string }[];
  faces: NewsPerson[];
}

const slide = (s: Omit<NewsSlide, "series" | "score">): NewsSlide => ({ ...s, series: "community", score: 0 });

const gameItems = (games: StoryGame[]) => games.slice(0, 4).map(g => ({ title: g.name, subtitle: plural(g.events, "Event", "Events"), image: g.image }));

export function buildWirSlides(d: WirData): NewsSlide[] {
  const out: NewsSlide[] = [
    slide({
      key: "cover", kind: "cover", kicker: "WER WIR SIND", accent: TEAL, title: "Zocken ohne Druck.",
      text: "Wir sind die Old Masters Allies, eine Gaming-Community für alle, die mitten im Leben stehen.",
    }),
    slide({
      key: "werte", kind: "app", kicker: "WAS UNS WICHTIG IST", accent: ORANGE, title: "Erst das Leben, dann das Spiel",
      items: [
        { title: "Privatleben geht vor", subtitle: "Familie, Job oder einfach müde? Kein Problem." },
        { title: "Kein eSport, kein Muss", subtitle: "Niemand muss gut sein oder ständig da sein." },
        { title: "Gemeinsame Zeit", subtitle: "Lustige Gespräche zählen mehr als der Sieg." },
      ],
    }),
    slide({
      key: "anfang", kind: "spotlight", kicker: "WIE ES ANFING", accent: VIOLET, title: "Zwei Ideen, eine Community",
      text: "Die einen streamten auf Twitch, die anderen trommelten Leute zum Zocken zusammen. Dann kam die Frage: Warum machen wir das getrennt?",
    }),
    slide({
      key: "logo", kind: "spotlight", kicker: "UNSER LOGO", accent: GOLD, title: "Warum Hirsch und Fernseher?",
      text: "Der Hirsch ist erhaben und muss niemandem etwas beweisen. Der Fernseher steht für unseren Streaming-Kanal.",
      people: [{ id: "", name: "Hirsch + TV", image: "/brand/logo-512.png" }],
    }),
  ];
  if (d.games.length > 0) out.push(slide({
    key: "spiele", kind: "game", kicker: "WAS WIR SPIELEN", accent: ROSE, title: "Quer durch alle Genres",
    text: "Das lief bei uns zuletzt am häufigsten.", items: gameItems(d.games), image: d.games[0].image,
  }));
  out.push(slide({
    key: "programm", kind: "app", kicker: "WAS BEI UNS LÄUFT", accent: BLUE, title: "Irgendwas geht immer",
    items: [
      { title: "Turniere und Ligen", subtitle: "Vom Shooter bis zum Partyspiel" },
      { title: "Level-UP-League", subtitle: "Jeden Monat ein Spiel, das alle zusammen wählen" },
      { title: "Streams und Clips", subtitle: "Live auf Twitch, die besten Momente zur Wahl" },
      { title: "Eine eigene App", subtitle: "Selbst gebaut, mit allen Events an einem Ort" },
    ],
  }));
  if (d.events > 0) out.push(slide({
    key: "zahlen", kind: "numbers", kicker: "DIE LETZTEN 90 TAGE", accent: TEAL, title: "So viel war los",
    stats: [{ value: d.events, label: "Events" }, { value: d.players, label: "Mitspieler" }, { value: d.gameCount, label: "verschiedene Spiele" }],
  }));
  out.push(slide({
    key: "outro", kind: "outro", kicker: "MACH MIT", accent: TEAL, title: "Komm vorbei!",
    text: "Schau in unseren Discord, sag Hallo und spiel mit, wenn du Lust hast.", cta: { label: STORY_LINK, href: "/wir" },
  }));
  return out;
}

export function buildYearSlides(d: YearData): NewsSlide[] {
  const out: NewsSlide[] = [slide({
    key: "cover", kind: "cover", kicker: "JAHRESRÜCKBLICK", accent: TEAL, title: `Unser Jahr ${d.year}`,
    text: "Was wir bei den Old Masters Allies zusammen gespielt und erlebt haben.",
    image: d.coverImage,
  })];
  if (d.events > 0) out.push(slide({
    key: "zahlen", kind: "numbers", kicker: "DAS JAHR IN ZAHLEN", accent: ORANGE, title: "Zusammen gezockt",
    text: d.countedSince ? `Gezählt seit dem Neustart unserer App im ${d.countedSince}.` : undefined,
    stats: [
      { value: d.events, label: "Events" }, { value: d.players, label: "Mitspieler" },
      { value: d.gameCount, label: "verschiedene Spiele" },
      ...(d.voiceHours > 0 ? [{ value: d.voiceHours, label: "Stunden im Voice-Chat" }] : []),
    ],
  }));
  if (d.games.length > 0) out.push(slide({
    key: "spiele", kind: "game", kicker: "MEISTGESPIELT", accent: ROSE, title: `${d.games[0].name} war unser Dauerbrenner`,
    items: gameItems(d.games), image: d.games[0].image,
  }));
  if (d.topMonth) out.push(slide({
    key: "monat", kind: "record", kicker: "STÄRKSTER MONAT", accent: GOLD, value: d.topMonth.events, title: `Events allein im ${d.topMonth.name}`,
  }));
  if (d.biggest.length > 0) out.push(slide({
    key: "momente", kind: "game", kicker: "GROSSE ABENDE", accent: BLUE, title: "Da waren die meisten dabei",
    items: d.biggest.slice(0, 4).map(b => ({ title: b.title, subtitle: `${b.date} · ${plural(b.players, "Mitspieler", "Mitspieler")}`, image: b.image })),
  }));
  if (d.winners.length > 0) out.push(slide({
    key: "sieger", kind: "winners", kicker: "SIEGER DES JAHRES", accent: GOLD, title: "Sie haben abgeräumt",
    items: d.winners.slice(0, 4).map(w => ({ title: w.title, image: w.image, people: w.people })),
  }));
  if (d.clips.length > 0) out.push(slide({
    key: "clips", kind: "game", kicker: "CLIPS DES JAHRES", accent: VIOLET, title: "Von der Community gewählt",
    items: d.clips.slice(0, 4).map(c => ({ title: c.title, subtitle: c.by, image: c.image })), image: d.clips[0].image,
  }));
  if (d.players > 0) out.push(slide({
    key: "danke", kind: "spotlight", kicker: "DANKE", accent: ROSE, title: "Ohne euch wär’s still gewesen",
    text: `Danke an alle ${fmt(d.players)} Mitspieler und an alle, die zugeschaut haben.`,
    ...(d.faces.length > 0 ? { faces: d.faces } : {}),
  }));
  out.push(slide({
    key: "outro", kind: "outro", kicker: "MACH MIT", accent: TEAL, title: `Auf ${d.year + 1}!`,
    text: "Neue Leute sind bei uns immer willkommen. Komm in unseren Discord und spiel mit.", cta: { label: STORY_LINK, href: "/wir" },
  }));
  return out;
}

/** Folien, bei denen Admins Mitglieder auswählen können */
export const PICK_PEOPLE_SLIDES = new Set(["anfang"]);
/** Folien, die immer dabei sind */
export const LOCKED_SLIDES = new Set(["cover", "outro"]);

/** Folien ohne Zahlen, Liste oder Personen haben Platz für ein eigenes Bild. */
export function canHaveImage(s: NewsSlide): boolean {
  return !s.stats?.length && !s.items?.length && !s.people?.length && s.value === undefined;
}

/** Legt die Anpassungen der Admins über die Vorlage. `people`: zustimmende Mitglieder nach ID. */
export function applyEdits(slides: NewsSlide[], edits: StoryEdits, people: Map<string, NewsPerson>, opts: { withHidden?: boolean } = {}): NewsSlide[] {
  return slides
    .filter(s => opts.withHidden || LOCKED_SLIDES.has(s.key) || !edits[s.key]?.hidden)
    .map(original => {
      const e = edits[original.key] ?? {};
      const look = e.look ?? edits[STORY_WIDE]?.look ?? "klassisch";
      const s: NewsSlide = look === "klassisch" ? original : { ...original, look };
      const picked = PICK_PEOPLE_SLIDES.has(s.key) ? (e.people ?? []).map(id => people.get(id)).filter((p): p is NewsPerson => !!p) : [];
      const out: NewsSlide = {
        ...s,
        ...(e.title ? { title: e.title } : {}),
        ...(e.text ? { text: e.text } : {}),
        ...(e.stats && s.stats ? { stats: s.stats.map(x => ({ ...x, value: e.stats![x.label] ?? x.value })) } : {}),
        ...(picked.length > 0 ? { people: picked } : {}),
      };
      if (canHaveImage(out)) {
        if (e.image) return { ...out, image: e.image, ownImage: true };
        if (!out.image && !out.faces?.length) return { ...out, image: lookFallbackImage(look, s.key) };
      }
      return out;
    });
}

export interface StoryCaptions { instagram: string; tiktok: string; youtubeTitle: string; youtubeText: string }

/** Auch für die Beitragstexte im Teilen-Dialog (share-card/share-caption.ts) */
export const STORY_TAGS = "#oldmastersallies #gaming #zocken #gamingcommunity #discord";

/** Begleittexte zum Kopieren — aus den fertigen Folien, damit sie zu den Anpassungen passen. */
export function buildCaptions(slides: NewsSlide[]): StoryCaptions {
  const cover = slides.find(s => s.key === "cover");
  const title = cover?.title ?? "Old Masters Allies";
  const intro = cover?.text ?? "";
  const stats = slides.find(s => s.kind === "numbers");
  const facts = stats?.stats?.map(x => `• ${fmt(x.value)} ${x.label}`).join("\n") ?? "";
  const factsBlock = facts ? `${stats?.text ? `${stats.text}\n` : ""}${facts}` : "";
  const join = (...parts: string[]) => parts.filter(Boolean).join("\n\n");
  return {
    instagram: join(title, intro, factsBlock, "Lust mitzuspielen? Den Link findest du in unserer Bio.", STORY_TAGS),
    tiktok: join(`${title} ${intro}`.trim(), STORY_TAGS),
    youtubeTitle: `${title.replace(/[.!]$/, "")} | Old Masters Allies`.slice(0, 100),
    youtubeText: join(intro, factsBlock, `Mehr über uns und der Weg in unseren Discord: https://${STORY_LINK}`, STORY_TAGS),
  };
}
