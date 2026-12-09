/**
 * Cover zu einem frei eingegebenen Spielnamen suchen (nur serverseitig) — gemeinsam für die Web-Ansicht
 * (/api/game-cover) und Discord (getGameCoverUrlAsync). Reihenfolge:
 *   1. feste Liste (lib/game-cover.ts)
 *   2. Spieleliste /spiele (inkl. anderer Schreibweisen, Cover von Spielen ohne Steam)
 *   3. Steam mit passendem Namen
 *   4. IGDB mit passendem Namen — Konsolen-, Handy- und Browsergames
 *   5. erster Steam-Treffer (unscharf, wie bisher)
 * Findet sich nichts, greift beim Event eine Cover-Vorlage (lib/event-cover-presets.ts).
 */
import { getGameCoverUrl } from "@/lib/game-cover";
import { resolveSteamCoverUrl, searchSteamAppId } from "@/lib/steam-cover";
import { findListCover } from "@/lib/games/service";
import { findIgdbCoverUrl } from "@/lib/games/igdb";

export async function findGameCoverUrl(name: string, opts: { skipStatic?: boolean } = {}): Promise<string | null> {
  const trimmed = name.trim();
  if (!trimmed) return null;

  if (!opts.skipStatic) {
    const staticUrl = getGameCoverUrl(trimmed);
    if (staticUrl) return staticUrl;
  }

  const listUrl = await findListCover(trimmed).catch(err => { console.error("[game-cover] Spieleliste", err); return null; });
  if (listUrl) return listUrl;

  const steamExact = await searchSteamAppId(trimmed, { exact: true }).catch(err => { console.error("[game-cover] Steam", err); return null; });
  if (steamExact) return resolveSteamCoverUrl(steamExact);

  const igdbUrl = await findIgdbCoverUrl(trimmed).catch(err => { console.error("[game-cover] IGDB", err); return null; });
  if (igdbUrl) return igdbUrl;

  const steamAny = await searchSteamAppId(trimmed).catch(() => null);
  return steamAny ? resolveSteamCoverUrl(steamAny) : null;
}

/**
 * Wie getGameCoverUrl, aber mit Live-Suche (Spieleliste, Steam, IGDB) als Fallback — nur serverseitig
 * (Discord-Sync, Discord-Cover, Teilen-Karten). Fehler → null.
 */
export async function getGameCoverUrlAsync(gameName: string | null | undefined): Promise<string | null> {
  if (!gameName) return null;
  try {
    return await findGameCoverUrl(gameName);
  } catch (err) {
    console.error("[game-cover] Cover-Suche fehlgeschlagen:", err);
    return null;
  }
}
