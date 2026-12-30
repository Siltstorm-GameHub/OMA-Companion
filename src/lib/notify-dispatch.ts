/**
 * Zentraler Dispatch für alle Benachrichtigungen. Liest eine NotificationRule
 * (admin-editierbar über /admin/notifications) und verteilt an alle aktivierten
 * Kanäle: Push, In-App, Discord-DM, Discord-Kanal.
 */
import { resolveEventChannelId } from "@/lib/event-discord-channel";
import type { NotificationRule } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sendPushForType } from "@/lib/push";
import { createNotificationForUsers, usersForChannel, type NotificationType } from "@/lib/notifications";
import { sendDiscordMessage, sendDiscordDM, resolveChannelId, type DiscordEmbed } from "@/lib/discord-rest";
import { isEventHidden } from "@/lib/event-visibility";
import { formatLabel, genreLabel } from "@/lib/event-placeholders";
import { DISCORD_COLORS } from "@/lib/discord-colors";
import { EVENT_PERSONAL_RULES, defaultRule } from "@/lib/notification-rule-defaults";
import { plainNotificationText } from "@/lib/notification-text";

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
  year_review_ready:  "community",
  news_monthly_ready: "community",
  quest_completed:    "quest",
  quest_week_new:     "quest",
  quest_week_bonus:   "quest",
  month_goal_new:     "quest",
  month_goal_step:    "quest",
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
  birthday:           "community",
  game_drop:          "game",
  // Spielwahl: geht an Stammspieler, Angemeldete bzw. Verwalter → "Meine Events"
  game_vote_open:     "event_personal",
  game_vote_result:   "event_personal",
  game_vote_rules:    "event_personal",
  game_new_cards:     "game",
  server_waitlisted:  "server",
  server_application_new: "server",
  server_waitlist_promoted: "server",
  poll_reward:        "points",
  // Community-Board & Jobs (ohne festes Präfix; der Rest über BOARD_PREFIXES)
  ...Object.fromEntries(["feature_feedback", "roadmap_update", "content_digest", "asset_used", "post_scheduled_published"]
    .map(k => [k, "board" as NotificationType])),
};

/** Regeln mit diesen Präfixen gehören zu „Community-Board“ (Ideen, Coaching, Interviews, Aufträge …) */
const BOARD_PREFIXES = ["idea_", "coach_", "interview_", "photo_request", "promotion_", "report_", "marketing_", "event_proposal_"];

/** Kategorie einer Regel für die Einstellungen der Mitglieder. Alles Unbekannte → „Nachrichten vom Team“. */
export function ruleNotificationType(ruleKey: string): NotificationType {
  return RULE_TYPE[ruleKey] ?? (BOARD_PREFIXES.some(p => ruleKey.startsWith(p)) ? "board" : "admin");
}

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

// Alle Kanäle prüfen die Einstellungen des Mitglieds je Kategorie und Kanal (lib/notification-prefs.ts);
// Push und Discord-DM schweigen zusätzlich in seiner Ruhezeit. In-App kommt immer an.

async function dispatchDiscordDm(userIds: string[], embed: DiscordEmbed, type: NotificationType) {
  const allowed = await usersForChannel(userIds, type, "dm");
  if (!allowed.length) return;
  const users = await prisma.user.findMany({
    where:  { id: { in: allowed }, discordId: { not: null } },
    select: { discordId: true },
  });
  await Promise.allSettled(users.map((u) => sendDiscordDM(u.discordId!, embed)));
}

/** Direktnachricht vom Team an bestimmte User (Einstellung „Nachrichten vom Team“ → Discord). */
export async function sendDiscordDMToUsers(userIds: string[], embed: DiscordEmbed): Promise<void> {
  return dispatchDiscordDm(userIds, embed, "admin");
}

/** Direktnachricht vom Team an alle User mit verknüpftem Discord-Account. */
export async function sendDiscordDMToAll(embed: DiscordEmbed): Promise<void> {
  const users = await prisma.user.findMany({ where: { discordId: { not: null } }, select: { id: true } });
  return dispatchDiscordDm(users.map((u) => u.id), embed, "admin");
}

export interface NotifyMessage { title: string; body: string; url?: string }

/**
 * Meldung ohne Admin-Regel (Text entsteht im Code) an Mitglieder: In-App und Push, auf Wunsch auch
 * Discord-DM — immer nach den Einstellungen des Mitglieds. Fehler brechen nichts ab.
 * Für Meldungen mit Admin-Regel stattdessen dispatchNotification.
 */
export async function notifyUsers(
  userIds: string[],
  type: NotificationType,
  msg: NotifyMessage,
  opts: { push?: boolean; dm?: boolean; replaceUnread?: boolean } = {},
): Promise<void> {
  const ids = [...new Set(userIds)];
  if (!ids.length) return;
  const tasks: Promise<unknown>[] = [
    (async () => {
      if (opts.replaceUnread) {
        await prisma.inAppNotification.deleteMany({ where: { userId: { in: ids }, read: false, title: msg.title, url: msg.url ?? null } });
      }
      await createNotificationForUsers(ids, { type, ...msg });
    })(),
  ];
  if (opts.push !== false) tasks.push(sendPushForType(ids, type, msg));
  if (opts.dm) tasks.push(dispatchDiscordDm(ids, { title: msg.title, description: msg.body, url: msg.url, color: DISCORD_COLORS.default }, type));
  const results = await Promise.allSettled(tasks);
  for (const r of results) if (r.status === "rejected") console.error(`[notify] ${type}`, r.reason);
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
    const notifType = ruleNotificationType(ruleKey);
    // App und Push zeigen kein Discord-Markdown — dort den geglätteten Text
    const plain = plainNotificationText(title, body);

    if (rule.pushEnabled) {
      tasks.push(sendPushForType(opts.users, notifType, { ...plain, url }));
    }
    if (rule.inAppEnabled) {
      tasks.push((async () => {
        if (opts.replaceUnread) {
          await prisma.inAppNotification.deleteMany({ where: { userId: { in: opts.users }, read: false, title: plain.title, url: url ?? null } });
        }
        await createNotificationForUsers(opts.users, { type: notifType, ...plain, url });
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
