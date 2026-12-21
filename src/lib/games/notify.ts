/**
 * Benachrichtigungen der Spieleliste (In-App + Push) — nur serverseitig. Kategorie „GameSwipe & Spiele“
 * in den Einstellungen der Mitglieder.
 */

import { notifyUsers } from "@/lib/notify-dispatch";

export async function notifyGameUsers(userIds: string[], msg: { title: string; body: string; url: string }): Promise<void> {
  await notifyUsers(userIds, "game", msg);
}
