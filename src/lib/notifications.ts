import { prisma } from "@/lib/prisma";

export type NotificationType =
  | "badge"
  | "quest"
  | "event_result"
  | "event_start"
  | "points"
  | "coins"
  | "clip"
  | "admin"
  | "server"
  | "game"
  | "event_comment"
  // Persönliche Event-Meldungen (Check-in, Auslosung, dein Match, Ergebnis …) — eigener Schalter
  // "Meine Events", getrennt von Ankündigungen neuer Events ("event_start" → Schalter "Neue Events")
  | "event_personal"
  // Teams: Einladungen, Beitrittsanfragen, Aufnahme, Rollenwechsel
  | "team";

// Mapping von NotificationType auf den Präferenz-Key (auch von notify-dispatch.ts genutzt)
export const PREF_KEY: Record<NotificationType, string> = {
  badge:        "badge",
  quest:        "quest",
  event_result: "event",
  event_start:  "event",
  points:       "points",
  coins:        "points",
  clip:         "clip",
  admin:        "admin",
  server:       "server",
  game:         "game", // Spieleliste: Angebote, Matches, GameSwipe-Drop und neue Karten
  event_comment: "eventComment", // Event-Absprachen: neue Nachrichten, Erwähnungen, Status-Meldungen
  event_personal: "myEvent", // Meine Events: Check-in, Auslosung, dein Match, Ergebnisse, Warteliste
  team: "team", // Teams: Einladungen, Anfragen, Aufnahme
};

/** Darf dieser User Meldungen dieses Typs bekommen? (Standard: ja) — für Push und In-App gleich */
export function prefAllows(notificationPrefs: string | null | undefined, type: NotificationType): boolean {
  try { return isTypeEnabled(JSON.parse(notificationPrefs || "{}"), type); } catch { return true; }
}

function isTypeEnabled(prefs: Record<string, boolean>, type: NotificationType): boolean {
  const key = PREF_KEY[type];
  // Standardmäßig aktiviert, wenn kein expliziter Eintrag vorhanden
  return prefs[key] !== false;
}

// Reine In-App-Schreiber — Discord-DM-Versand übernimmt notify-dispatch.ts zentral,
// um Doppel-Versand zu vermeiden.

export async function createNotification(
  userId: string,
  data: { type: NotificationType; title: string; body: string; url?: string },
) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { notificationPrefs: true },
    });
    if (user) {
      const prefs: Record<string, boolean> = JSON.parse(user.notificationPrefs || "{}");
      if (!isTypeEnabled(prefs, data.type)) return;
    }
  } catch {
    // Bei Fehler trotzdem erstellen
  }

  return prisma.inAppNotification.create({ data: { userId, ...data } }).catch(() => {});
}

/** Notification an mehrere User gleichzeitig senden */
export async function createNotificationForUsers(
  userIds: string[],
  data: { type: NotificationType; title: string; body: string; url?: string },
) {
  if (!userIds.length) return;

  // Präferenzen aller User laden und filtern
  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, notificationPrefs: true },
  });

  const key = PREF_KEY[data.type];
  const eligibleIds = users
    .filter((u) => JSON.parse(u.notificationPrefs || "{}")[key] !== false)
    .map((u) => u.id);

  if (!eligibleIds.length) return;

  await prisma.inAppNotification.createMany({
    data: eligibleIds.map((userId) => ({ userId, ...data })),
  });
}
