/**
 * GameSwipe-Stapel der Spieleliste — nur serverseitig.
 *
 * Lädt alles, was die Planung braucht (Spiele, Events, Entdecken-Feeds, Drop der Woche, die eigenen
 * Entscheidungen), ordnet mit planDeck (deck-plan.ts, dort steht die Reihenfolge) und reichert die
 * nächsten Karten für die Anzeige an. "Nicht meins" kommt nie wieder (shouldReask).
 */

import { derivePlayGenres, playGenresOf, type PlayGenre } from "./play-genres";
import { prisma } from "@/lib/prisma";
import type { GameFields } from "./draft";
import {
  discoverKey, planDeck, type DiscoverItem, type DiscoverSource, type GameReason, type PlanInput, type PlannedCard, type WeeklyDrop,
} from "./deck-plan";
import { getDiscoverItems } from "./discover";
import { withPoolDescriptions } from "./discover-pool";
import { PLAN_GAME_SELECT, getWeeklyDrop } from "./drop";
import { matchesGameName } from "./match";
import { IN_WHERE, createGame, gameFieldsOf, recomputeGameAggregates } from "./service";
import { effectiveStatus, type SwipeStatus } from "./swipe";
import { buildTasteProfile, type TasteProfile } from "./swipe-affinity";
import { DAILY_GOAL, berlinDayKey, previousDayKey } from "./swipe-streak";
import { POINT_RULES } from "@/lib/points";
import type { SwipeDaily } from "@/lib/home-tasks";
import { SWIPE_THEMES, SWIPE_THEME_KEYS, matchesTheme, type SwipeTheme, type ThemeFields } from "./swipe-themes";

const EVENT_WINDOW_DAYS = 30;
const PEOPLE_PER_CARD = 6;

interface Price {
  priceCents: number | null;
  priceInitialCents: number | null;
  discountPercent: number;
  priceCurrency: string | null;
}

export interface DeckGameCard extends Price {
  kind: "game";
  id: string;
  slug: string;
  name: string;
  coverUrl: string | null;
  /** Für die Zusatzinfos der Karte (card-extras.ts) */
  steamAppId: number | null;
  igdbId: number | null;
  releaseYear: number | null;
  fields: GameFields;
  /** Spielgenres (play-genres.ts) — von Hand gesetzt oder aus fields.genres abgeleitet */
  playGenres: PlayGenre[];
  ratingSum: number;
  ratingCount: number;
  inCount: number;
  wishCount: number;
  myRating: number | null;
  /** Bisherige Entscheidung (erneute Abfrage nach RECHECK_DAYS oder Hinweis-Karte) */
  myStatus: SwipeStatus | null;
  /** Wer schon am Start ist (öffentlich) */
  inPeople: { id: string; name: string; image: string | null }[];
  nextEvent: { id: string; title: string; startAt: string } | null;
  reason: GameReason;
  /** Teil des Drops der Woche */
  drop: boolean;
  /** Empfehlung (Drop) */
  tip: { by: string | null; note: string | null } | null;
  /** Abo-Schlüssel (GAME_SUBSCRIPTIONS) */
  subscriptions: string[];
  /** Laufende Gratis-Aktion (reason "free") */
  promo: { freeUntil: string | null; store: "epic" | "steam" | null; storeUrl: string | null } | null;
  /** Für einen OMA-Server geeignet (server-candidates.ts) und die eigene Zusage dazu */
  serverCapable: boolean | null;
  myServerInterest: string | null;
}

export interface DeckDiscoverCard extends Price {
  kind: "discover";
  source: DiscoverSource;
  steamAppId: number | null;
  igdbId: number | null;
  name: string;
  coverUrl: string | null;
  fields: GameFields;
  playGenres: PlayGenre[];
  releaseYear: number | null;
  releaseDate: string | null;
  freeUntil: string | null;
  store: "epic" | "steam" | null;
  storeUrl: string | null;
  subscriptions: string[];
  drop: boolean;
  /** "Weil du X am Start hast" (persönliche Passung, swipe-affinity.ts) */
  because: string | null;
}

export type DeckCard = DeckGameCard | DeckDiscoverCard;

export interface DropInfo {
  week: string;
  endsAt: string;
  total: number;
  /** Davon noch offen für dieses Mitglied */
  open: number;
  /** Angefangene Tage bis zum Ende (1 = endet heute) */
  daysLeft: number;
}

export interface ThemeInfo { key: SwipeTheme; label: string; hint: string; count: number }

export interface SwipeDeckData {
  cards: DeckCard[];
  remaining: number;
  drop: DropInfo | null;
  /** Gewähltes Thema (null = ganzer Stapel) */
  theme: SwipeTheme | null;
  /** Themen-Stapel mit offenen Karten je Thema */
  themes: ThemeInfo[];
  /** Schon entschiedene Spiele (Liste + Entdecken) — mit remaining der Fortschrittsring */
  decided: number;
  /** Swipe-Serie in Tagen (swipe-rewards.ts; 0 = gestern und heute nicht gewischt) */
  streak: number;
  /** Heute entschiedene Spiele (Tagesbonus ab DAILY_GOAL, swipe-rewards.ts) */
  today: number;
}

// ── Laden ───────────────────────────────────────────────────────────────────────

/** Nur, was Planung, Geschmacksprofil und Themen brauchen — die ganzen Einträge lädt buildSwipeDeck für die gezeigten Karten. */
const DECK_GAME_SELECT = {
  ...PLAN_GAME_SELECT, name: true, genres: true, isFree: true, priceCents: true, serverCapable: true,
} as const;

/** Was für alle Mitglieder gleich ist (einmal laden, z.B. für die Benachrichtigungen). fresh: siehe getDiscoverItems. */
export async function loadDeckContext(now = new Date(), opts: { fresh?: boolean } = {}) {
  const until = new Date(now.getTime() + EVENT_WINDOW_DAYS * 24 * 60 * 60_000);
  const [games, events, discover, drop] = await Promise.all([
    prisma.game.findMany({ where: { status: "APPROVED" }, select: DECK_GAME_SELECT }),
    prisma.event.findMany({
      where: { game: { not: null }, hidden: false, startAt: { gte: now, lte: until } },
      select: { id: true, title: true, game: true, startAt: true },
      orderBy: { startAt: "asc" },
    }),
    getDiscoverItems(opts),
    getWeeklyDrop(),
  ]);
  const eventOf = new Map<string, (typeof events)[number]>();
  for (const g of games) {
    const ev = events.find(e => matchesGameName(g, e.game, true));
    if (ev) eventOf.set(g.id, ev);
  }
  return { now, games, eventOf, discover, drop };
}
export type DeckContext = Awaited<ReturnType<typeof loadDeckContext>>;

export interface DeckUserData {
  reactions: PlanInput["reactions"];
  steamSwiped: Set<number>;
  igdbSwiped: Set<number>;
}

async function loadUserData(userId: string): Promise<DeckUserData & { ratings: Map<string, number | null> }> {
  const [reactions, steamSwipes, igdbSwipes] = await Promise.all([
    prisma.gameReaction.findMany({
      where: { userId },
      select: { gameId: true, status: true, owns: true, wantPlay: true, decidedAt: true, rating: true },
    }),
    prisma.steamSwipe.findMany({ where: { userId }, select: { steamAppId: true } }),
    prisma.igdbSwipe.findMany({ where: { userId }, select: { igdbId: true } }),
  ]);
  return {
    reactions,
    steamSwiped: new Set(steamSwipes.map(s => s.steamAppId)),
    igdbSwiped: new Set(igdbSwipes.map(s => s.igdbId)),
    ratings: new Map(reactions.map(r => [r.gameId, r.rating])),
  };
}

/** Geschmacksprofil aus den eigenen "Am Start"-Spielen */
export function tasteOf(ctx: DeckContext, user: DeckUserData): TasteProfile {
  const byId = new Map(ctx.games.map(g => [g.id, g]));
  const liked = user.reactions
    .filter(r => effectiveStatus(r) === "in")
    .map(r => byId.get(r.gameId))
    .filter((g): g is NonNullable<typeof g> => !!g)
    .map(g => ({ name: g.name, genres: g.genres, modes: g.modes }));
  return buildTasteProfile(liked);
}

export function planFor(ctx: DeckContext, user: DeckUserData): PlannedCard[] {
  return planDeck({
    taste: tasteOf(ctx, user),
    now: ctx.now,
    games: ctx.games,
    nextEventAt: new Map([...ctx.eventOf].map(([id, e]) => [id, e.startAt])),
    discover: ctx.discover,
    drop: ctx.drop,
    reactions: user.reactions,
    steamSwiped: user.steamSwiped,
    igdbSwiped: user.igdbSwiped,
  });
}

export function dropInfoOf(drop: WeeklyDrop | null, plan: PlannedCard[], now = new Date()): DropInfo | null {
  if (!drop || new Date(drop.endsAt) <= now || drop.items.length === 0) return null;
  const daysLeft = Math.max(1, Math.ceil((new Date(drop.endsAt).getTime() - now.getTime()) / 86_400_000));
  return { week: drop.week, endsAt: drop.endsAt, total: drop.items.length, open: plan.filter(c => c.drop).length, daysLeft };
}

// ── Stapel ──────────────────────────────────────────────────────────────────────

/** Angaben einer geplanten Karte für die Themen-Filter */
function themeFieldsOf(c: PlannedCard, gameById: Map<string, DeckContext["games"][number]>): ThemeFields | null {
  if (c.kind === "game") {
    const g = gameById.get(c.gameId);
    if (!g) return null;
    return {
      modes: g.modes, genres: g.genres, isFree: g.isFree, priceCents: g.priceCents, maxPlayers: g.maxPlayers,
      serverCapable: g.serverCapable, freePromo: c.reason === "free", discountPercent: g.discountPercent,
    };
  }
  const i = c.item;
  return { modes: i.modes, genres: i.genres, isFree: i.isFree, priceCents: i.priceCents, maxPlayers: i.maxPlayers, freePromo: i.source === "free", discountPercent: i.discountPercent };
}

/** Offene Karten je Thema (rein über den fertigen Plan) */
export function themeCounts(plan: PlannedCard[], fieldsOf: (c: PlannedCard) => ThemeFields | null): ThemeInfo[] {
  const fields = plan.map(fieldsOf);
  return SWIPE_THEME_KEYS.map(key => ({
    key, ...SWIPE_THEMES[key],
    count: fields.filter(f => f && matchesTheme(key, f)).length,
  }));
}

/**
 * Stapel für ein Mitglied: die nächsten `limit` Karten, wie viele insgesamt offen sind und der Drop.
 * Mit Thema nur die passenden Karten (Reihenfolge wie im ganzen Stapel).
 */
export async function buildSwipeDeck(userId: string, limit = 20, theme: SwipeTheme | null = null): Promise<SwipeDeckData> {
  const [ctx, user] = await Promise.all([loadDeckContext(), loadUserData(userId)]);
  const gameById = new Map(ctx.games.map(g => [g.id, g]));
  const fullPlan = planFor(ctx, user);
  const fieldsOf = (c: PlannedCard) => themeFieldsOf(c, gameById);
  const plan = theme ? fullPlan.filter(c => { const f = fieldsOf(c); return !!f && matchesTheme(theme, f); }) : fullPlan;
  const page = plan.slice(0, limit);
  const mine = new Map(user.reactions.map(r => [r.gameId, r]));

  // Wer ist bei den Spielen dieser Seite schon am Start?
  const pageGameIds = page.filter(c => c.kind === "game").map(c => (c as { gameId: string }).gameId);
  const [pageGames, pageItems] = await Promise.all([
    pageGameIds.length ? prisma.game.findMany({ where: { id: { in: pageGameIds } } }) : [],
    withPoolDescriptions(page.flatMap(c => (c.kind === "discover" ? [c.item] : []))),
  ]);
  const fullGameById = new Map(pageGames.map(g => [g.id, g]));
  const itemByKey = new Map(pageItems.map(i => [discoverKey(i), i]));
  const inRows = pageGameIds.length
    ? await prisma.gameReaction.findMany({
        where: { gameId: { in: pageGameIds }, ...IN_WHERE, userId: { not: userId }, user: { deletedAt: null } },
        orderBy: { updatedAt: "desc" },
        select: { gameId: true, user: { select: { id: true, name: true, username: true, image: true } } },
      })
    : [];
  // Eigene "Ich wäre dabei"-Zusagen (OMA-Server) zu den Spielen dieser Seite
  const myInterests = pageGameIds.length
    ? new Map((await prisma.gameServerInterest.findMany({
        where: { userId, gameId: { in: pageGameIds } }, select: { gameId: true, level: true },
      })).map(r => [r.gameId, r.level]))
    : new Map<string, string>();
  const peopleOf = (gameId: string) =>
    inRows
      .filter(r => r.gameId === gameId)
      .slice(0, PEOPLE_PER_CARD)
      .map(r => ({ id: r.user.id, name: r.user.username ?? r.user.name ?? "Mitglied", image: r.user.image }));

  const cards: DeckCard[] = [];
  for (const c of page) {
    if (c.kind === "game") {
      const g = fullGameById.get(c.gameId);
      if (!g) continue;
      const ev = ctx.eventOf.get(g.id);
      cards.push({
        kind: "game",
        id: g.id, slug: g.slug, name: g.name, coverUrl: g.coverUrl, fields: gameFieldsOf(g), playGenres: playGenresOf(g),
        steamAppId: g.steamAppId, igdbId: g.igdbId, releaseYear: g.releaseYear,
        ratingSum: g.ratingSum, ratingCount: g.ratingCount, inCount: g.inCount, wishCount: g.wishCount,
        myRating: user.ratings.get(g.id) ?? null, myStatus: effectiveStatus(mine.get(g.id)), inPeople: peopleOf(g.id),
        nextEvent: ev ? { id: ev.id, title: ev.title, startAt: ev.startAt.toISOString() } : null,
        reason: c.reason, drop: c.drop, tip: c.tip, subscriptions: g.subscriptions,
        promo: c.promo ? { freeUntil: c.promo.freeUntil, store: c.promo.store, storeUrl: c.promo.storeUrl } : null,
        serverCapable: g.serverCapable, myServerInterest: myInterests.get(g.id) ?? null,
        priceCents: g.priceCents, priceInitialCents: g.priceInitialCents, discountPercent: g.discountPercent, priceCurrency: g.priceCurrency,
      });
    } else {
      cards.push(discoverCard(itemByKey.get(discoverKey(c.item)) ?? c.item, c.drop, c.because ?? null));
    }
  }
  const st = await prisma.gameSwipeState.findUnique({ where: { userId }, select: { streakDay: true, streakDays: true, dayKey: true, dayGames: true } });
  const today = berlinDayKey(ctx.now);
  const streak = st?.streakDay && (st.streakDay === today || st.streakDay === previousDayKey(today)) ? st.streakDays : 0;
  const decided = user.reactions.filter(r => effectiveStatus(r) !== null).length + user.steamSwiped.size + user.igdbSwiped.size;
  return {
    cards, remaining: plan.length, drop: dropInfoOf(ctx.drop, fullPlan, ctx.now),
    theme, themes: themeCounts(fullPlan, fieldsOf), decided, streak,
    today: st?.dayKey === today ? st.dayGames.length : 0,
  };
}

function discoverCard(item: DiscoverItem, drop: boolean, because: string | null = null): DeckDiscoverCard {
  return {
    because,
    kind: "discover", source: item.source, steamAppId: item.steamAppId, igdbId: item.igdbId, name: item.name, coverUrl: item.coverUrl,
    releaseYear: item.releaseYear, releaseDate: item.releaseDate, freeUntil: item.freeUntil, store: item.store, storeUrl: item.storeUrl,
    subscriptions: item.subscriptions, drop, playGenres: derivePlayGenres(item.genres),
    fields: {
      description: item.description, genres: item.genres, tags: [], modes: item.modes, platforms: item.platforms,
      crossplay: item.crossplay, isFree: item.isFree, minPlayers: item.minPlayers, maxPlayers: item.maxPlayers,
      sessionLength: item.sessionLength,
    },
    priceCents: item.priceCents, priceInitialCents: item.priceInitialCents, discountPercent: item.discountPercent, priceCurrency: item.priceCurrency,
  };
}

/** Offene Karten, Drop- und Tagesbonus-Stand eines Mitglieds (Hinweise auf Home/Quests) — ohne Karten-Details. */
export async function getSwipeSummary(userId: string): Promise<{ open: number; drop: DropInfo | null; daily: SwipeDaily }> {
  const [ctx, user, st] = await Promise.all([
    loadDeckContext(), loadUserData(userId),
    prisma.gameSwipeState.findUnique({ where: { userId }, select: { dayKey: true, dayGames: true, dayRewardDay: true } }),
  ]);
  const plan = planFor(ctx, user);
  const today = berlinDayKey(ctx.now);
  return {
    open: plan.length, drop: dropInfoOf(ctx.drop, plan, ctx.now),
    daily: {
      done: st?.dayKey === today ? st.dayGames.length : 0, goal: DAILY_GOAL,
      claimed: st?.dayRewardDay === today, coins: POINT_RULES.GAMESWIPE_DAILY.amount,
    },
  };
}

/** GameSwipe angeschaut — Grundlage für "neue Karten seit dem letzten Besuch" (swipe-notify.ts). */
export async function markSwipeSeen(userId: string): Promise<void> {
  const now = new Date();
  await prisma.gameSwipeState.upsert({ where: { userId }, create: { userId, seenAt: now }, update: { seenAt: now } }).catch(() => {});
}

// ── Aufnehmen ───────────────────────────────────────────────────────────────────

/** Entdecken-Karte zu einer Steam-/IGDB-ID (aktuelle Feeds und Drop) */
async function findDiscoverItem(ids: { steamAppId: number | null; igdbId: number | null }): Promise<DiscoverItem | null> {
  const key = discoverKey(ids);
  const [items, drop] = await Promise.all([getDiscoverItems(), getWeeklyDrop()]);
  const dropItems = (drop?.items ?? []).flatMap(d => (d.kind === "discover" ? [d.item] : []));
  const item = [...items, ...dropItems].find(i => discoverKey(i) === key || (ids.igdbId && i.igdbId === ids.igdbId));
  return item ? (await withPoolDescriptions([item]))[0] : null;
}

/**
 * "Am Start" bei einer Entdecken-Karte: Spiel in die Spieleliste aufnehmen (oder das schon vorhandene
 * nehmen). Frühere "Würde ich holen"/"Nicht meins"-Entscheidungen anderer zu diesem Spiel (SteamSwipe,
 * IgdbSwipe) werden dabei als Reaktionen übernommen. Karten aus den Feeds zählen nicht gegen das
 * Tageslimit fürs Hinzufügen; unbekannte IDs schon.
 */
export async function adoptCandidate(
  userId: string, ids: { steamAppId: number | null; igdbId: number | null },
): Promise<{ ok: true; gameId: string; slug: string } | { ok: false; status: number; error: string }> {
  const existing = await findListGame(ids);
  let gameId = existing?.id ?? null;
  let slug = existing?.slug ?? null;
  if (!existing) {
    // Angaben aus dem Feed mitgeben (wie beim Hinzufügen über das Formular) — createGame holt von
    // Steam/IGDB selbst nur Name, Cover und Preis.
    const item = await findDiscoverItem(ids);
    const fields = item
      ? {
          description: item.description, genres: item.genres, modes: item.modes, platforms: item.platforms,
          crossplay: item.crossplay, isFree: item.isFree, minPlayers: item.minPlayers, maxPlayers: item.maxPlayers,
          sessionLength: item.sessionLength,
        }
      : undefined;
    const created = await createGame(
      { id: userId, isModerator: false },
      { steamAppId: ids.steamAppId ?? item?.steamAppId ?? undefined, igdbId: ids.igdbId ?? item?.igdbId ?? undefined, fields },
      { skipDailyLimit: !!item },
    );
    if (!created.ok) {
      // Gleichzeitig von jemand anderem aufgenommen? Dann das vorhandene Spiel nehmen.
      if (created.status !== 409 || !created.slug) return { ok: false, status: created.status, error: created.error };
    }
    slug = created.ok ? created.slug : created.slug!;
    gameId = (await prisma.game.findUnique({ where: { slug }, select: { id: true } }))?.id ?? null;
  } else if (existing.status !== "APPROVED") {
    return { ok: false, status: 409, error: "Das Spiel ist in der Spieleliste ausgeblendet." };
  }
  if (!gameId || !slug) return { ok: false, status: 500, error: "Spiel konnte nicht aufgenommen werden." };

  const game = await prisma.game.findUnique({ where: { id: gameId }, select: { steamAppId: true, igdbId: true } });
  const steamAppId = game?.steamAppId ?? ids.steamAppId;
  const igdbId = game?.igdbId ?? ids.igdbId;
  const [steamPending, igdbPending] = await Promise.all([
    steamAppId ? prisma.steamSwipe.findMany({ where: { steamAppId } }) : [],
    igdbId ? prisma.igdbSwipe.findMany({ where: { igdbId } }) : [],
  ]);
  const pending = new Map<string, { status: string; createdAt: Date }>();
  for (const p of [...steamPending, ...igdbPending]) if (!pending.has(p.userId)) pending.set(p.userId, p);
  if (pending.size > 0) {
    await prisma.$transaction([
      ...[...pending].map(([uid, p]) =>
        prisma.gameReaction.upsert({
          where: { userId_gameId: { userId: uid, gameId: gameId! } },
          create: { userId: uid, gameId: gameId!, status: p.status, decidedAt: p.createdAt, firstDecidedAt: p.createdAt },
          update: {},
        }),
      ),
      ...(steamAppId ? [prisma.steamSwipe.deleteMany({ where: { steamAppId } })] : []),
      ...(igdbId ? [prisma.igdbSwipe.deleteMany({ where: { igdbId } })] : []),
    ]);
    await recomputeGameAggregates([gameId]);
  }
  return { ok: true, gameId, slug };
}

/** Listen-Spiel zu einer Steam- oder IGDB-ID */
export async function findListGame(ids: { steamAppId: number | null; igdbId: number | null }) {
  const or = [
    ...(ids.steamAppId ? [{ steamAppId: ids.steamAppId }] : []),
    ...(ids.igdbId ? [{ igdbId: ids.igdbId }] : []),
  ];
  if (or.length === 0) return null;
  return prisma.game.findFirst({ where: { OR: or }, select: { id: true, slug: true, status: true } });
}
