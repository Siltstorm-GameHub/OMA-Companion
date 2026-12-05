import { prisma } from "@/lib/prisma";
import { fetchFollowers } from "@/lib/twitch-broadcaster";
import { getTwitchUsersByIds } from "@/lib/twitch";
import {
  ALERT_WINDOW_MS, SAMPLE_EVENTS, TWITCH_EVENT_TYPES,
  type OverlayTwitch, type OverlayTwitchEvent, type TwitchEventType,
} from "@/components/overlay/twitchTypes";

/**
 * Twitch-Ereignisse eines Streamers: Speichern (EventSub-Webhook, Abfrage-Fallback, Test-Alerts)
 * und Aufbereiten für das Overlay (Letzter Follower/Sub, Follower-Zahl, neue Alerts).
 */

/** Ohne Webhook (lokal, oder Twitch hat die Abos widerrufen): Follower so oft abfragen. Mit
 *  Webhook nur noch für die Gesamtzahl, entsprechend seltener. */
const POLL_MS_NO_WEBHOOK = 30_000;
const POLL_MS_WEBHOOK = 5 * 60_000;
/** Kurzer Cache: Jede offene Overlay-Quelle fragt alle paar Sekunden — die DB nur einmal. */
const STATE_TTL_MS = 1500;
/** Ereignisse älter als das werden aufgeräumt (der jeweils neueste je Typ bleibt). */
const KEEP_MS = 30 * 24 * 3600_000;

export type NewTwitchEvent = {
  userId: string;
  messageId: string;
  type: TwitchEventType;
  name: string;
  twitchUserId?: string | null;
  amount?: number | null;
  tier?: string | null;
  message?: string | null;
  test?: boolean;
  /** Zeitpunkt, falls nicht "jetzt" (älterer Follower aus der Abfrage → kein Alert). */
  at?: Date;
};

/** Speichert ein Ereignis (doppelte Message-IDs werden ignoriert). true = neu. */
export async function recordTwitchEvent(e: NewTwitchEvent): Promise<boolean> {
  // Derselbe Follow kann per Webhook UND per Abfrage ankommen — nur einmal zählen.
  if (e.type === "follow" && e.twitchUserId && !e.test) {
    const dup = await prisma.twitchStreamEvent.findFirst({
      where: { userId: e.userId, type: "follow", twitchUserId: e.twitchUserId, createdAt: { gt: new Date(Date.now() - 24 * 3600_000) } },
      select: { id: true },
    });
    if (dup) return false;
  }
  try {
    await prisma.twitchStreamEvent.create({
      data: {
        userId: e.userId, messageId: e.messageId.slice(0, 200), type: e.type, name: e.name.slice(0, 60) || "Jemand",
        twitchUserId: e.twitchUserId ?? null, amount: e.amount ?? null, tier: e.tier ?? null,
        message: e.message ? e.message.slice(0, 300) : null, test: e.test === true,
        ...(e.at ? { createdAt: e.at } : {}),
      },
    });
  } catch {
    return false; // Message-ID schon gespeichert (Twitch schickt bei Zweifel erneut)
  }
  // Per Webhook: Zahl mitzählen (die Abfrage setzt sie ohnehin neu).
  if (e.type === "follow" && !e.test && !e.messageId.startsWith("poll")) {
    await prisma.twitchBroadcaster.updateMany({ where: { userId: e.userId, followerTotal: { not: null } }, data: { followerTotal: { increment: 1 } } });
  }
  stateCache.delete(e.userId);
  if (Math.random() < 0.05) await cleanup(e.userId).catch(() => {});
  return true;
}

/** Test-Alert (Einstellungen oder Live-Steuerung) — erscheint in allen offenen Overlay-Quellen. */
export async function recordTestEvent(userId: string, type: TwitchEventType) {
  const s = SAMPLE_EVENTS[type];
  await recordTwitchEvent({
    userId, messageId: `test:${userId}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
    type, name: s.name, amount: s.amount, tier: s.tier, message: s.message, test: true,
  });
}

async function cleanup(userId: string) {
  const keep = await Promise.all(TWITCH_EVENT_TYPES.map(type =>
    prisma.twitchStreamEvent.findFirst({ where: { userId, type, test: false }, orderBy: { createdAt: "desc" }, select: { id: true } }),
  ));
  await prisma.twitchStreamEvent.deleteMany({
    where: {
      userId, createdAt: { lt: new Date(Date.now() - KEEP_MS) },
      id: { notIn: keep.flatMap(k => (k ? [k.id] : [])) },
    },
  });
  // Test-Alerts braucht nach ein paar Minuten niemand mehr.
  await prisma.twitchStreamEvent.deleteMany({ where: { userId, test: true, createdAt: { lt: new Date(Date.now() - 3600_000) } } });
}

/** Follower abfragen (Gesamtzahl + neuer Follower als Ereignis), höchstens alle POLL_MS. */
async function pollIfDue(userId: string) {
  const row = await prisma.twitchBroadcaster.findUnique({
    where: { userId }, select: { lastPolledAt: true, eventSubAt: true, createdAt: true },
  });
  if (!row) return;
  const every = row.eventSubAt ? POLL_MS_WEBHOOK : POLL_MS_NO_WEBHOOK;
  if (row.lastPolledAt && Date.now() - row.lastPolledAt.getTime() < every) return;
  // Zuerst den Zeitpunkt setzen — parallele Quellen fragen so nicht doppelt.
  await prisma.twitchBroadcaster.update({ where: { userId }, data: { lastPolledAt: new Date() } });
  const f = await fetchFollowers(userId);
  if (!f) return;
  await prisma.twitchBroadcaster.update({ where: { userId }, data: { followerTotal: f.total } }).catch(() => {});
  // Neuer Follower seit dem Login (ältere sind kein "neues" Ereignis, zählen aber als "Letzter Follower").
  if (f.latest) {
    const known = await prisma.twitchStreamEvent.findFirst({ where: { userId, type: "follow", test: false }, orderBy: { createdAt: "desc" }, select: { twitchUserId: true } });
    if (known?.twitchUserId !== f.latest.id) {
      // Älterer Follower (erster Abruf nach dem Login): mit seinem echten Zeitpunkt speichern —
      // zählt als "Letzter Follower", löst aber keinen Alert aus.
      const fresh = f.latest.at.getTime() > row.createdAt.getTime();
      await recordTwitchEvent({
        userId, messageId: `poll-follow:${userId}:${f.latest.id}:${f.latest.at.getTime()}`, type: "follow",
        name: f.latest.name, twitchUserId: f.latest.id, ...(fresh ? {} : { at: f.latest.at }),
      });
    }
  }
}

const imageCache = new Map<string, { url: string | null; until: number }>();

/** Profilbilder für Alerts (gebündelt, 1 h gecacht). */
async function profileImages(ids: string[]): Promise<Map<string, string | null>> {
  const now = Date.now();
  const missing = [...new Set(ids)].filter(id => (imageCache.get(id)?.until ?? 0) < now);
  if (missing.length) {
    const users = await getTwitchUsersByIds(missing).catch(() => []);
    for (const id of missing) {
      const u = users.find(x => x.id === id);
      imageCache.set(id, { url: u?.profile_image_url ?? null, until: now + 3600_000 });
    }
  }
  return new Map(ids.map(id => [id, imageCache.get(id)?.url ?? null]));
}

/** TTL-Cache mit Zusammenlegung paralleler Abfragen (wie in lib/overlay-state.ts). */
const stateCache = (() => {
  const values = new Map<string, { value: OverlayTwitch | null; at: number }>();
  const pending = new Map<string, Promise<OverlayTwitch | null>>();
  return {
    delete: (key: string) => values.delete(key),
    async get(key: string, ttlMs: number, load: () => Promise<OverlayTwitch | null>) {
      const hit = values.get(key);
      if (hit && Date.now() - hit.at < ttlMs) return hit.value;
      const running = pending.get(key);
      if (running) return running;
      const p = load().then(value => { values.set(key, { value, at: Date.now() }); return value; }).finally(() => pending.delete(key));
      pending.set(key, p);
      return p;
    },
  };
})();

/** Twitch-Teil der Overlay-Payload — null = Streamer ist nicht mit Twitch angemeldet. */
export function getTwitchOverlayState(userId: string, followGoal: number | null): Promise<OverlayTwitch | null> {
  return stateCache.get(userId, STATE_TTL_MS, async () => {
    const connected = await prisma.twitchBroadcaster.findUnique({ where: { userId }, select: { followerTotal: true } });
    if (!connected) return null;
    // Abfrage im Hintergrund — der Overlay-Takt soll nicht auf Twitch warten.
    void pollIfDue(userId).catch(() => {});

    const since = new Date(Date.now() - ALERT_WINDOW_MS);
    const [lastFollow, lastSub, recentRows] = await Promise.all([
      prisma.twitchStreamEvent.findFirst({ where: { userId, type: "follow", test: false }, orderBy: { createdAt: "desc" } }),
      prisma.twitchStreamEvent.findFirst({ where: { userId, type: { in: ["sub", "gift"] }, test: false }, orderBy: { createdAt: "desc" } }),
      prisma.twitchStreamEvent.findMany({ where: { userId, createdAt: { gt: since } }, orderBy: { createdAt: "asc" }, take: 20 }),
    ]);
    const images = await profileImages(recentRows.flatMap(r => (r.twitchUserId ? [r.twitchUserId] : [])));
    const recent: OverlayTwitchEvent[] = recentRows.map(r => ({
      id: r.id, type: r.type as TwitchEventType, name: r.name, amount: r.amount, tier: r.tier, message: r.message,
      image: r.twitchUserId ? images.get(r.twitchUserId) ?? null : null, at: r.createdAt.getTime(), test: r.test,
    }));
    return {
      connected: true,
      lastFollower: lastFollow ? { name: lastFollow.name, at: lastFollow.createdAt.getTime() } : null,
      lastSub: lastSub ? { name: lastSub.name, type: lastSub.type as TwitchEventType, amount: lastSub.amount, tier: lastSub.tier, at: lastSub.createdAt.getTime() } : null,
      followers: connected.followerTotal,
      followGoal,
      recent,
    };
  });
}

/** Beispieldaten für die Layout-Vorschau in den Einstellungen. */
export function demoTwitchOverlayState(followGoal: number | null): OverlayTwitch {
  return {
    connected: true,
    lastFollower: { name: SAMPLE_EVENTS.follow.name, at: Date.now() - 600_000 },
    lastSub: { name: SAMPLE_EVENTS.sub.name, type: "sub", amount: 7, tier: "1000", at: Date.now() - 1_800_000 },
    followers: 873,
    followGoal: followGoal ?? 1000,
    recent: [],
  };
}

export function invalidateTwitchOverlay(userId: string) {
  stateCache.delete(userId);
}
