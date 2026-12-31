// ============================================
// Einzelne Challenge ("Spiel, wann du willst") — Events, bei denen jeder für sich spielt und sein Ergebnis selbst meldet
// ============================================
// Es gibt dafür keine eigene Einstellung, es ergibt sich aus den vorhandenen Daten: länger als 24 Stunden
// (lib/event-period.ts) und Wertungsformat — oder Runde einer Challenge-Reihe ohne Spielplan.
// Einstieg, Meldefrist und Abschluss: lib/challenge.ts.
// Nicht: K.-o./Liga/Gruppen (feste Gegner), Team-Modus (gemeinsam) und OMA Blocks (wertet selbst).

import { BLOCKS_GAME } from "@/lib/blocks/event-config";
import { isPeriodEvent } from "@/lib/event-period";
import { formatBerlinDateTime } from "@/lib/time";
import { isDrawFormat } from "@/lib/tournaments/draw-plan";
import { isStatFormat } from "@/lib/tournaments/stat-rounds";

export const OWN_TIME_LABEL = "Challenge";
export const OWN_TIME_HINT = "Challenge: Spiel, wann du willst. Du kannst jederzeit im Zeitraum mitmachen.";

type OwnTimeInput = {
  startAt: Date;
  endAt: Date | null;
  format: string | null;
  game: string | null;
  teamMode: boolean;
  series?: { scheduleMode: string | null; fixedGame: string | null } | null;
};

export function isOwnTimeEvent(ev: OwnTimeInput): boolean {
  if (!isPeriodEvent(ev) || ev.teamMode) return false;
  if ((ev.game ?? ev.series?.fixedGame) === BLOCKS_GAME) return false;
  return isStatFormat(ev.format) || (ev.series?.scheduleMode === "runden" && !isDrawFormat(ev.format));
}

/**
 * Erklärung für die Eventseite, steht direkt hinter dem Label. deadline = Meldefrist (lib/challenge.ts),
 * null = bis zum Abschluss. Ohne Wertungsformat gibt es nichts zu melden.
 */
export function ownTimeText(ev: { endAt: Date; format: string | null; deadline: Date | null }): string {
  const fmt = (d: Date) => formatBerlinDateTime(d, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const play = `Spiel, wann du willst, bis ${fmt(ev.endAt)} Uhr.`;
  if (!isStatFormat(ev.format)) return play;
  if (!ev.deadline) return `${play} Dein Ergebnis meldest du mit Screenshot. Das geht auch danach noch, bis die Challenge abgeschlossen wird.`;
  if (ev.deadline <= ev.endAt) return `${play} Bis dahin meldest du auch dein Ergebnis mit Screenshot.`;
  return `${play} Dein Ergebnis kannst du bis ${fmt(ev.deadline)} Uhr mit Screenshot melden.`;
}
