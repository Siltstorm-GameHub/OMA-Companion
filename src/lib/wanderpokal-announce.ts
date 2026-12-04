import { prisma } from "@/lib/prisma";
import { dispatchNotification } from "@/lib/notify-dispatch";
import { DISCORD_COLORS } from "@/lib/discord-colors";
import { getWanderpokal } from "@/lib/wanderpocal";
import type { Reign } from "@/lib/wanderpokal-replay";

const DAY_MS = 24 * 3600_000;

function joinNames(names: string[]): string {
  const bold = names.map(n => `**${n}**`);
  return bold.length <= 1 ? (bold[0] ?? "") : `${bold.slice(0, -1).join(", ")} und ${bold[bold.length - 1]}`;
}

function heldFor(ms: number): string {
  const days = Math.floor(ms / DAY_MS);
  if (days < 1) return "weniger als einen Tag";
  return days === 1 ? "einen Tag" : `${days} Tage`;
}

/** Satz zur Übergabe, z.B. "**A** nimmt **B** den Pokal ab. B hielt ihn 23 Tage und verteidigte ihn 2-mal." */
export function handoverText(newNames: string[], prevNames: string[], ended: Pick<Reign, "startedAt" | "endedAt" | "defenses"> | null): string {
  const plural = newNames.length > 1;
  if (!prevNames.length || !ended) {
    return `${joinNames(newNames)} ${plural ? "holen" : "holt"} sich den Wanderpokal — er war bisher noch nie vergeben.`;
  }
  const prevPlural = prevNames.length > 1;
  const held = heldFor((ended.endedAt ?? new Date()).getTime() - ended.startedAt.getTime());
  const verb = prevPlural ? "verteidigten" : "verteidigte";
  const defended = ended.defenses === 0 ? ""
    : ended.defenses === 1 ? ` und ${verb} ihn einmal`
    : ` und ${verb} ihn ${ended.defenses}-mal`;
  const prevPlain = joinNames(prevNames).replaceAll("**", "");
  return `${joinNames(newNames)} ${plural ? "nehmen" : "nimmt"} ${joinNames(prevNames)} den Wanderpokal ab! `
    + `${prevPlain} ${prevPlural ? "hielten" : "hielt"} ihn ${held}${defended}.`;
}

/**
 * Meldet Besitzerwechsel von Wanderpokalen (Regel "wanderpokal_changed": Discord-Kanal, In-App/Push
 * an alte und neue Halter). Aufgerufen von recomputeWanderpocalHolders() nach einem Event-Abschluss.
 */
export async function announceWanderpokalHandovers(
  eventId: string,
  changes: { reign: Reign; ended: Reign | null }[],
): Promise<void> {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { title: true, seriesId: true, discordChannelId: true },
  });
  if (!event) return;

  const ids = [...new Set(changes.flatMap(c => [...c.reign.holderIds, ...c.reign.previousHolderIds]))];
  const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, username: true, name: true } });
  const nameOf = new Map(users.map(u => [u.id, u.username ?? u.name ?? "Unbekannt"]));
  const names = (list: string[]) => list.map(id => nameOf.get(id) ?? "Ehemaliges Mitglied");

  const base = process.env.NEXTAUTH_URL ?? "https://oma-app.de";
  const eventUrl = event.seriesId ? `/events/series/${event.seriesId}` : `/tournament/${eventId}`;

  for (const { reign, ended } of changes) {
    const def = getWanderpokal(reign.trophy);
    if (!def) continue;
    const newNames = names(reign.holderIds);
    const prevNames = names(reign.previousHolderIds);
    await dispatchNotification("wanderpokal_changed", {
      users: [...reign.holderIds, ...reign.previousHolderIds].filter(id => nameOf.has(id)),
      placeholders: {
        "{trophy}":          def.title,
        "{newHolders}":      newNames.join(", "),
        "{previousHolders}": prevNames.join(", ") || "–",
        "{eventName}":       event.title,
        "{eventUrl}":        eventUrl,
        "{handoverText}":    handoverText(newNames, prevNames, ended),
      },
      urlOverride: eventUrl,
      discordColor: DISCORD_COLORS.eventResult,
      discordThumbnail: `${base}${encodeURI(def.icon)}`,
    }).catch(err => console.error("[Wanderpokal] Meldung fehlgeschlagen:", err));
  }
}
