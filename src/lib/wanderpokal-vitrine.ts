import { prisma } from "@/lib/prisma";
import { WANDERPOKALE } from "@/lib/wanderpocal";
import { eventWanderpokalKey, type WanderpokalPerson } from "@/lib/wanderpokal-event";

/** Eine Gravurplatte: eine Amtszeit eines Wanderpokals. */
export interface VitrinePlaque {
  holders:   WanderpokalPerson[];
  startedAt: string;
  endedAt:   string | null;
  defenses:  number;
}

export interface VitrineTrophy {
  key:     string;
  /** Neueste Amtszeit zuerst; die erste ist die laufende (endedAt = null), falls es eine gibt. */
  plaques: VitrinePlaque[];
  /** Nächstes Event, das für diesen Pokal zählt. */
  next:    { id: string; title: string; startAt: string; seriesId: string | null } | null;
  /** Rekorde dieses Pokals. */
  longestReignMs: number | null;
  mostDefenses:   number;
}

const DONE_STATUSES = ["finished", "archived", "cancelled", "umfrage"];

/** Alle Daten der Pokalvitrine (Rangliste): Halter, Historie als Gravurplatten, nächste Chance. */
export async function loadPokalvitrine(): Promise<VitrineTrophy[]> {
  const now = new Date();
  const [reigns, upcoming] = await Promise.all([
    prisma.wanderpokalReign.findMany({ orderBy: { startedAt: "desc" } }),
    prisma.event.findMany({
      where: {
        startAt: { gte: now }, status: { notIn: DONE_STATUSES }, hidden: false, type: { not: "community" },
        category: { not: "training" },
        OR: [{ approvalStatus: null }, { approvalStatus: { notIn: ["pending", "rejected"] } }],
      },
      orderBy: { startAt: "asc" },
      take: 150,
      select: {
        id: true, title: true, startAt: true, type: true, category: true, genre: true, hidden: true, seriesId: true,
        series: { select: { genre: true, hidden: true } },
      },
    }),
  ]);

  const userIds = [...new Set(reigns.flatMap(r => r.holderIds))];
  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, username: true, name: true, image: true, rankPoints: true },
  });
  const people = new Map<string, WanderpokalPerson>(users.map(u => [u.id, {
    id: u.id, name: u.username ?? u.name ?? "Unbekannt", image: u.image, rankPoints: u.rankPoints ?? 0,
  }]));

  const nextByTrophy = new Map<string, VitrineTrophy["next"]>();
  for (const ev of upcoming) {
    const key = eventWanderpokalKey(ev);
    if (!key || nextByTrophy.has(key)) continue;
    nextByTrophy.set(key, { id: ev.id, title: ev.title, startAt: ev.startAt.toISOString(), seriesId: ev.seriesId });
  }

  return WANDERPOKALE.map(w => {
    const own = reigns.filter(r => r.trophy === w.key);
    const durations = own.map(r => (r.endedAt ?? now).getTime() - r.startedAt.getTime());
    return {
      key: w.key,
      plaques: own.map(r => ({
        holders:   r.holderIds.map(id => people.get(id) ?? { id, name: "Ehemaliges Mitglied", image: null, rankPoints: 0 }),
        startedAt: r.startedAt.toISOString(),
        endedAt:   r.endedAt?.toISOString() ?? null,
        defenses:  r.defenses,
      })),
      next: nextByTrophy.get(w.key) ?? null,
      longestReignMs: durations.length ? Math.max(...durations) : null,
      mostDefenses:   own.reduce((m, r) => Math.max(m, r.defenses), 0),
    };
  });
}
