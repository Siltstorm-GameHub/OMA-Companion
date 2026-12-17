/**
 * Zentraler Dispatch für alle Benachrichtigungen. Liest eine NotificationRule
 * (admin-editierbar über /admin/notifications) und verteilt an alle aktivierten
 * Kanäle: Push, In-App, Discord-DM, Discord-Kanal.
 */
import { resolveEventChannelId } from "@/lib/event-discord-channel";
import type { NotificationRule } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sendPushToUsers, type PushPayload } from "@/lib/push";
import { createNotificationForUsers, PREF_KEY, type NotificationType } from "@/lib/notifications";
import { sendDiscordMessage, sendDiscordDM, resolveChannelId, type DiscordEmbed } from "@/lib/discord-rest";
import { isEventHidden } from "@/lib/event-visibility";
import { formatLabel, genreLabel } from "@/lib/event-placeholders";
import { DISCORD_COLORS } from "@/lib/discord-colors";
import { EVENT_PERSONAL_RULES, defaultRule } from "@/lib/notification-rule-defaults";

export interface DispatchOptions {
  /** Betroffene User (Empfänger für Push/In-App/Discord-DM). Leer = reine Kanal-Broadcast-Nachricht. */
  users: string[];
  placeholders?: Record<string, string>;
  /** Überschreibt rule.urlTemplate (nach Platzhalter-Ersetzung). */
  urlOverride?: string;
  /** Überschreibt rule.discordChannelId, z.B. event.discordChannelId. */
  discordChannelIdOverride?: string | null;
  /** Discord message content (z.B. "@here" Ping oder Gewinner-Mention). */
  discordContent?: string;
  discordFields?: { name: string; value: string; inline?: boolean }[];
  discordColor?: number;
  /** Kleines Vorschaubild oben rechts im Embed (z.B. Rang-Medaille) — für
   *  Icon-artige Bilder. Für großformatige Banner (Event-Cover) stattdessen
   *  discord-events.ts direkt verwenden, das nutzt embed.image. */
  discordThumbnail?: string;
  /** Discord-Kanal-Post überspringen, z.B. wenn der Aufrufer bereits selbst eine (reichhaltigere) Ankündigung gepostet hat. */
  skipDiscordChannel?: boolean;
  /** Ungelesene In-App-Meldung mit gleichem Titel und Link ersetzen statt eine weitere anzulegen
   *  (z.B. "Dein Match ist bereit" je Turnierrunde) */
  replaceUnread?: boolean;
}

// Ordnet jeden Regel-Key einem der bestehenden Präferenz-Typen zu
// (steuert sowohl Push- als auch In-App-Filterung nach User-Opt-out).
// "event_start" = Schalter "Neue Events" (Ankündigungen an alle), "event_personal" = Schalter
// "Meine Events" (geht nur an Teilnehmer bzw. Verwalter des Events).
const RULE_TYPE: Record<string, NotificationType> = {
  event_new:          "event_start",
  event_reminder:     "event_personal",
  event_started:      "event_personal",
  event_tournament_started: "event_personal",
  event_poll_started: "event_personal",
  event_goal_milestone: "event_personal",
  event_goal_result:  "event_personal",
  event_ending_soon:  "event_personal",
  ...Object.fromEntries(EVENT_PERSONAL_RULES.map(r => [r.key, "event_personal" as NotificationType])),
  event_ended:        "event_result",
  wanderpokal_changed: "event_result",
  year_review_ready:  "admin",
  news_monthly_ready: "admin",
  quest_completed:    "quest",
  quest_new:          "quest",
  match_ready:        "event_personal",
  battle_challenge:   "coins",
  battle_result:      "coins",
  clip_started:       "clip",
  clip_finished:      "clip",
  clip_of_year_started:  "clip",
  clip_of_year_finished: "clip",
  server_approved:    "server",
  server_denied:      "server",
  server_revoked:     "server",
  birthday:           "admin",
  game_drop:          "game",
  // Spielwahl: geht an Stammspieler, Angemeldete bzw. Verwalter → "Meine Events"
  game_vote_open:     "event_personal",
  game_vote_result:   "event_personal",
  game_vote_rules:    "event_personal",
  game_new_cards:     "game",
};

export function fillPlaceholders(text: string, values: Record<string, string>): string {
  return Object.entries(values).reduce((t, [k, v]) => t.replaceAll(k, v), text);
}

// ── Caching ───────────────────────────────────────────────────────────────────

let _cache: Record<string, NotificationRule> | null = null;
let _cacheTs = 0;
const CACHE_TTL = 60_000;

/** Alle Regeln, auch im Admin gelöschte (deleted = true) — die bleiben bewusst aus. */
async function loadRules(): Promise<Record<string, NotificationRule>> {
  if (_cache && Date.now() - _cacheTs < CACHE_TTL) return _cache;
  const rows = await prisma.notificationRule.findMany();
  _cache = Object.fromEntries(rows.map((r) => [r.key, r]));
  _cacheTs = Date.now();
  return _cache;
}

/**
 * Regel zu einem Schlüssel. Im Admin gelöscht → null (bewusst aus). Fehlt die Zeile ganz (z.B. neue
 * Regel vor dem nächsten Seed-Lauf), gilt der eingebaute Standard (lib/notification-rule-defaults.ts) —
 * statt stillschweigend gar nichts zu verschicken.
 */
export async function getNotificationRule(key: string): Promise<NotificationRule | null> {
  const rules = await loadRules();
  const row = rules[key];
  if (row) return row.deleted ? null : row;
  const d = defaultRule(key);
  if (!d) {
    console.warn(`[notify] Regel "${key}" fehlt — nichts verschickt. Seed ausführen: npx tsx scripts/seed-notification-rules.ts`);
    return null;
  }
  const now = new Date();
  return {
    key: d.key, label: d.label, description: d.description, category: d.category,
    pushEnabled: d.pushEnabled, inAppEnabled: d.inAppEnabled, discordDmEnabled: d.discordDmEnabled,
    discordChanEnabled: d.discordChanEnabled, discordChannelId: null, discordColor: null,
    titleTemplate: d.titleTemplate, bodyTemplate: d.bodyTemplate, urlTemplate: d.urlTemplate ?? null,
    reminderHoursBefore: d.reminderHoursBefore ?? null, isEventNotification: d.isEventNotification ?? false,
    eventAudience: d.eventAudience ?? "all", deleted: false, createdAt: now, updatedAt: now,
  } as NotificationRule;
}

export function invalidateNotificationRuleCache() {
  _cache = null;
}

// ── Kanal-Helfer ──────────────────────────────────────────────────────────────

async function dispatchPush(userIds: string[], type: NotificationType, payload: PushPayload) {
  const users = await prisma.user.findMany({
    where:  { id: { in: userIds } },
    select: { id: true, notificationPrefs: true },
  });
  const key = PREF_KEY[type];
  const eligible = users
    .filter((u) => JSON.parse(u.notificationPrefs || "{}")[key] !== false)
    .map((u) => u.id);
  if (eligible.length) await sendPushToUsers(eligible, payload);
}

async function dispatchDiscordDm(userIds: string[], embed: DiscordEmbed, type?: NotificationType) {
  const users = await prisma.user.findMany({
    where:  { id: { in: userIds }, discordId: { not: null } },
    select: { discordId: true, notificationPrefs: true },
  });
  await Promise.allSettled(
    users
      .filter((u) => JSON.parse(u.notificationPrefs || "{}").discordDm !== false)
      // Ist die Art der Meldung abgeschaltet (z.B. "Meine Events"), auch keine Discord-DM
      .filter((u) => !type || JSON.parse(u.notificationPrefs || "{}")[PREF_KEY[type]] !== false)
      .map((u) => sendDiscordDM(u.discordId!, embed)),
  );
}

/** Direktnachricht an bestimmte User senden (respektiert die Discord-DM-Einstellung). Für Ad-hoc-Broadcasts. */
export async function sendDiscordDMToUsers(userIds: string[], embed: DiscordEmbed): Promise<void> {
  return dispatchDiscordDm(userIds, embed);
}

/** Direktnachricht an alle User mit verknüpftem Discord-Account senden. Für Ad-hoc-Broadcasts. */
export async function sendDiscordDMToAll(embed: DiscordEmbed): Promise<void> {
  const users = await prisma.user.findMany({ where: { discordId: { not: null } }, select: { id: true } });
  return dispatchDiscordDm(users.map((u) => u.id), embed);
}

// ── Dispatch ──────────────────────────────────────────────────────────────────

export async function dispatchNotification(ruleKey: string, opts: DispatchOptions): Promise<void> {
  const rule = await getNotificationRule(ruleKey);
  if (!rule) return;

  const placeholders = opts.placeholders ?? {};
  const title = fillPlaceholders(rule.titleTemplate, placeholders);
  const body  = fillPlaceholders(rule.bodyTemplate, placeholders);
  const url   = opts.urlOverride ?? (rule.urlTemplate ? fillPlaceholders(rule.urlTemplate, placeholders) : undefined);

  const tasks: Promise<unknown>[] = [];

  if (opts.users.length > 0) {
    const notifType = RULE_TYPE[ruleKey] ?? "admin";

    if (rule.pushEnabled) {
      tasks.push(dispatchPush(opts.users, notifType, { title, body, url }));
    }
    if (rule.inAppEnabled) {
      tasks.push((async () => {
        if (opts.replaceUnread) {
          await prisma.inAppNotification.deleteMany({ where: { userId: { in: opts.users }, read: false, title, url: url ?? null } });
        }
        await createNotificationForUsers(opts.users, { type: notifType, title, body, url });
      })());
    }
    if (rule.discordDmEnabled) {
      tasks.push(dispatchDiscordDm(opts.users, {
        title, description: body, url, color: rule.discordColor ?? opts.discordColor ?? DISCORD_COLORS.default,
        ...(opts.discordThumbnail && { thumbnail: { url: opts.discordThumbnail } }),
      }, notifType));
    }
  }

  if (rule.discordChanEnabled && !opts.skipDiscordChannel) {
    const channelId = resolveChannelId(opts.discordChannelIdOverride ?? rule.discordChannelId);
    if (channelId) {
      tasks.push(sendDiscordMessage(
        channelId,
        {
          title,
          description: body,
          color:  rule.discordColor ?? opts.discordColor ?? DISCORD_COLORS.default,
          fields: opts.discordFields,
          footer: { text: "OMA Companion" },
          ...(opts.discordThumbnail && { thumbnail: { url: opts.discordThumbnail } }),
        },
        opts.discordContent,
      ));
    }
  }

  await Promise.allSettled(tasks);
}

// ── Event-gebundene Benachrichtigungen ────────────────────────────────────────

export interface EventDispatchOptions {
  placeholders?: Record<string, string>;
  discordChannelIdOverride?: string | null;
  discordContent?: string;
  discordFields?: { name: string; value: string; inline?: boolean }[];
  discordColor?: number;
  skipDiscordChannel?: boolean;
}

async function resolveAllUserIds(): Promise<string[]> {
  const users = await prisma.user.findMany({ select: { id: true } });
  return users.map((u) => u.id);
}

/** Mitspieler + Zuschauer (EventRegistration) + Streamer (EventCommunityStreamer) eines Events, ohne Duplikate. */
async function resolveEventParticipantIds(eventId: string): Promise<string[]> {
  const [regs, streamers] = await Promise.all([
    prisma.eventRegistration.findMany({ where: { eventId }, select: { userId: true } }),
    prisma.eventCommunityStreamer.findMany({ where: { eventId }, select: { userId: true } }),
  ]);
  return [...new Set([...regs.map((r) => r.userId), ...streamers.map((s) => s.userId)])];
}

/**
 * Wie dispatchNotification, aber für Benachrichtigungen mit Event-Bezug:
 * Ist rule.isEventNotification aktiv, wird automatisch zur Event-Detailseite verlinkt und
 * der Empfängerkreis anhand von rule.eventAudience ("all" | "participants") aufgelöst.
 * Ist die Regel nicht als Event-Benachrichtigung markiert, gehen die Nachrichten an alle User
 * (kein Event-Link-Override) — entspricht dem Standardverhalten aller anderen Regeln.
 */
export async function dispatchEventNotification(
  ruleKey: string,
  event: { id: string },
  opts: EventDispatchOptions = {},
): Promise<void> {
  const rule = await getNotificationRule(ruleKey);
  if (!rule) return;

  // Unsichtbare Events (oder Events in unsichtbaren Eventreihen) sollen keine Benachrichtigungen auslösen.
  const eventRow = await prisma.event.findUnique({
    where:  { id: event.id },
    select: {
      title: true, game: true, format: true, genre: true, startAt: true,
      hidden: true, discordChannelId: true, series: { select: { hidden: true, discordChannelId: true } },
      _count: { select: { registrations: { where: { role: "player" } } } },
    },
  });
  if (!eventRow || isEventHidden(eventRow)) return;

  // Discord-Kanal: ausdrücklich übergebener Kanal → Kanal des Events → Kanal der Reihe → Regel-/Standardkanal.
  // Damit landen ALLE Nachrichten eines Events mit eigenem (oder Reihen-)Kanal immer dort.
  const eventChannelId = opts.discordChannelIdOverride?.trim() || resolveEventChannelId(eventRow) || undefined;

  const users = rule.isEventNotification && rule.eventAudience === "participants"
    ? await resolveEventParticipantIds(event.id)
    : await resolveAllUserIds();

  // Für alle Event-Benachrichtigungen einheitlich verfügbare Platzhalter — Aufrufer können
  // in opts.placeholders zusätzliche, regel-spezifische Werte ergänzen (z.B. {reminderHours}).
  const autoPlaceholders: Record<string, string> = {
    "{eventName}": eventRow.title,
    "{game}":      eventRow.game ?? "–",
    "{date}":      eventRow.startAt.toLocaleString("de-DE", {
      weekday: "long", day: "2-digit", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin",
    }),
    "{format}":      formatLabel(eventRow.format),
    "{genre}":       genreLabel(eventRow.genre),
    "{teilnehmer}":  String(eventRow._count.registrations),
  };

  await dispatchNotification(ruleKey, {
    users,
    urlOverride: rule.isEventNotification ? `/tournament/${event.id}` : undefined,
    ...opts,
    discordChannelIdOverride: eventChannelId,
    placeholders: { ...autoPlaceholders, ...opts.placeholders },
  });
}
