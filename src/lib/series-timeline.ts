// Saison-Verlauf einer Eventreihe: Zustand je Termin für den Zeitstrahl (SeasonTimeline.tsx).

/** "notHeld" = abgeschlossen als "Fand nicht statt" (lib/event-completion.ts) */
export type TimelineState = "done" | "live" | "next" | "upcoming" | "cancelled" | "notHeld";

/**
 * Abgeschlossen (beendet oder Spielphase fertig) → "done", läuft/Abstimmung → "live", der erste
 * noch offene Termin → "next" (nur wenn gerade nichts läuft), Rest → "upcoming".
 * Erwartet die Termine nach Startzeit sortiert.
 */
export function timelineStates(events: { status: string; gamePhaseDone: boolean; notHeld?: boolean }[]): TimelineState[] {
  const base: TimelineState[] = events.map(e =>
    e.status === "cancelled" ? "cancelled"
      : e.notHeld ? "notHeld"
      : e.status === "finished" || e.gamePhaseDone ? "done"
      : e.status === "active" || e.status === "umfrage" ? "live"
        : "upcoming");
  if (base.includes("live")) return base;
  const firstUpcoming = base.indexOf("upcoming");
  return base.map((s, i) => (i === firstUpcoming ? "next" : s));
}
