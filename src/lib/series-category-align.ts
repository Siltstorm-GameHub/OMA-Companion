// ============================================
// Eventtyp alter Reihen-Termine an ihre Reihe angleichen
// ============================================
// Termine einer Reihe haben immer den Eventtyp der Reihe (event-rules-guard.ts, eventRuleCategory). Ältere
// Termine können in Event.category noch einen anderen Wert haben, z.B. wenn die Reihe nachträglich auf
// Special umgestellt wurde. Die Belohnungen rechnen ohnehin mit dem Typ der Reihe (rewardEventTypeOfEvent);
// das Angleichen sorgt dafür, dass auch Anzeige, Filter und Statistiken stimmen.
// Teil von "Belohnungen nachrechnen" (reward-recalc-server.ts): Vorschau listet, Ausführen gleicht an.
//
// Gesetzt wird wie beim Speichern in der Event-Verwaltung (api/admin/events):
//   - category      = Eventtyp der Reihe (an ein Team gebunden → Training; Reihe ohne Typ → der des Termins)
//   - type          = Turnier bei "competitive"  — nur bei noch nicht abgeschlossenen Terminen
//   - spectatorMode = nur bei Special            — nur bei noch nicht abgeschlossenen Terminen

import type { Prisma, PrismaClient } from "@prisma/client";
import { eventRuleCategory, eventTypeFor, spectatorModeFor, type RuleCategory } from "./event-rules-guard";

/** Abgeschlossen, Umfragephase nach dem Abschluss oder abgesagt: Ablauf nicht mehr ändern */
const CLOSED = ["finished", "archived", "cancelled", "umfrage"];

export type SeriesCategoryFix = {
  id: string;
  title: string;
  seriesName: string;
  /** Lesbare Änderungen, z.B. "Eventtyp: fun → special" */
  changes: string[];
  /** Schon abgeschlossen (Belohnungen wurden mit dem Typ der Reihe neu gerechnet) */
  completed: boolean;
  data: { category?: RuleCategory; type?: "tournament" | "community"; spectatorMode?: boolean };
};

type Db = PrismaClient | Prisma.TransactionClient;

export async function planSeriesCategoryFixes(db: Db): Promise<SeriesCategoryFix[]> {
  const events = await db.event.findMany({
    where: { seriesId: { not: null } },
    select: {
      id: true, title: true, category: true, type: true, spectatorMode: true, status: true, squadId: true,
      completionData: true,
      series: { select: { name: true, category: true, squadId: true } },
    },
    orderBy: { startAt: "asc" },
  });
  const fixes: SeriesCategoryFix[] = [];
  for (const ev of events) {
    if (!ev.series) continue;
    const teamBound = !!(ev.squadId ?? ev.series.squadId);
    const category = eventRuleCategory({ requested: ev.category, seriesCategory: ev.series.category ?? ev.category, inSeries: true, teamBound });
    const completed = !!ev.completionData;
    const closed = completed || CLOSED.includes(ev.status);
    const data: SeriesCategoryFix["data"] = {};
    const changes: string[] = [];
    if (ev.category !== category) { data.category = category; changes.push(`Eventtyp: ${ev.category ?? "–"} → ${category}`); }
    if (!closed) {
      const type = eventTypeFor(category, ev.type);
      if (type !== ev.type) { data.type = type; changes.push(`Sieger: ${ev.type} → ${type}`); }
      const spectatorMode = spectatorModeFor(category, ev.spectatorMode);
      if (spectatorMode !== ev.spectatorMode) { data.spectatorMode = spectatorMode; changes.push("Zuschauer aus"); }
    }
    if (changes.length) fixes.push({ id: ev.id, title: ev.title, seriesName: ev.series.name, changes, completed, data });
  }
  return fixes;
}

export async function applySeriesCategoryFixes(db: Db, fixes: SeriesCategoryFix[]): Promise<void> {
  for (const f of fixes) await db.event.update({ where: { id: f.id }, data: f.data });
}
