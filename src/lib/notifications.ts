import { prisma } from "@/lib/prisma";
import { PREF_KEY, categoryOn, deliverOn, parsePrefs, type Channel, type NotificationType } from "@/lib/notification-prefs";

export { PREF_KEY, type NotificationType } from "@/lib/notification-prefs";

/** Bekommt dieser User Meldungen dieses Typs überhaupt (mindestens ein Kanal an)? Standard: ja. */
export function prefAllows(notificationPrefs: string | null | undefined, type: NotificationType): boolean {
  return categoryOn(parsePrefs(notificationPrefs), PREF_KEY[type]);
}

/** Wer von `userIds` darf jetzt über diesen Kanal eine Meldung dieses Typs bekommen (inkl. Ruhezeit)? */
export async function usersForChannel(userIds: string[], type: NotificationType, channel: Channel, now = new Date()): Promise<string[]> {
  if (!userIds.length) return [];
  const users = await prisma.user.findMany({
    where: { id: { in: [...new Set(userIds)] }, deletedAt: null },
    select: { id: true, notificationPrefs: true },
  });
  return users.filter(u => deliverOn(parsePrefs(u.notificationPrefs), type, channel, now)).map(u => u.id);
}

/** Gelesene Meldungen bleiben 60 Tage, ungelesene 180 Tage — danach räumt der tägliche Aufräum-Job auf. */
export const READ_NOTIFICATION_RETENTION_DAYS = 60;
export const UNREAD_NOTIFICATION_RETENTION_DAYS = 180;

export async function cleanupOldNotifications(now = Date.now()): Promise<{ deleted: number }> {
  const day = 86_400_000;
  const { count } = await prisma.inAppNotification.deleteMany({
    where: {
      OR: [
        { read: true, createdAt: { lt: new Date(now - READ_NOTIFICATION_RETENTION_DAYS * day) } },
        { createdAt: { lt: new Date(now - UNREAD_NOTIFICATION_RETENTION_DAYS * day) } },
      ],
    },
  });
  return { deleted: count };
}

// Reine In-App-Schreiber. Für Meldungen an Mitglieder besser notifyUsers / dispatchNotification
// (lib/notify-dispatch.ts) nehmen — die schicken zusätzlich Push und DM nach den Einstellungen.

export async function createNotification(
  userId: string,
  data: { type: NotificationType; title: string; body: string; url?: string },
) {
  return createNotificationForUsers([userId], data).catch(() => {});
}

/** In-App-Meldung an mehrere User (nur an die, die den Kanal "App" dieser Kategorie anhaben) */
export async function createNotificationForUsers(
  userIds: string[],
  data: { type: NotificationType; title: string; body: string; url?: string },
) {
  const eligibleIds = await usersForChannel(userIds, data.type, "app");
  if (!eligibleIds.length) return;
  await prisma.inAppNotification.createMany({
    data: eligibleIds.map((userId) => ({ userId, ...data })),
  });
}
