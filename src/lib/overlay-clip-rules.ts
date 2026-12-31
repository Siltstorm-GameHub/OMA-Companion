/**
 * Regeln, welche Clips im Community-Clip-Loop laufen und wie — ohne Datenbank, damit testbar.
 *
 * Bei Spielen ab 18 und Kanälen mit Inhaltskennzeichnung zeigt der Twitch-Player erst einen Alters-Hinweis,
 * den in OBS niemand wegklickt. Hat der Kanalinhaber uns bei Twitch das Recht CLIP_VIDEO_SCOPE gegeben,
 * spielt das Overlay stattdessen das Video selbst ab ("direct") — sonst fällt der Clip heraus.
 */

/** Warum ein Clip nicht im Loop läuft (null = läuft). */
export type ClipRestriction = "blocked" | "channel" | "game" | null;

/** Recht für Helix "Get Clips Download" — nur damit gibt Twitch die Video-Adresse eines Clips heraus. */
export const CLIP_VIDEO_SCOPE = "channel:manage:clips";

type Has = { has(key: string): boolean };

export function clipStatus(
  clip: { id: string; channelLogin: string; gameId: string | null },
  { blocked, labelledChannels, matureGames, directChannels }: { blocked: Has; labelledChannels: Has; matureGames: Has; directChannels: Has },
): { restriction: ClipRestriction; direct: boolean } {
  // Ausgeschlossen heißt ausgeschlossen — unabhängig vom Alters-Hinweis.
  if (blocked.has(clip.id)) return { restriction: "blocked", direct: false };
  const gate = labelledChannels.has(clip.channelLogin) ? "channel" as const
    : clip.gameId && matureGames.has(clip.gameId) ? "game" as const : null;
  if (!gate) return { restriction: null, direct: false };
  return directChannels.has(clip.channelLogin) ? { restriction: null, direct: true } : { restriction: gate, direct: false };
}
