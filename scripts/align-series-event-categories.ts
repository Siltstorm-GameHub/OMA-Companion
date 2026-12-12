/**
 * Eventtyp alter Reihen-Termine an ihre Reihe angleichen (einmalig).
 *
 * Termine einer Reihe haben immer den Eventtyp der Reihe (lib/event-rules-guard.ts, eventRuleCategory).
 * Ältere Termine können in Event.category noch einen anderen Wert haben, z.B. wenn die Reihe nachträglich
 * auf Special umgestellt wurde. Die Belohnungen rechnen seit 2026-12-12 ohnehin mit dem Typ der Reihe
 * (rewardEventTypeOfEvent) — das Skript gleicht die gespeicherten Werte an, damit Anzeige, Filter und
 * Statistiken stimmen.
 *
 * Gesetzt wird wie beim Speichern in der Event-Verwaltung (api/admin/events):
 *   - category      = Eventtyp der Reihe (an ein Team gebunden → Training)
 *   - type          = Turnier bei "competitive", sonst unverändert   (nur noch nicht abgeschlossene Termine)
 *   - spectatorMode = nur bei Special                               (nur noch nicht abgeschlossene Termine)
 * Abgeschlossene Termine bekommen nur die Kategorie, damit sich ihr Ablauf nicht nachträglich ändert.
 * Belohnungen werden NICHT gebucht: Dafür danach im Admin-Bereich „Belohnungen nachrechnen“ ausführen
 * oder beim Termin „Ergebnisse bestätigen“.
 *
 *   npx tsx scripts/align-series-event-categories.ts          (zeigt nur, was passieren würde)
 *   npx tsx scripts/align-series-event-categories.ts --apply  (gleicht an)
 */
import { prisma } from "@/lib/prisma";
import { eventRuleCategory, eventTypeFor, spectatorModeFor } from "@/lib/event-rules-guard";

const apply = process.argv.includes("--apply");
// Abgeschlossen, in der Umfragephase nach dem Abschluss oder abgesagt: Ablauf nicht mehr ändern
const FINISHED = ["finished", "archived", "cancelled", "umfrage"];

async function main() {
  const events = await prisma.event.findMany({
    where: { seriesId: { not: null } },
    select: {
      id: true, title: true, category: true, type: true, spectatorMode: true, status: true, squadId: true,
      completionData: true,
      series: { select: { name: true, category: true, squadId: true } },
    },
    orderBy: { startAt: "asc" },
  });

  let changed = 0;
  const completedToRecheck: string[] = [];
  for (const ev of events) {
    if (!ev.series) continue;
    const teamBound = !!(ev.squadId ?? ev.series.squadId);
    // Reihe ohne Eventtyp: der des Termins bleibt (wie rewardEventTypeOfEvent in lib/reward-rules.ts)
    const category = eventRuleCategory({ requested: ev.category, seriesCategory: ev.series.category ?? ev.category, inSeries: true, teamBound });
    const finished = FINISHED.includes(ev.status) || !!ev.completionData;
    const data: { category?: typeof category; type?: "tournament" | "community"; spectatorMode?: boolean } = {};
    if (ev.category !== category) data.category = category;
    if (!finished) {
      const type = eventTypeFor(category, ev.type);
      if (type !== ev.type) data.type = type;
      const spectatorMode = spectatorModeFor(category, ev.spectatorMode);
      if (spectatorMode !== ev.spectatorMode) data.spectatorMode = spectatorMode;
    }
    if (Object.keys(data).length === 0) continue;

    changed++;
    const parts = Object.entries(data).map(([k, v]) => `${k}: ${String(ev[k as keyof typeof data])} → ${String(v)}`);
    console.log(`${apply ? "✔" : "•"} ${ev.series.name} · ${ev.title} (${ev.id}, ${ev.status}) — ${parts.join(", ")}`);
    if (data.category && ev.completionData) completedToRecheck.push(`${ev.title} (${ev.id})`);
    if (apply) await prisma.event.update({ where: { id: ev.id }, data });
  }

  console.log(`\n${changed} von ${events.length} Reihen-Terminen ${apply ? "angeglichen" : "würden angeglichen"}.`);
  if (completedToRecheck.length) {
    console.log(`\nDavon schon abgeschlossen (${completedToRecheck.length}) — Belohnungen danach nachrechnen lassen:`);
    for (const line of completedToRecheck) console.log(`  - ${line}`);
  }
  if (!apply && changed) console.log("\nZum Ausführen: npx tsx scripts/align-series-event-categories.ts --apply");
}

main()
  .catch(err => { console.error(err); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
