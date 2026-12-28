/**
 * GameSwipe-Entdecken-Pool — nur serverseitig.
 *
 * Die übrigen Entdecken-Quellen sind Momentaufnahmen (Steam-Trends, Gratis-Aktionen, …): Was man geswipt
 * hat, kommt nicht wieder, und nachkommen kann nur, was neu in diesen Listen auftaucht. Der Pool wächst
 * dagegen über Wochen: Der Cron (cron/game-pool) blättert sich durch Steams Topseller je Mehrspieler-Tag
 * (Online-Koop, Koop, Mehrspieler, PvP, Lokaler Koop) und lädt die Details in kleinen Portionen nach.
 *
 * Pool-Karten zählen nicht als "neue Karten" für Benachrichtigungen — sie sind Vorrat, keine Neuigkeit.
 */

import { prisma } from "@/lib/prisma";
import type { DiscoverItem } from "./deck-plan";
import { discoverCached } from "./discover-cache";
import { poolModes, steamSearchAppIds, steamSoloOnly } from "./discover-parse";
import { igdbConfigured } from "./igdb";
import { igdbReady } from "./options";
import { fetchSteamGameDraft } from "./steam";
import { fillSteamReviews } from "./steam-reviews";
import { refinePoolModes } from "./mode-refine";
import { refinePoolGenres } from "./genre-refine";

const UA = { "User-Agent": "OMA-Companion/1.0 (Spieleliste)" };
const CURSOR_KEY = "games_pool_cursor";

/** Steam-Tags (IDs wie in store.steampowered.com/search/?tags=…) */
export const DISCOVER_POOL_TAGS = {
  online_coop: 3843,
  coop: 1685,
  multiplayer: 3859,
  pvp: 1775,
  local_coop: 3841,
} as const;
export type PoolTag = keyof typeof DISCOVER_POOL_TAGS;

/** Treffer je Suchseite (Steam liefert höchstens 100, 50 ist zuverlässig) */
const PAGE_SIZE = 50;
/** Seiten je Tag und Lauf */
const PAGES_PER_RUN = 2;
/** So tief in die Topseller-Liste eines Tags, danach von vorn (neue Topseller kommen so auch dazu) */
const MAX_DEPTH = 2000;
/** Detailabfragen je Lauf — Steam drosselt bei zu vielen (grob 200 je 5 Minuten) */
export const DETAILS_PER_RUN = 90;
const CONCURRENCY = 6;

// ── Blättern (Cursor je Tag) ─────────────────────────────────────────────────────

type Cursor = Partial<Record<PoolTag, number>>;

async function readCursor(): Promise<Cursor> {
  const row = await prisma.botConfig.findUnique({ where: { key: CURSOR_KEY } });
  try { return row ? (JSON.parse(row.value) as Cursor) : {}; } catch { return {}; }
}

async function writeCursor(c: Cursor) {
  const value = JSON.stringify(c);
  await prisma.botConfig.upsert({ where: { key: CURSOR_KEY }, create: { key: CURSOR_KEY, value }, update: { value } });
}

/** Nächster Startwert nach einem Lauf (rein, siehe Tests): weiterblättern, am Ende bzw. bei leerer Seite von vorn. */
export function nextCursor(start: number, fetched: number, pageSize = PAGE_SIZE, pages = PAGES_PER_RUN, maxDepth = MAX_DEPTH): number {
  const next = start + pageSize * pages;
  return fetched === 0 || next >= maxDepth ? 0 : next;
}

/** Eine Seite Topseller zu einem Tag: App-IDs mit Name. Nur Spiele (category1=998), keine Software/Videos. */
async function fetchTagPage(tagId: number, start: number): Promise<{ appId: number; name: string }[]> {
  const url = `https://store.steampowered.com/search/results/?tags=${tagId}&filter=topsellers&category1=998&json=1&cc=de&l=german&count=${PAGE_SIZE}&start=${start}`;
  const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(10_000), cache: "no-store" });
  if (!res.ok) throw new Error(`Steam Suche Tag ${tagId} ${res.status}`);
  const json = await res.json() as { items?: { name?: string; logo?: string }[] };
  const ids = steamSearchAppIds(json);
  // steamSearchAppIds filtert Einträge ohne ID heraus — Namen über die Bild-URL wieder zuordnen
  const nameById = new Map<number, string>();
  for (const it of json.items ?? []) {
    const id = Number(/\/apps\/(\d+)\//.exec(it.logo ?? "")?.[1]);
    if (Number.isInteger(id) && id > 0 && it.name && !nameById.has(id)) nameById.set(id, it.name);
  }
  return ids.map(appId => ({ appId, name: nameById.get(appId) ?? `Steam-App ${appId}` }));
}

/** Neue Kandidaten aus den Topseller-Listen aufnehmen (status "pending"), bekannte Plätze aktualisieren. */
export async function crawlPool(): Promise<{ found: number; added: number; errors: number }> {
  const cursor = await readCursor();
  const known = new Set(
    (await prisma.game.findMany({ where: { steamAppId: { not: null } }, select: { steamAppId: true } })).map(g => g.steamAppId!),
  );

  const hits = new Map<number, { name: string; rank: number; tags: Set<PoolTag> }>();
  let errors = 0;
  for (const tag of Object.keys(DISCOVER_POOL_TAGS) as PoolTag[]) {
    const start = cursor[tag] ?? 0;
    let fetched = 0;
    for (let p = 0; p < PAGES_PER_RUN; p++) {
      const offset = start + p * PAGE_SIZE;
      const page = await fetchTagPage(DISCOVER_POOL_TAGS[tag], offset).catch(err => {
        errors++;
        console.error(`[games] Pool ${tag}`, err);
        return null;
      });
      if (!page) break;
      fetched += page.length;
      page.forEach((item, i) => {
        if (known.has(item.appId)) return;
        const rank = offset + i + 1;
        const h = hits.get(item.appId);
        if (h) { h.rank = Math.min(h.rank, rank); h.tags.add(tag); }
        else hits.set(item.appId, { name: item.name, rank, tags: new Set([tag]) });
      });
      if (page.length < PAGE_SIZE) break;
    }
    cursor[tag] = nextCursor(start, fetched);
  }
  await writeCursor(cursor);
  if (hits.size === 0) return { found: 0, added: 0, errors };

  const ids = [...hits.keys()];
  const existing = await prisma.discoverPoolGame.findMany({
    where: { steamAppId: { in: ids } },
    select: { steamAppId: true, rank: true, steamTags: true },
  });
  const existingById = new Map(existing.map(e => [e.steamAppId, e]));

  const fresh = ids.filter(id => !existingById.has(id));
  if (fresh.length > 0) {
    await prisma.discoverPoolGame.createMany({
      data: fresh.map(id => {
        const h = hits.get(id)!;
        return { steamAppId: id, name: h.name.slice(0, 200), rank: h.rank, steamTags: [...h.tags] };
      }),
      skipDuplicates: true,
    });
  }
  // Bekannte: aktueller Platz (Topseller wandern) und ggf. neue Tags
  for (const e of existing) {
    const h = hits.get(e.steamAppId)!;
    const tags = [...new Set([...e.steamTags, ...h.tags])];
    if (h.rank !== e.rank || tags.length !== e.steamTags.length) {
      await prisma.discoverPoolGame.update({ where: { steamAppId: e.steamAppId }, data: { rank: h.rank, steamTags: tags } });
    }
  }
  return { found: hits.size, added: fresh.length, errors };
}

// ── Details nachladen ───────────────────────────────────────────────────────────

/** Details der beliebtesten offenen Kandidaten von Steam holen. Demos, Software & Co. → "rejected". */
export async function fillPoolDetails(limit = DETAILS_PER_RUN): Promise<{ ready: number; rejected: number; failed: number }> {
  const pending = await prisma.discoverPoolGame.findMany({
    where: { status: "pending" },
    orderBy: { rank: "asc" },
    take: limit,
    select: { steamAppId: true },
  });
  let ready = 0, rejected = 0, failed = 0;
  for (let i = 0; i < pending.length; i += CONCURRENCY) {
    const batch = pending.slice(i, i + CONCURRENCY);
    const results = await Promise.all(batch.map(p =>
      fetchSteamGameDraft(p.steamAppId, { excludeSoftware: true }).then(d => ({ ok: true as const, d }), () => ({ ok: false as const, d: null })),
    ));
    const now = new Date();
    for (let k = 0; k < batch.length; k++) {
      const { steamAppId } = batch[k];
      const r = results[k];
      if (!r.ok) { failed++; continue; } // Steam nicht erreichbar → nächster Lauf
      const d = r.d;
      // Reine Solospiele gehören nicht in den Mehrspieler-Pool (Steam-Tags sind dort oft zu großzügig)
      if (!d || steamSoloOnly(d)) {
        rejected++;
        await prisma.discoverPoolGame.update({ where: { steamAppId }, data: { status: "rejected", checkedAt: now } });
        continue;
      }
      ready++;
      await prisma.discoverPoolGame.update({
        where: { steamAppId },
        data: {
          status: "ready", checkedAt: now, name: d.name.slice(0, 200), coverUrl: d.coverUrl, description: d.description,
          genres: d.genres, modes: d.modes, platforms: d.platforms, crossplay: d.crossplay, isFree: d.isFree,
          minPlayers: d.minPlayers, maxPlayers: d.maxPlayers, sessionLength: d.sessionLength, releaseYear: d.releaseYear,
          priceCents: d.steamPrice?.priceCents ?? null, priceInitialCents: d.steamPrice?.priceInitialCents ?? null,
          discountPercent: d.steamPrice?.discountPercent ?? 0, priceCurrency: d.steamPrice?.currency ?? null,
        },
      });
    }
    // Steam drosselt gerade → aufhören, statt den Rest auch scheitern zu lassen
    if (results.filter(r => !r.ok).length >= Math.ceil(batch.length / 2)) break;
  }
  return { ready, rejected, failed };
}

/** Was inzwischen in der Spieleliste steht, braucht der Pool nicht mehr. */
async function dropListedFromPool(): Promise<number> {
  const listed = await prisma.game.findMany({ where: { steamAppId: { not: null } }, select: { steamAppId: true } });
  const res = await prisma.discoverPoolGame.deleteMany({ where: { steamAppId: { in: listed.map(g => g.steamAppId!) } } });
  return res.count;
}

/** Ein Cron-Lauf: blättern, Details nachladen, aufräumen. Ein Teilausfall verhindert die übrigen Schritte nicht. */
export async function refreshDiscoverPool() {
  const crawl = await crawlPool().catch(err => ({ error: String(err) }));
  const details = await fillPoolDetails().catch(err => ({ error: String(err) }));
  const removed = await dropListedFromPool().catch(err => ({ error: String(err) }));
  // Unklare Mehrspieler-Angaben (kein Koop/PvP) oder fehlende Höchstzahl bei IGDB nachschlagen
  const modes = await refinePoolModes().catch(err => ({ error: String(err) }));
  // Steam-Genres sind grob — einmalig um die von IGDB ergänzen (Spielgenres, play-genres.ts)
  const genres = await refinePoolGenres().catch(err => ({ error: String(err) }));
  // Steam-Bewertungen der beliebtesten Karten vorab speichern (Steam lehnt Live-Abfragen manchmal ab)
  const reviews = await prisma.discoverPoolGame
    .findMany({ where: { status: "ready" }, orderBy: { rank: "asc" }, take: 200, select: { steamAppId: true } })
    .then(rows => fillSteamReviews(rows.map(r => r.steamAppId), 15))
    .catch(err => ({ error: String(err) }));
  const [stats, pendingTotal] = await Promise.all([
    poolStats(),
    prisma.discoverPoolGame.count({ where: { status: "pending" } }),
  ]);
  return { crawl, details, removed, modes, genres, reviews, ...stats, pendingTotal };
}

type PoolRow = Awaited<ReturnType<typeof readyRows>>[number];
/** Ohne Beschreibung: Sie macht den Großteil der Datenmenge aus und wird nur für gezeigte Karten gebraucht (withPoolDescriptions). */
const readyRows = () => prisma.discoverPoolGame.findMany({
  where: { status: "ready" },
  orderBy: { rank: "asc" },
  select: {
    steamAppId: true, name: true, coverUrl: true, releaseYear: true, genres: true, modes: true, steamTags: true, platforms: true,
    crossplay: true, isFree: true, minPlayers: true, maxPlayers: true, sessionLength: true,
    priceCents: true, priceInitialCents: true, discountPercent: true, priceCurrency: true,
    createdAt: true, checkedAt: true, igdbCheckedAt: true,
  },
});

/** Sichtbar im Stapel, wartet auf IGDB oder reines Solospiel (gehört nicht in den Mehrspieler-Pool) */
function visibility(r: PoolRow, igdbOn: boolean): "visible" | "waiting" | "solo" {
  if (steamSoloOnly(r)) return "solo";
  const ok = igdbReady(
    { modes: poolModes(r.modes, r.steamTags, r.maxPlayers), minPlayers: r.minPlayers, maxPlayers: r.maxPlayers },
    !!r.igdbCheckedAt, r.checkedAt ?? r.createdAt, igdbOn,
  );
  return ok ? "visible" : "waiting";
}

/** Zahlen für das Log der Crons: fertige Pool-Spiele und was davon im Stapel landet */
export async function poolStats(): Promise<{ readyTotal: number; visible: number; waitingForIgdb: number; soloOnly: number }> {
  const igdbOn = igdbConfigured();
  const rows = await readyRows();
  const count = { visible: 0, waiting: 0, solo: 0 };
  for (const r of rows) count[visibility(r, igdbOn)]++;
  return { readyTotal: rows.length, visible: count.visible, waitingForIgdb: count.waiting, soloOnly: count.solo };
}

// ── Lesen ───────────────────────────────────────────────────────────────────────

/**
 * Fertige Pool-Karten, beliebteste zuerst. addedAt = Zeitpunkt der Details (für die Anzeige, nicht "neu").
 * Gecacht bis zum nächsten Pool-Cron (discover-cache.ts) und ohne Beschreibung (siehe withPoolDescriptions).
 */
export const getPoolItems = discoverCached("games-discover-pool", loadPoolItems);

/** Beschreibungen für die paar Karten nachladen, die wirklich gezeigt oder übernommen werden. */
export async function withPoolDescriptions(items: DiscoverItem[]): Promise<DiscoverItem[]> {
  const ids = items.flatMap(i => (i.source === "pool" && i.steamAppId ? [i.steamAppId] : []));
  if (ids.length === 0) return items;
  const rows = await prisma.discoverPoolGame.findMany({ where: { steamAppId: { in: ids } }, select: { steamAppId: true, description: true } });
  const byId = new Map(rows.map(r => [r.steamAppId, r.description]));
  return items.map(i => (i.source === "pool" && i.steamAppId ? { ...i, description: byId.get(i.steamAppId) ?? null } : i));
}

async function loadPoolItems(): Promise<DiscoverItem[]> {
  const rows = await readyRows();
  const igdbOn = igdbConfigured();
  // Keine reinen Solospiele; unklarer Mehrspieler erst nach dem IGDB-Abgleich (igdbReady)
  const ready = rows.filter(r => visibility(r, igdbOn) === "visible");
  return ready.map(r => ({
    source: "pool" as const,
    steamAppId: r.steamAppId,
    igdbId: null,
    name: r.name,
    coverUrl: r.coverUrl,
    releaseYear: r.releaseYear,
    releaseDate: null,
    description: null,
    genres: r.genres as DiscoverItem["genres"],
    // Steam-Kategorien plus die Mehrspieler-Tags, unter denen das Spiel gefunden wurde (Kategorien sind oft unvollständig)
    modes: poolModes(r.modes, r.steamTags, r.maxPlayers),
    platforms: r.platforms as DiscoverItem["platforms"],
    crossplay: r.crossplay,
    isFree: r.isFree,
    minPlayers: r.minPlayers,
    maxPlayers: r.maxPlayers,
    sessionLength: r.sessionLength as DiscoverItem["sessionLength"],
    priceCents: r.priceCents,
    priceInitialCents: r.priceInitialCents,
    discountPercent: r.discountPercent,
    priceCurrency: r.priceCurrency,
    freeUntil: null,
    store: "steam",
    storeUrl: `https://store.steampowered.com/app/${r.steamAppId}/`,
    subscriptions: [],
    addedAt: (r.checkedAt ?? r.createdAt).toISOString(),
  }));
}
