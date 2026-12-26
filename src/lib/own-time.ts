// ============================================
// "Spiel, wann du willst" — Events, bei denen jeder für sich spielt und sein Ergebnis selbst meldet
// ============================================
// Es gibt dafür keine eigene Einstellung, es ergibt sich aus den vorhandenen Daten: länger als 24 Stunden
// (lib/event-period.ts) und Wertungsformat — oder Runde einer Challenge-Reihe ohne Spielplan.
// Nicht: K.-o./Liga/Gruppen (feste Gegner), Team-Modus (gemeinsam) und OMA Blocks (wertet selbst).

import { BLOCKS_GAME } from "@/lib/blocks/event-config";
import { isPeriodEvent } from "@/lib/event-period";
import { formatBerlinDateTime } from "@/lib/time";
import { isDrawFormat } from "@/lib/tournaments/draw-plan";
import { isStatFormat } from "@/lib/tournaments/stat-rounds";

export const OWN_TIME_LABEL = "Spiel, wann du willst";
export const OWN_TIME_HINT = "Kein fester Termin: Du kannst jederzeit im Zeitraum mitmachen.";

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

/** Erklärung für die Eventseite, steht direkt hinter dem Label. Ohne Wertungsformat gibt es nichts zu melden. */
export function ownTimeText(ev: { endAt: Date; format: string | null }): string {
  const end = formatBerlinDateTime(ev.endAt, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return isStatFormat(ev.format)
    ? `Melde dein Ergebnis mit Screenshot bis ${end} Uhr.`
    : `Mitmachen kannst du bis ${end} Uhr.`;
}
