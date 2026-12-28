/** Ähnliche Spiele für die Spieleseite — rein, client-sicher; Tests: similar.test.ts */

export interface SimilarInput {
  id: string;
  name: string;
  playGenres: string[];
  genres: string[];
  modes: string[];
  minPlayers: number | null;
  maxPlayers: number | null;
  inCount: number;
}

const shared = (a: string[], b: string[]) => a.filter(x => b.includes(x)).length;

/**
 * Am ähnlichsten zuerst: gleiches Spielgenre zählt am meisten, dann feine Genres, Spielmodus und eine passende
 * Höchstzahl an Spielern. Bei Gleichstand gewinnt, was mehr Leute am Start haben. Ohne gemeinsames Genre kein Treffer.
 */
export function similarGames<T extends SimilarInput>(game: SimilarInput, all: T[], take: number): T[] {
  const score = (g: T): number => {
    const genre = shared(game.playGenres, g.playGenres) * 3 + shared(game.genres, g.genres);
    if (genre === 0) return 0;
    const players = game.maxPlayers !== null && g.maxPlayers !== null && Math.abs(game.maxPlayers - g.maxPlayers) <= 2 ? 1 : 0;
    return genre + shared(game.modes, g.modes) + players;
  };
  return all
    .filter(g => g.id !== game.id)
    .map(g => ({ g, s: score(g) }))
    .filter(x => x.s > 0)
    .sort((a, b) => b.s - a.s || b.g.inCount - a.g.inCount || a.g.name.localeCompare(b.g.name, "de"))
    .slice(0, take)
    .map(x => x.g);
}
