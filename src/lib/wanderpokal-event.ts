import { prisma } from "@/lib/prisma";
import { wanderpokalForGenre, WANDERPOKAL_SCOPE } from "@/lib/wanderpocal";

/** Person in der Wanderpokal-Anzeige (Profilbild mit Rangrahmen). */
export interface WanderpokalPerson {
  id:         string;
  name:       string;
  image:      string | null;
  rankPoints: number;
}

/**
 * Wanderpokal-Bezug eines Events für die Event-Seite:
 *  - vor/während des Events: um welchen Pokal es geht und wer ihn verteidigt
 *  - nach dem Abschluss: ob dieses Event einen neuen Halter gebracht oder den Titel verteidigt hat
 */
export interface EventWanderpokalInfo {
  trophy:      string;
  /** Aktuelle Halter (leer = noch nie vergeben). */
  holders:     WanderpokalPerson[];
  heldSince:   string | null;
  defenses:    number;
  /** Ist mindestens ein Halter für dieses Event angemeldet? */
  holderPlays: boolean;
  /** Ergebnis dieses Events (nur nach Abschluss und nur, wenn es den Pokal betroffen hat). */
  outcome: null | {
    kind:     "first" | "new" | "defended";
    winners:  WanderpokalPerson[];
    /** "new": wem der Pokal abgenommen wurde. */
    previous: WanderpokalPerson[];
    /** "defended": Verteidigungen inkl. dieser; "new": Verteidigungen der Vorgänger. */
    defenses: number;
    /** "new": wie lange die Vorgänger ihn hielten (ms). */
    previousHeldMs: number | null;
  };
}

interface EventLike {
  id:       string;
  type:     string;
  category: string;
  genre:    string | null;
  hidden:   boolean;
  series?:  { genre?: string | null; hidden: boolean } | null;
}

/** Zählt dieses Event für einen Wanderpokal? Gleiche Regeln wie lib/wanderpokal-replay.ts. */
export function eventWanderpokalKey(event: EventLike): string | null {
  if (event.type === "community" || event.category === "training") return null;
  if (event.hidden || event.series?.hidden) return null;
  return wanderpokalForGenre(event.genre ?? event.series?.genre ?? null)?.key ?? null;
}

const personSelect = { id: true, username: true, name: true, image: true, rankPoints: true } as const;

export async function loadEventWanderpokal(event: EventLike, registeredUserIds: string[]): Promise<EventWanderpokalInfo | null> {
  const trophy = eventWanderpokalKey(event);
  if (!trophy) return null;

  const [holderRows, startedHere, defendedHere] = await Promise.all([
    prisma.wanderpocalHolder.findMany({
      where: { scopeType: WANDERPOKAL_SCOPE, scopeValue: trophy },
      select: { heldSince: true, defenses: true, user: { select: personSelect } },
    }),
    prisma.wanderpokalReign.findFirst({ where: { trophy, startEventId: event.id } }),
    prisma.wanderpokalReign.findFirst({ where: { trophy, defenseEventIds: { has: event.id } } }),
  ]);

  const toPerson = (u: { id: string; username: string | null; name: string | null; image: string | null; rankPoints: number | null }): WanderpokalPerson =>
    ({ id: u.id, name: u.username ?? u.name ?? "Unbekannt", image: u.image, rankPoints: u.rankPoints ?? 0 });

  let outcome: EventWanderpokalInfo["outcome"] = null;
  const reign = startedHere ?? defendedHere;
  if (reign) {
    const ids = [...reign.holderIds, ...reign.previousHolderIds];
    const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: personSelect });
    const byId = new Map(users.map(u => [u.id, toPerson(u)]));
    const people = (list: string[]) => list.map(id => byId.get(id)).filter((p): p is WanderpokalPerson => !!p);
    if (startedHere) {
      const ended = startedHere.previousHolderIds.length
        ? await prisma.wanderpokalReign.findFirst({ where: { trophy, endEventId: event.id } })
        : null;
      outcome = {
        kind:           startedHere.previousHolderIds.length ? "new" : "first",
        winners:        people(startedHere.holderIds),
        previous:       people(startedHere.previousHolderIds),
        defenses:       ended?.defenses ?? 0,
        previousHeldMs: ended?.endedAt ? ended.endedAt.getTime() - ended.startedAt.getTime() : null,
      };
    } else if (defendedHere) {
      outcome = {
        kind:           "defended",
        winners:        people(defendedHere.holderIds),
        previous:       [],
        defenses:       defendedHere.defenseEventIds.indexOf(event.id) + 1,
        previousHeldMs: null,
      };
    }
  }

  const registered = new Set(registeredUserIds);
  return {
    trophy,
    holders:     holderRows.map(h => toPerson(h.user)),
    heldSince:   holderRows[0]?.heldSince.toISOString() ?? null,
    defenses:    holderRows[0]?.defenses ?? 0,
    holderPlays: holderRows.some(h => registered.has(h.user.id)),
    outcome,
  };
}
