// Hinweis für Event-Verwalter zum Umstieg auf das feste Belohnungssystem (lib/reward-rules.ts).
// Wird bis Ende Januar 2027 angezeigt, danach verschwindet er von selbst.

const SHOW_UNTIL = new Date("2027-02-01T00:00:00+01:00");

export default function RewardSystemBanner({ series = false }: { series?: boolean }) {
  if (Date.now() >= SHOW_UNTIL.getTime()) return null;
  return (
    <div className="rounded-card border border-sky-500/25 bg-sky-500/[0.07] px-4 py-3 text-xs text-sky-100/90 space-y-1">
      <p className="text-sm font-semibold text-sky-200">Neu: feste Belohnungen für alle Events</p>
      <p>
        Münzen und Rang-Punkte sind jetzt fest vorgegeben: 20 Münzen fürs Mitmachen, 150/100/50 Münzen für das Podium,
        10 bis 1 Rang-Punkte für Platz 1–10 (ohne Sieger 1 Rang-Punkt). Laufende Events
        {series ? " und alle offenen Termine dieser Reihe" : ""} nutzen beim Abschluss automatisch die neuen Werte —
        du musst nichts umstellen. Was genau ausgezahlt wird, steht im Reiter „Belohnungen“.
      </p>
      {series && (
        <p>
          Reihen haben keine eigene Endwertung mehr: Jeder Termin zahlt wie ein Event aus. Die Reihentabelle zählt nur noch
          für die Reihe selbst. Eine laufende Dominion-Schwelle gilt bis zum Saisonende weiter.
        </p>
      )}
      <p className="text-sky-200/70">Rang-Punkte seit dem Reset (13.11.2026) werden einmalig nach den neuen Regeln neu berechnet. Münzen bleiben, wie sie sind.</p>
    </div>
  );
}
