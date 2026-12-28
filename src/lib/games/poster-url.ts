/** Hochformat-Bild eines Spiels, falls es eins gibt: IGDB-Cover sind hochkant, bei Steam das Bibliotheksbild
 *  (fehlt bei manchen neueren Spielen — dann bleibt das Querformat stehen). */
export function posterUrl(c: { coverUrl: string | null; steamAppId?: number | null }): string | null {
  if (c.coverUrl?.includes("images.igdb.com")) return c.coverUrl.replace("/t_cover_big/", "/t_cover_big_2x/");
  return c.steamAppId ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${c.steamAppId}/library_600x900.jpg` : null;
}
