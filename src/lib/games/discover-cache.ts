/**
 * Zwischenspeicher für den GameSwipe-Entdecken-Vorrat — nur serverseitig.
 *
 * Datenbank-Traffic (Supabase-Egress): Der Pool umfasst Tausende Spiele und wächst täglich. Home, Quests
 * und Games brauchen ihn bei jedem Aufruf (offene Karten zählen, Stapel planen) — ungecacht waren das
 * mehrere MB je Seitenaufruf. Die Daten ändern sich aber nur durch die Crons (game-pool, game-trends,
 * game-discover, game-list-sync) und die Knöpfe unter /spiele/verwalten; die leeren den Cache danach.
 *
 * Gzip, weil der Next-Data-Cache höchstens 2 MB je Eintrag annimmt (größere würden still nie gecacht).
 */

import { gunzipSync, gzipSync } from "node:zlib";
import { revalidateTag, unstable_cache } from "next/cache";
import { cachedInMemory } from "@/lib/memory-cache";

export type DiscoverCacheTag = "games-discover-pool" | "games-discover-feeds";

/** Zusätzlich je Server-Instanz im Speicher — spart Data-Cache-Zugriff und Entpacken */
const MEMORY_TTL_MS = 5 * 60_000;
/** Sicherheitsnetz, falls ein Cron ausfällt; im Normalfall leeren die Crons den Cache */
const REVALIDATE_S = 24 * 60 * 60;

export function pack(value: unknown): string {
  return gzipSync(JSON.stringify(value)).toString("base64");
}

export function unpack<T>(packed: string): T {
  return JSON.parse(gunzipSync(Buffer.from(packed, "base64")).toString("utf8")) as T;
}

/** `load` darf nur JSON-taugliche Werte liefern (keine Date, Map, Set). Ergebnis ist geteilt — nicht verändern. */
export function discoverCached<T>(tag: DiscoverCacheTag, load: () => Promise<T>): () => Promise<T> {
  const packed = unstable_cache(async () => pack(await load()), [tag, "v1"], { tags: [tag], revalidate: REVALIDATE_S });
  return () => cachedInMemory(tag, MEMORY_TTL_MS, async () => unpack<T>(await packed()));
}

/** Nach dem Neuaufbau aufrufen (nur in Route Handlern). Andere Instanzen folgen nach höchstens MEMORY_TTL_MS. */
export function refreshDiscoverCache(...tags: DiscoverCacheTag[]): void {
  for (const tag of tags) revalidateTag(tag, { expire: 0 });
}
