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

export type NextWanderpokalEvent = NonNullable<VitrineTrophy["next"]>;

/** Nächstes anstehende Event je Pokal (sichtbar, freigegeben, zählt für einen Wanderpokal). */
export async function loadNextWanderpokalEvents(now = new Date()): Promise<Map<string, NextWanderpokalEvent>> {
  const upcoming = await prisma.event.findMany({
    where: {
      startAt: { gte: now }, status: { notIn: DONE_STATUSES }, hidden: false, type: { not: "community" },
      category: { not: "training" },
      OR: [{ approvalStatus: null }, { approvalStatus: { notIn: ["pending", "rejected"] } }],
    },
    orderBy: { startAt: "asc" },
    take: 150,
    select: {
      id: true, title: true, startAt: true, type: true, category: true, genre: true, hidden: true, seriesId: true,
      series: { select: { genre: true, hidden: true, approvalStatus: true } },
    },
  });
  const next = new Map<string, NextWanderpokalEvent>();
  for (const ev of upcoming) {
    if (ev.series?.approvalStatus === "pending" || ev.series?.approvalStatus === "rejected") continue;
    const key = eventWanderpokalKey(ev);
    if (!key || next.has(key)) continue;
    next.set(key, { id: ev.id, title: ev.title, startAt: ev.startAt.toISOString(), seriesId: ev.seriesId });
  }
  return next;
}

/** Alle Daten der Pokalvitrine (Rangliste): Halter, Historie als Gravurplatten, nächste Chance. */
export async function loadPokalvitrine(): Promise<VitrineTrophy[]> {
  const now = new Date();
  const [reigns, nextByTrophy] = await Promise.all([
    prisma.wanderpokalReign.findMany({ orderBy: { startedAt: "desc" } }),
    loadNextWanderpokalEvents(now),
  ]);

  const userIds = [...new Set(reigns.flatMap(r => r.holderIds))];
  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, username: true, name: true, image: true, rankPoints: true },
  });
  const people = new Map<string, WanderpokalPerson>(users.map(u => [u.id, {
    id: u.id, name: u.username ?? u.name ?? "Unbekannt", image: u.image, rankPoints: u.rankPoints ?? 0,
  }]));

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

/** Wie lange eine Übergabe auf der Übersicht hervorgehoben wird. */
export const HOME_HANDOVER_DAYS = 3;

/** Mini-Regal der Übersicht (Ranglisten-Kachel) + jüngste Übergabe + nächstes Event je Pokal. */
export interface HomeWanderpokale {
  shelf:    { key: string; holderIds: string[] }[];
  handover: { trophy: string; winners: string[]; previous: string[]; at: string } | null;
  next:     Record<string, NextWanderpokalEvent>;
}

/** Nicht nutzerbezogen — wird auf der Übersicht im Speicher zwischengespeichert. */
export async function loadHomeWanderpokale(now = new Date()): Promise<HomeWanderpokale> {
  const since = new Date(now.getTime() - HOME_HANDOVER_DAYS * 24 * 3600_000);
  const [current, latest, nextByTrophy] = await Promise.all([
    prisma.wanderpokalReign.findMany({ where: { endedAt: null }, select: { trophy: true, holderIds: true } }),
    prisma.wanderpokalReign.findFirst({ where: { startedAt: { gte: since } }, orderBy: { startedAt: "desc" } }),
    loadNextWanderpokalEvents(now),
  ]);
  let handover: HomeWanderpokale["handover"] = null;
  if (latest) {
    const users = await prisma.user.findMany({
      where: { id: { in: [...latest.holderIds, ...latest.previousHolderIds] } },
      select: { id: true, username: true, name: true },
    });
    const nameOf = new Map(users.map(u => [u.id, u.username ?? u.name ?? "Unbekannt"]));
    const names = (ids: string[]) => ids.map(id => nameOf.get(id) ?? "Ehemaliges Mitglied");
    handover = { trophy: latest.trophy, winners: names(latest.holderIds), previous: names(latest.previousHolderIds), at: latest.startedAt.toISOString() };
  }
  const byTrophy = new Map(current.map(r => [r.trophy, r.holderIds]));
  return {
    shelf: WANDERPOKALE.map(w => ({ key: w.key, holderIds: byTrophy.get(w.key) ?? [] })),
    handover,
    next: Object.fromEntries(nextByTrophy),
  };
}
