import { prisma } from "@/lib/prisma";
import { loadNextWanderpokalEvents, type NextWanderpokalEvent } from "@/lib/wanderpokal-vitrine";

/**
 * Übergabe-Moment: Wer einen Wanderpokal gewinnt oder verliert, bekommt beim nächsten App-Start
 * einmalig ein Overlay (components/WanderpokalMoment.tsx). "Gesehen" merkt sich der Browser —
 * über `key`, nicht die Datenbank-ID: "Wanderpokal neu berechnen" legt die Amtszeiten neu an.
 */
export const MOMENT_DAYS = 7;

export interface ReignLike {
  trophy:            string;
  holderIds:         string[];
  previousHolderIds: string[];
  startedAt:         Date;
  startEventId:      string;
}

export interface PickedMoment<R extends ReignLike = ReignLike> {
  kind:  "won" | "lost";
  reign: R;
}

/**
 * Je Pokal zählt nur die jüngste Amtszeit, die die Person betrifft: gewonnen und danach wieder
 * verloren → nur "verloren"; verloren und zurückgeholt → nur "gewonnen". Bleibt die Person bei
 * einem Teamwechsel Halter, gibt es keinen Moment. Neueste zuerst.
 */
export function pickWanderpokalMoments<R extends ReignLike>(reigns: R[], userId: string): PickedMoment<R>[] {
  const sorted = [...reigns].sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime());
  const done = new Set<string>();
  const out: PickedMoment<R>[] = [];
  for (const r of sorted) {
    if (done.has(r.trophy)) continue;
    const holds = r.holderIds.includes(userId);
    const held = r.previousHolderIds.includes(userId);
    if (!holds && !held) continue;
    done.add(r.trophy);
    if (holds && !held) out.push({ kind: "won", reign: r });
    else if (held && !holds) out.push({ kind: "lost", reign: r });
  }
  return out;
}

export interface WanderpokalMomentData {
  /** Stabiler Schlüssel für "schon gesehen". */
  key:      string;
  kind:     "won" | "lost";
  trophy:   string;
  /** Event, bei dem der Pokal den Halter wechselte (für die Teilen-Karte). */
  eventId:  string;
  at:       string;
  /** Gewinner:innen ohne die Person selbst (Team-Events). */
  partners: string[];
  /** "won": wem der Pokal abgenommen wurde (leer = erste Vergabe). "lost": wer ihn genommen hat. */
  others:   string[];
  /** Amtszeit, die mit diesem Wechsel endete (Vorgänger bzw. die eigene). */
  endedHeldMs:   number | null;
  endedDefenses: number;
  /** "lost": nächstes Event für die Revanche. */
  revanche: NextWanderpokalEvent | null;
}

export async function loadWanderpokalMoments(userId: string, now = new Date()): Promise<WanderpokalMomentData[]> {
  const since = new Date(now.getTime() - MOMENT_DAYS * 24 * 3600_000);
  const reigns = await prisma.wanderpokalReign.findMany({
    where: { startedAt: { gte: since }, OR: [{ holderIds: { has: userId } }, { previousHolderIds: { has: userId } }] },
  });
  const picked = pickWanderpokalMoments(reigns, userId);
  if (picked.length === 0) return [];

  const [ended, users, next] = await Promise.all([
    prisma.wanderpokalReign.findMany({
      where: { OR: picked.map(p => ({ trophy: p.reign.trophy, endEventId: p.reign.startEventId })) },
      select: { trophy: true, endEventId: true, startedAt: true, endedAt: true, defenses: true },
    }),
    prisma.user.findMany({
      where: { id: { in: [...new Set(picked.flatMap(p => [...p.reign.holderIds, ...p.reign.previousHolderIds]))] } },
      select: { id: true, username: true, name: true },
    }),
    picked.some(p => p.kind === "lost") ? loadNextWanderpokalEvents(now) : Promise.resolve(new Map<string, NextWanderpokalEvent>()),
  ]);
  const nameOf = new Map(users.map(u => [u.id, u.username ?? u.name ?? "Unbekannt"]));
  const names = (ids: string[]) => ids.filter(id => id !== userId).map(id => nameOf.get(id) ?? "Ehemaliges Mitglied");

  return picked.map(({ kind, reign }) => {
    const end = ended.find(e => e.trophy === reign.trophy && e.endEventId === reign.startEventId);
    return {
      key:      `${reign.trophy}:${reign.startEventId}:${kind}`,
      kind,
      trophy:   reign.trophy,
      eventId:  reign.startEventId,
      at:       reign.startedAt.toISOString(),
      partners: kind === "won" ? names(reign.holderIds) : [],
      others:   kind === "won" ? names(reign.previousHolderIds) : names(reign.holderIds),
      endedHeldMs:   end?.endedAt ? end.endedAt.getTime() - end.startedAt.getTime() : null,
      endedDefenses: end?.defenses ?? 0,
      revanche: kind === "lost" ? next.get(reign.trophy) ?? null : null,
    };
  });
}
