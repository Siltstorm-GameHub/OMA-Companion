/**
 * Eigene Spiele der Community in der Spieleliste (/spiele) — client-sicher, kein Prisma.
 *
 * Sie stehen in keinem Shop, deshalb kommen ihre Angaben von hier (angelegt von own-games-server.ts beim
 * Deploy und im täglichen Abgleich). Steam/IGDB werden für sie nie befragt. OMA Blocks kann bei der Spielwahl
 * gewinnen (lib/game-vote); OMAgeddon ist ein Solospiel und steht dort deshalb nie zur Wahl.
 * Titelbilder: scripts/generate-own-game-covers.ts.
 */

import { BLOCKS_GAME } from "@/lib/blocks/event-config";
import type { GameFields } from "./draft";
import { gameNameKey } from "./slug";

export interface OwnGame {
  name: string;
  /** Hier wird es direkt in der App gespielt */
  href: string;
  coverUrl: string;
  releaseYear: number;
  fields: GameFields;
}

export const OWN_GAMES: OwnGame[] = [
  {
    name: BLOCKS_GAME, href: "/games/blocks", coverUrl: "/game-covers/oma-blocks.jpg", releaseYear: 2026,
    fields: {
      description: "Das Puzzlespiel der Community, direkt hier in der App. Räum allein Reihen ab und kletter in der Monatsrangliste, oder schick den anderen im Versus graue Reihen, bis nur noch einer übrig ist.",
      genres: ["puzzle"], tags: ["competitive", "beginner"], modes: ["solo", "pvp"], platforms: ["pc", "mobile"],
      crossplay: true, isFree: true, minPlayers: 1, maxPlayers: 8, sessionLength: "kurz",
    },
  },
  {
    name: "OMAgeddon", href: "/games/omageddon", coverUrl: "/game-covers/omageddon.jpg", releaseYear: 2026,
    fields: {
      description: "Arena-Spiel mit der Altmeisterin, direkt hier in der App. Kämpf dich durch die Kampagne mit Geschichten aus unserer Community, oder halte im Endlos-Modus so lange durch, wie du kannst. Noch eine Testversion.",
      genres: ["action"], tags: ["funny"], modes: ["solo"], platforms: ["pc", "mobile"],
      crossplay: false, isFree: true, minPlayers: 1, maxPlayers: 1, sessionLength: "kurz",
    },
  },
];

export function ownGameOf(name: string | null | undefined): OwnGame | null {
  const key = name ? gameNameKey(name) : "";
  return key ? OWN_GAMES.find(g => gameNameKey(g.name) === key) ?? null : null;
}
