/**
 * Stellt laufende Reihen mit festem Spiel auf reine Tabellenpunkte um (lib/table-scoring.ts). Läuft im Build,
 * nur im Production-Build oder mit DB_PUSH=1, und stellt jede Reihe höchstens einmal um. Abgeschlossene Termine
 * behalten ihre Wertung. Ein Fehler hält den Build nicht auf und lässt die betroffene Reihe unverändert.
 */
import { prisma } from "@/lib/prisma";
import { freezeStatConfig, renameStreakKeys, toTableScoring, withWinnerColumns, type TableScoringConfig } from "@/lib/table-scoring";

async function main() {
  if (process.env.VERCEL_ENV !== "production" && process.env.DB_PUSH !== "1") {
    console.log("[table-scoring] übersprungen (kein Production-Build)");
    return;
  }
  const candidates = await prisma.eventSeries.findMany({
    where: { fixedGame: { not: null }, seriesStatConfig: { not: null }, status: "active" },
    select: { id: true, name: true },
  });
  let converted = 0;
  for (const { id, name } of candidates) {
    try {
      const done = await prisma.$transaction(async tx => {
        const s = await tx.eventSeries.findUnique({
          where: { id },
          select: { fixedGame: true, seriesStatConfig: true, seriesStandingsJson: true, events: { orderBy: { startAt: "asc" }, select: { id: true, completionData: true, matches: { select: { entries: { select: { statsJson: true } } } } } } },
        });
        if (!s?.fixedGame?.trim() || !s.seriesStatConfig) return false;
        const before = JSON.parse(s.seriesStatConfig) as TableScoringConfig;
        // Auch schon umgestellte Reihen: beim Abschluss gewählte Siegesspalten (ohne 🏆) einmalig nachholen
        const prepared = withWinnerColumns(before, s.events);
        if (before.tableScoring && prepared === before) return false;
        const after = toTableScoring(prepared);
        if (!before.tableScoring) for (const ev of s.events) {
          const frozen = freezeStatConfig(ev.completionData, before);
          if (frozen) await tx.event.update({ where: { id: ev.id }, data: { completionData: frozen } });
        }
        await tx.eventSeries.update({
          where: { id },
          data: {
            seriesStatConfig: JSON.stringify(after),
            seriesStandingsJson: renameStreakKeys(s.seriesStandingsJson, before.dominionBonus?.triggerStats ?? [], after.dominionBonus?.triggerStats ?? []),
          },
        });
        return true;
      }, { timeout: 30_000 });
      if (done) converted++;
    } catch (err) {
      console.error(`[table-scoring] "${name}" nicht umgestellt`, err);
    }
  }
  console.log(`[table-scoring] ${converted} Reihe(n) umgestellt.`);
}

main()
  .catch(err => console.error("[table-scoring] Umstellung fehlgeschlagen", err))
  .finally(() => prisma.$disconnect());
