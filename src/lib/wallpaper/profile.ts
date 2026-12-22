import { prisma } from "@/lib/prisma";
import { getUserLook } from "@/lib/cosmetics/service";
import { getShopSettings } from "@/lib/cosmetics/config";
import { isSeasonRunning, seasonWindow } from "@/lib/cosmetics/availability";
import { SEASON_ORDER, isSeasonActive, seasonEnd, type SeasonWindow } from "@/lib/cosmetics/catalog";
import { userEventPlace } from "@/lib/event-medals";
import { displayName } from "@/lib/teams";
import { buildHoldersMap, getUserTrophies, getWanderpokal, WANDERPOKAL_SCOPE } from "@/lib/wanderpocal";
import type { WallpaperProfile, WallpaperWin } from "./render";
import type { SpecialKey } from "./specials";

/** Mehr Köpfe wären auf einem Wallpaper nicht mehr zu erkennen. */
const MAX_MEMBERS = 24;
const MAX_WINS = 12;

/**
 * Bild über den Next-Bildoptimierer (same-origin) laden: Ein direkt vom Discord-CDN geladenes Bild würde das
 * Canvas "verschmutzen" (tainted) und den PNG-Export blockieren. Discord liefert mit ?size=… groß genug.
 */
export function studioImage(url: string | null | undefined, width: 640 | 1080): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.hostname === "cdn.discordapp.com") u.searchParams.set("size", width === 1080 ? "1024" : "512");
    return `/_next/image?url=${encodeURIComponent(u.toString())}&w=${width}&q=${width === 1080 ? 100 : 90}`;
  } catch { return null; }
}

const day = (d: Date) => d.toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Berlin" });

/** Turniersiege (wie Gold in der Rangliste, neueste zuerst). `wantedId`: ein verlinkter, auch älterer Sieg. */
async function loadEventWins(userId: string, wantedId: string | null): Promise<WallpaperWin[]> {
  const regs = await prisma.eventRegistration.findMany({
    where: {
      userId, role: { not: "spectator" },
      event: {
        completionData: { not: null }, status: { in: ["finished", "umfrage", "archived"] }, hidden: false,
        OR: [{ seriesId: null }, { series: { hidden: false } }],
      },
    },
    select: { teamEntryId: true, event: { select: { id: true, title: true, startAt: true, completionData: true } } },
    orderBy: { event: { startAt: "desc" } },
    take: 300,
  });
  const wins: WallpaperWin[] = [];
  for (const r of regs) {
    if (wins.length >= MAX_WINS && r.event.id !== wantedId) continue;
    try {
      const res = userEventPlace(JSON.parse(r.event.completionData as string), userId, r.teamEntryId);
      if (res?.place !== 1) continue;
      wins.push({
        id: r.event.id, label: "Sieg", title: r.event.title, trophy: null,
        detail: `${res.total > 1 ? `Platz 1 von ${res.total}  ·  ` : ""}${day(r.event.startAt)}`,
      });
    } catch { /* kaputte Ergebnisdaten */ }
  }
  return wins;
}

/** Alles aus dem eigenen Profil, was sich im Wallpaper-Studio zeigen lässt. */
export async function loadWallpaperProfile(user: { id: string; rankPoints: number | null }, wantedWin: string | null = null): Promise<WallpaperProfile> {
  const points = user.rankPoints ?? 0;
  const [look, above, memberships, holders, eventWins] = await Promise.all([
    getUserLook(user.id),
    // Ohne Rangpunkte kein Platz: sonst stünden alle Neuen gemeinsam auf dem letzten Rang
    points > 0 ? prisma.user.count({ where: { rankPoints: { gt: points }, deletedAt: null } }) : null,
    prisma.squadMembership.findMany({
      where: { userId: user.id, squad: { hidden: false } }, orderBy: { joinedAt: "asc" },
      select: { squad: { select: {
        id: true, name: true,
        memberships: {
          where: { user: { deletedAt: null } }, orderBy: { joinedAt: "asc" }, take: MAX_MEMBERS,
          select: { user: { select: { name: true, username: true, image: true } } },
        },
      } } },
    }),
    prisma.wanderpocalHolder.findMany({ where: { scopeType: WANDERPOKAL_SCOPE, userId: user.id } }),
    loadEventWins(user.id, wantedWin),
  ]);
  const held = getUserTrophies(buildHoldersMap(holders), user.id).flatMap((h) => {
    const def = getWanderpokal(h.scopeValue);
    return def ? [{ def, since: h.heldSince, defenses: h.defenses }] : [];
  });
  return {
    rank: above === null ? null : above + 1,
    title: look.title ?? null,
    teams: memberships.map(({ squad }) => ({
      id: squad.id, name: squad.name,
      members: squad.memberships.map((m) => ({ name: displayName(m.user), avatar: studioImage(m.user.image, 640) })),
    })),
    trophies: held.map(({ def }) => ({ key: def.key, title: def.title, icon: def.icon })),
    wins: [
      ...held.map(({ def, since, defenses }) => ({
        id: `trophy:${def.key}`, label: "Wanderpokal", title: def.title, trophy: def.key,
        detail: `Seit ${day(since)}${defenses > 0 ? `  ·  ${defenses}× verteidigt` : ""}`,
      })),
      ...eventWins,
    ],
    frame: look.frame ?? null,
    aura: look.aura ?? null,
    nameColor: look.nameColor ?? null,
  };
}

/**
 * Zeitraum des OMA-Jubiläums ("MM-DD" bis "MM-DD"). null = Motiv ist fertig, wird aber noch nicht angeboten,
 * weil das Datum fehlt.
 */
export const ANNIVERSARY: SeasonWindow | null = null as SeasonWindow | null;

/** Saison-Motive, die gerade laufen — dieselben Zeiträume wie im Shop (/admin/shop). */
export async function loadSeasonMotifs(now = new Date()): Promise<{ key: SpecialKey; until: string }[]> {
  const settings = await getShopSettings();
  const until = (d: Date) => d.toLocaleDateString("de-DE", { day: "numeric", month: "numeric", timeZone: "Europe/Berlin" });
  const running: { key: SpecialKey; until: string }[] = SEASON_ORDER.filter((k) => isSeasonRunning(k, settings, now))
    .map((key) => ({ key, until: until(seasonEnd(key, now, seasonWindow(key, settings))) }));
  // "winter" dient nur als Schlüssel; gerechnet wird mit dem übergebenen Zeitraum
  if (ANNIVERSARY && isSeasonActive("winter", now, ANNIVERSARY)) running.unshift({ key: "anniversary", until: until(seasonEnd("winter", now, ANNIVERSARY)) });
  return running;
}
