import { prisma } from "@/lib/prisma";
import { getGameCoverUrlAsync } from "@/lib/game-cover-server";
import type { DiscoverItem } from "@/lib/games/deck-plan";
import { getDiscoverItems } from "@/lib/games/discover";
import { visibleEvent } from "@/lib/news/monthly-data";
import { isOmaOriginal } from "@/lib/oma-original";
import { formatBerlinDate, formatBerlinTime, getBerlinDateParts } from "@/lib/time";
import { upcomingOccasions } from "./occasions";
import { resolveStock, stockRow, type StockRow } from "./autopilot";
import { variant } from "./captions";
import { pickThemes } from "./pick";
import { withKeys, type SeriesId } from "./series";
import { getSeriesLooks } from "./service";
import { applyLooks, ORIGINAL_LOOK, withLook, type SeriesLooks } from "./styles";
import { isContentImage, seriesById, type ContentSlide } from "./types";

/**
 * Vorschläge der Social-Media-Redaktion aus vier Quellen, ohne KI: Community (Events), Spiele (Gratis-Aktionen, Spieleliste),
 * Anlässe im Jahr und Themensammlung. Jeder Vorschlag hat einen festen Schlüssel; angelegte, verworfene und
 * verschobene fallen heraus.
 */
export type SuggestionKind = "community" | "spiele" | "anlass" | "thema";
export const KIND_LABELS: Record<SuggestionKind, string> = { community: "Aus der Community", spiele: "Aus den Spieleshops und eurer Liste", anlass: "Anlässe", thema: "Themensammlung" };
export interface Suggestion {
  key: string; kind: SuggestionKind; series: SeriesId; title: string;
  /** Warum gerade jetzt */
  why: string;
  slides: ContentSlide[];
  caption: string;
  hashtags: string;
  /** Vorlage im Textvorrat, wenn es eine gibt: lässt sich dauerhaft ändern */
  stock?: StockRow;
  /** Gehört zu einem OMA Original: bekommt dessen Design statt das der Serie */
  original?: boolean;
}

type Raw = Omit<ContentSlide, "key">;
const make = (kind: SuggestionKind, key: string, series: SeriesId, title: string, why: string, slides: Raw[], text?: { caption: string; hashtags: string }): Suggestion => ({
  key, kind, series, title: title.slice(0, 80), why, slides: withKeys(slides), ...(text ? { caption: text.caption, hashtags: text.hashtags } : variant(series, [...key].reduce((n, c) => n + c.charCodeAt(0), 0), seriesById(series)!)),
});
const cut = (s: string, max: number) => (s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`);
const pic = (u: string | null | undefined) => (isContentImage(u) ? { image: u } : {});
const DAY = 86_400_000;
const weekday = (d: Date) => formatBerlinDate(d, { weekday: "long" });

const clock = (d: Date) => formatBerlinTime(d, { hour: "2-digit", minute: "2-digit" });

const eventSelect = { id: true, title: true, game: true, startAt: true, coverImageUrl: true, maxPlayers: true, omaOriginal: true, series: { select: { omaOriginal: true, fixedGame: true } }, _count: { select: { registrations: { where: { role: "player" } } } } } as const;

async function communitySuggestions(now: Date, looks: Promise<SeriesLooks>): Promise<Suggestion[]> {
  const [next, past] = await Promise.all([
    prisma.event.findMany({ where: { ...visibleEvent, squadId: null, status: "open", startAt: { gt: new Date(now.getTime() + 0.5 * DAY), lt: new Date(now.getTime() + 14 * DAY) } }, select: eventSelect, orderBy: { startAt: "asc" }, take: 4 }),
    prisma.event.findMany({ where: { ...visibleEvent, completedAt: { not: null }, startAt: { gt: new Date(now.getTime() - 10 * DAY), lt: now } }, select: eventSelect, orderBy: { startAt: "desc" }, take: 3 }),
  ]);
  const cover = async (e: { coverImageUrl: string | null; game: string | null }) => pic(e.coverImageUrl ?? (e.game ? await getGameCoverUrlAsync(e.game).catch(() => null) : null));
  const steps = seriesById("komm")!.start[1];
  const originalLook = (await looks).original ?? ORIGINAL_LOOK;
  const branded = (e: Parameters<typeof isOmaOriginal>[0], s: Suggestion): Suggestion => (isOmaOriginal(e) ? { ...s, original: true, slides: withLook(s.slides, originalLook) } : s);
  return Promise.all([
    ...next.map(async e => branded(e, make("community", `event:${e.id}`, "komm", e.title, `Startet ${weekday(e.startAt)}, ${formatBerlinDate(e.startAt, { day: "numeric", month: "long" })}.`, [
      { layout: "karte", ...(await cover(e)), f: { titel: cut(e.title, 40), termin: `${weekday(e.startAt)}, ${clock(e.startAt)} Uhr`, text: `${e.game && !e.title.includes(e.game) ? `Gespielt wird ${cut(e.game, 30)}.\n` : ""}Eintritt frei. Können nicht nötig.` } }, steps]))),
    ...past.map(async e => branded(e, make("community", `rueckblick:${e.id}`, "sowars", e.title, `War ${weekday(e.startAt)}. Ergänze, was lustig war.`, [
      { layout: "event", ...(await cover(e)), f: { titel: cut(e.title, 30), satz: [e._count.registrations > 0 ? `${e._count.registrations} dabei` : "", e.game ?? ""].filter(Boolean).join(", ").slice(0, 60) } },
      { layout: "zahlen", f: {}, rows: [{ wert: e._count.registrations > 0 ? String(e._count.registrations) : "?", text: "dabei" }, { wert: "?", text: "Lacher" }, { wert: "?", text: "Pannen" }, { wert: "0", text: "Leute mit Druck" }] }]))),
  ]);
}

export const gameKey = (i: Pick<DiscoverItem, "steamAppId" | "igdbId" | "name">) => String(i.steamAppId ?? i.igdbId ?? i.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"));
const STORES = { epic: "Epic Games", steam: "Steam" } as const;
/** Gratis-Aktionen: höchstens zwei je Beitrag, die mit der kürzesten Frist zuerst */
export function freeGames(items: DiscoverItem[], now: Date): Suggestion[] {
  const list = items.filter(i => i.source === "free" && i.store && (!i.freeUntil || Date.parse(i.freeUntil) > now.getTime() + DAY / 2))
    .sort((a, b) => (a.freeUntil ?? "9").localeCompare(b.freeUntil ?? "9")).slice(0, 2);
  if (!list.length) return [];
  const first = list[0].freeUntil ? new Date(list[0].freeUntil) : null;
  const until = (i: DiscoverItem) => (i.freeUntil ? `bis ${formatBerlinDate(new Date(i.freeUntil), { weekday: "short", day: "numeric", month: "numeric" })}, ${clock(new Date(i.freeUntil))} Uhr` : "Frist im Shop prüfen");
  const players = (i: DiscoverItem) => (i.modes.includes("coop") ? "Für: einen Abend zusammen" : i.modes.includes("pvp") ? "Für: ein paar Runden gegeneinander" : "Für: einen ruhigen Abend allein");
  const key = list.map(gameKey).join("+");
  return [make("spiele", `gratis:${key}`, "gratis", `Gratis: ${list.map(i => i.name).join(" und ")}`, first ? `Nur ${until(list[0])}.` : "Gerade kostenlos.", [
    { layout: "aufmacher", f: { gross: "0 €", satz: `${list.length === 1 ? "Ein Spiel" : "Zwei Spiele"},\n${first ? `bis ${weekday(first)}` : "nur für kurze Zeit"}` } },
    { layout: "spiele", f: {}, rows: list.map(i => ({ titel: cut(i.name, 40), wo: `${STORES[i.store!]} · ${until(i)}`, fuer: players(i), ...(pic(i.coverUrl) as { image?: string }) })) }])];
}

/** Koop-Spiele aus der Spieleliste, jede Woche andere drei */
async function listMenu(now: Date): Promise<Suggestion[]> {
  const games = await prisma.game.findMany({
    where: { status: "APPROVED", modes: { has: "coop" }, sessionLength: { in: ["kurz", "mittel", "lang"] } },
    select: { name: true, sessionLength: true, maxPlayers: true }, orderBy: [{ inCount: "desc" }, { name: "asc" }], take: 60,
  });
  const week = Math.floor(now.getTime() / (7 * DAY));
  const rows = (["kurz", "mittel", "lang"] as const).flatMap(len => {
    const pool = games.filter(g => g.sessionLength === len && g.name.length <= 28);
    const g = pool[week % Math.max(1, pool.length)];
    return g ? [{ art: { kurz: "Kleine Portion", mittel: "Hauptgericht", lang: "Großer Hunger" }[len], spiel: g.name, zeit: { kurz: "20 Min.", mittel: "1 Std.", lang: "2 Std." }[len], satz: g.maxPlayers && g.maxPlayers > 1 ? `Reicht für bis zu ${g.maxPlayers}` : "Schmeckt zusammen am besten" }] : [];
  });
  if (rows.length < 2) return [];
  return [make("spiele", `liste:${week}`, "reicht", `Tageskarte: ${rows[0].spiel}`, "Koop-Spiele, die bei euch beliebt sind, nach Dauer sortiert.", [{ layout: "karte", f: { titel: "Tageskarte" }, rows }])];
}

/** Runde Geburtstage aus der Spieleliste, jede Woche ein anderer. Nur als Vorschlag: Bei Neuauflagen kennt die Liste oft das spätere Jahr. */
async function anniversaries(now: Date): Promise<Suggestion[]> {
  const { year } = getBerlinDateParts(now), ages = [10, 15, 20, 25, 30, 35, 40];
  const games = (await prisma.game.findMany({ where: { status: "APPROVED", releaseYear: { in: ages.map(a => year - a) } }, select: { id: true, name: true, releaseYear: true }, orderBy: [{ inCount: "desc" }, { name: "asc" }], take: 40 })).filter(g => g.name.length <= 24);
  const g = games[Math.floor(now.getTime() / (7 * DAY)) % Math.max(1, games.length)];
  if (!g) return [];
  const age = year - g.releaseYear!;
  return [make("spiele", `geburtstag:${g.id}:${year}`, "weisst", `${g.name} wird ${age}`, `Laut Spieleliste ${g.releaseYear} erschienen. Prüfe das Jahr: Bei Neuauflagen steht dort oft das spätere.`, [
    { layout: "fehler", f: { motiv: "modul", datei: "Geburtstag.bmp", titel: `${g.name} wird ${age}.`, text: "Und du hast es am ersten Tag gespielt?", ja: "Klar", nein: "Psst", uhr: "20:00" } },
    { layout: "frage", f: { fenster: "Kalender", titel: "Jahre werden gezählt …", zeile1: `Erschienen: ${g.releaseYear}`, zeile2: "Gefühlt: letzte Woche", frage: `Woran denkst du bei ${g.name}?`, eingabe: "Antwort hier eingeben", uhr: "23:59" } }])];
}

export async function getSuggestions(now = new Date()): Promise<{ list: Suggestion[]; failed: string[] }> {
  const failed: string[] = [];
  const safe = (name: string, load: Promise<Suggestion[]>) => load.catch(err => { console.error(`[redaktion] Vorschläge: ${name}`, err); failed.push(name); return [] as Suggestion[]; });
  const seriesLooks = getSeriesLooks();
  const [community, free, menu, birthdays, posts, choices, stockRows, looks] = await Promise.all([
    safe("Community", communitySuggestions(now, seriesLooks)),
    safe("Gratis-Spiele", getDiscoverItems().then(items => freeGames(items, now))),
    safe("Spieleliste", listMenu(now)),
    safe("Spielegeburtstage", anniversaries(now)),
    prisma.contentPost.findMany({ select: { sourceKey: true, series: true, scheduledAt: true, publishedAt: true, createdAt: true } }),
    prisma.contentIdeaChoice.findMany(), prisma.contentStock.findMany(), seriesLooks,
  ]);
  // Eigene Fassungen aus dem Textvorrat gelten auch hier
  const stock = new Map(resolveStock(stockRows, looks).map(e => [e.item.key, e]));
  const template = (key: string) => { const e = stock.get(key); return e ? { stock: stockRow(e, false) } : {}; };
  const done = new Set([...posts.flatMap(p => p.sourceKey ?? []), ...choices.filter(c => !c.until || c.until > now).map(c => c.key)]);
  const lastUsed = new Map<string, number>();
  for (const p of posts) lastUsed.set(p.series, Math.max(lastUsed.get(p.series) ?? 0, (p.publishedAt ?? p.scheduledAt ?? p.createdAt).getTime()));

  const occasions = upcomingOccasions(getBerlinDateParts(now)).map(o => {
    const item = stock.get(`anlass:${o.occasion.id}`)!.item;
    return { ...make("anlass", o.key, item.series, item.title, `${o.occasion.name}: ${o.inDays === 0 ? "heute" : o.inDays === 1 ? "morgen" : `am ${o.date.day}.${o.date.month}., in ${o.inDays} Tagen`}.`, item.slides, item), ...template(item.key) };
  });
  const themes = pickThemes(done, lastUsed).map(t => {
    const item = stock.get(`thema:${t.id}`)?.item, text = item ?? (t.caption ? { caption: t.caption, hashtags: seriesById(t.series)!.hashtags } : undefined);
    return { ...make("thema", `thema:${t.id}`, t.series, item?.title ?? t.title, lastUsed.has(t.series) ? "Passt immer." : "Diese Serie gab es noch nicht.", item?.slides ?? t.slides, text), ...template(`thema:${t.id}`) };
  });
  return { list: [...community, ...free, ...menu, ...birthdays, ...occasions, ...themes].filter(s => !done.has(s.key)).map(s => ({ ...s, slides: applyLooks(s.series, s.slides, looks) })), failed };
}
