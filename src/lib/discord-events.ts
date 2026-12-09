// Hilfsfunktionen für Discord Scheduled Events
import { getGameCoverUrlAsync } from "@/lib/game-cover-server";
import { generateBrandedCoverDataUri } from "@/lib/branded-cover";
import { getNotificationRule, fillPlaceholders } from "@/lib/notify-dispatch";
import { getEventPollWinners } from "@/lib/event-polls";
import { formatLabel, genreLabel } from "@/lib/event-placeholders";
import { DISCORD_COLORS } from "@/lib/discord-colors";
import { prisma } from "@/lib/prisma";
import { isOmaOriginal } from "@/lib/oma-original";
import { eventPayout } from "@/lib/placement-rewards";
import { resolveEventChannelId } from "@/lib/event-discord-channel";
import { editDiscordMessage } from "@/lib/discord-rest";

/** Felder, die die Cover-Priorität für ein Event bestimmen — von den
 *  Scheduled-Event-Funktionen unten geteilt, damit die Reihenfolge überall
 *  gleich ist. Nachrichten-Embeds brauchen das nicht: die bekommen ihr Cover
 *  über api/discord/cover/[id], das dieselbe Priorität selbst aus der DB
 *  auflöst. */
interface CoverSource {
  /** Eigenes, hochgeladenes Cover des Events (Vercel Blob). */
  coverImageUrl?: string | null;
  /** Cover der Eventreihe — greift nur, wenn das Event selbst keins hat. */
  seriesCoverImageUrl?: string | null;
  game?: string | null;
  /** OMA Original (lib/oma-original.ts) — nur dann trägt das Cover das Logo-Siegel. */
  omaOriginal?: boolean;
}

/** Beste verfügbare Bild-Quelle vor dem Marken-Rendering: eigenes Cover →
 *  Reihen-Cover → Steam-Cover. `null` = nichts gefunden, dann rendert
 *  generateBrandedCoverDataUri den reinen Marken-Gradient. */
async function resolveCoverSource(source: CoverSource): Promise<string | null> {
  const own = source.coverImageUrl?.trim();
  if (own) return own;

  const series = source.seriesCoverImageUrl?.trim();
  if (series) return series;

  return await getGameCoverUrlAsync(source.game);
}

/** Sendet eine Event-Ankündigung in den konfigurierten Events-Channel via REST API.
 *  Funktioniert direkt aus der WebApp heraus (kein discord.js-Client nötig). */
export type NewEventAnnouncement = {
  eventId: string;
  title: string;
  game: string | null;
  format?: string | null;
  genre?: string | null;
  startAt: Date;
  maxPlayers: number | null;
  pointReward: number;
  teilnehmer?: number;
  discordChannelId?: string | null;
};

/** Baut das Embed der Event-Ankündigung — auch für die Vorschau im Event-Wizard genutzt, damit
 *  Vorschau und tatsächliche Discord-Nachricht garantiert identisch sind. */
export async function buildNewEventEmbed(event: NewEventAnnouncement) {
  const startFormatted = event.startAt.toLocaleString("de-DE", {
    weekday: "long", day: "2-digit", month: "long",
    hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin",
  });

  const base     = process.env.NEXTAUTH_URL ?? "https://oma-app.de";
  const coverUrl = `${base}/api/discord/cover/${event.eventId}`;

  const placeholders = {
    "{eventName}":  event.title,
    "{game}":       event.game ?? "–",
    "{date}":       startFormatted,
    "{format}":     formatLabel(event.format),
    "{genre}":      genreLabel(event.genre),
    "{teilnehmer}": String(event.teilnehmer ?? 0),
  };
  const rule  = await getNotificationRule("event_new");
  const title = rule ? fillPlaceholders(rule.titleTemplate, placeholders) : `📅 Neues Event: ${event.title}`;
  const desc  = rule ? fillPlaceholders(rule.bodyTemplate, placeholders) : "Ein neues Community-Event wurde angekündigt! Meldet euch jetzt an.";

  const embed = {
    color:       rule?.discordColor ?? DISCORD_COLORS.eventNew,
    title,
    description: desc,
    fields: [
      { name: "🎮 Spiel",        value: event.game ?? "–",                                          inline: true },
      { name: "📆 Start",        value: startFormatted,                                             inline: true },
      { name: "👥 Max. Spieler", value: event.maxPlayers ? String(event.maxPlayers) : "Unbegrenzt", inline: true },
      { name: "⭐ Münzen",       value: `+${event.pointReward} Münzen bei Teilnahme`,               inline: true },
    ],
    image:     { url: coverUrl },
    footer:    { text: "OMA Companion · Events" },
    timestamp: new Date().toISOString(),
  };
  return embed;
}

/** Postet eine Event-Ankündigung und gibt die Discord Message-ID zurück (zum späteren Löschen).
 *  null = nicht konfiguriert oder fehlgeschlagen (Fehler wird geloggt). */
export async function announceNewEvent(event: NewEventAnnouncement): Promise<string | null> {
  // Regel "event_new" (Admin → Benachrichtigungen): Kanal-Post abschaltbar, Kanal = Event/Reihe → Regel → Standard
  const rule = await getNotificationRule("event_new");
  if (rule && !rule.discordChanEnabled) return null;
  const channelId = event.discordChannelId || rule?.discordChannelId || process.env.DISCORD_NEWS_CHANNEL_ID;
  const botToken  = process.env.DISCORD_BOT_TOKEN;
  if (!channelId || !botToken) return null;

  const embed = await buildNewEventEmbed(event);
  try {
    const res = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages`, {
      method:  "POST",
      headers: { Authorization: `Bot ${botToken}`, "Content-Type": "application/json" },
      body:    JSON.stringify({ embeds: [embed] }),
    });
    if (!res.ok) {
      console.error("[Discord] Event-Ankündigung fehlgeschlagen:", res.status, await res.text());
      return null;
    }
    const data = await res.json() as { id: string };
    return data.id;
  } catch (err) {
    console.error("[Discord] Event-Ankündigung fehlgeschlagen:", err);
    return null;
  }
}

/** Postet die Ergebnisse eines abgeschlossenen Events in den konfigurierten Events-Channel. */
export async function announceEventResults(event: {
  eventId: string;
  title: string;
  game: string | null;
  format?: string | null;
  genre?: string | null;
  teilnehmer?: number;
  discordChannelId?: string | null;
  resultsPath: string; // z.B. /tournament/{id} oder /events/series/{id}
  winnerNames?: string[];
  note?: string | null;
}): Promise<void> {
  // Regel "event_ended" (Admin → Benachrichtigungen): Ergebnis-Post abschaltbar, Kanal = Event/Reihe → Regel → Standard
  const resultRule = await getNotificationRule("event_ended");
  if (resultRule && !resultRule.discordChanEnabled) return;
  const channelId = event.discordChannelId || resultRule?.discordChannelId || process.env.DISCORD_NEWS_CHANNEL_ID;
  const botToken  = process.env.DISCORD_BOT_TOKEN;
  if (!channelId || !botToken) return;

  const base = process.env.NEXTAUTH_URL ?? "https://oma-app.de";
  // Animiertes Sieger-Podium statt Cover — die Route bestimmt Platzierung 1–3
  // selbst über finalRankingJson und fällt intern auf eine statische Karte
  // zurück, falls keine Platzierung vorliegt (api/discord/podium/[id]/route.tsx).
  const coverUrl = `${base}/api/discord/podium/${event.eventId}`;

  const placeholders = {
    "{eventName}":  event.title,
    "{game}":       event.game ?? "–",
    "{format}":     formatLabel(event.format),
    "{genre}":      genreLabel(event.genre),
    "{teilnehmer}": String(event.teilnehmer ?? 0),
  };
  const rule  = await getNotificationRule("event_ended");
  const title = rule ? fillPlaceholders(rule.titleTemplate, placeholders) : `🏆 Ergebnisse: ${event.title}`;
  const desc  = rule ? fillPlaceholders(rule.bodyTemplate, placeholders) : "Das Event ist abgeschlossen — die Ergebnisse stehen fest!";

  // Umfrage-Gewinner (Label, nicht die Frage) — dieselbe Auflösung wie im Podium-Bild
  // (api/discord/podium/[id]/route.tsx), damit Text und Bild übereinstimmen.
  const pollWinners = await getEventPollWinners(event.eventId).catch(() => []);

  const embed = {
    color:       rule?.discordColor ?? DISCORD_COLORS.eventResult,
    title,
    url:         `${base}${event.resultsPath}`,
    description: desc,
    fields: [
      ...(event.game ? [{ name: "🎮 Spiel", value: event.game, inline: true }] : []),
      ...(event.winnerNames && event.winnerNames.length > 0
        ? [{ name: "🥇 Sieger", value: event.winnerNames.join(", "), inline: true }]
        : []),
      ...pollWinners.map((p) => ({ name: `🗳️ ${p.label}`, value: p.names.join(", "), inline: true })),
      ...(event.note ? [{ name: "📋 Notiz", value: event.note, inline: false }] : []),
    ],
    image:     { url: coverUrl },
    footer:    { text: "OMA Companion · Events" },
    timestamp: new Date().toISOString(),
  };

  try {
    const res = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages`, {
      method:  "POST",
      headers: { Authorization: `Bot ${botToken}`, "Content-Type": "application/json" },
      body:    JSON.stringify({ embeds: [embed] }),
    });
    if (!res.ok) {
      console.error("[Discord] Ergebnis-Post fehlgeschlagen:", res.status, await res.text());
    }
  } catch (err) {
    console.error("[Discord] Ergebnis-Post fehlgeschlagen:", err);
  }
}

export { deleteDiscordMessage } from "@/lib/discord-rest";

/** Löscht ein Discord Scheduled Event. */
export async function deleteDiscordScheduledEvent(discordEventId: string): Promise<void> {
  const guildId  = process.env.DISCORD_GUILD_ID;
  const botToken = process.env.DISCORD_BOT_TOKEN;
  if (!guildId || !botToken) return;
  const res = await fetch(
    `https://discord.com/api/v10/guilds/${guildId}/scheduled-events/${discordEventId}`,
    { method: "DELETE", headers: { Authorization: `Bot ${botToken}` } }
  );
  if (!res.ok && res.status !== 404) {
    console.error("[Discord] Scheduled Event löschen fehlgeschlagen:", res.status);
  }
}


export async function createDiscordScheduledEvent(event: {
  title: string;
  startAt: Date;
  description?: string | null;
  game?: string | null;
  coverImageUrl?: string | null;
  seriesCoverImageUrl?: string | null;
  omaOriginal?: boolean;
}): Promise<string | null> {
  const guildId  = process.env.DISCORD_GUILD_ID;
  const botToken = process.env.DISCORD_BOT_TOKEN;
  if (!guildId || !botToken) return null;

  // End-Zeit: 2 Stunden nach Start (Discord verlangt End-Zeit für externe Events)
  const endAt = new Date(event.startAt.getTime() + 2 * 60 * 60 * 1000);

  // Cover-Bild als Base64-Data-URI (Discord akzeptiert für die Scheduled-
  // Events-API keine externen URLs, nur data:-URIs) — deshalb hier direkt im
  // Prozess gerendert statt wie bei Nachrichten-Embeds über eine HTTP-Route.
  const source       = await resolveCoverSource(event);
  // Cover ist optional: scheitert sharp (z.B. fehlende Binaries), Event ohne Bild anlegen.
  const imageDataUri = await generateBrandedCoverDataUri(source, { omaOriginal: event.omaOriginal }).catch((err) => {
    console.warn("[discord-events] Cover-Erzeugung fehlgeschlagen:", err);
    return undefined;
  });

  const payload = {
    name: event.title,
    scheduled_start_time: event.startAt.toISOString(),
    scheduled_end_time:   endAt.toISOString(),
    entity_type:    3, // EXTERNAL
    entity_metadata: { location: "Online" },
    privacy_level:  2, // GUILD_ONLY
    description: event.description ?? undefined,
    image: imageDataUri,
  };

  const res = await fetch(
    `https://discord.com/api/v10/guilds/${guildId}/scheduled-events`,
    {
      method: "POST",
      headers: {
        Authorization: `Bot ${botToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    }
  );

  if (!res.ok) {
    console.error("[Discord] Scheduled Event erstellen fehlgeschlagen:", res.status, await res.text());
    return null;
  }

  const data = await res.json() as { id: string };
  return data.id;
}

export async function updateDiscordScheduledEvent(
  discordEventId: string,
  event: {
    title: string;
    startAt: Date;
    /** Echtes Ende (Zeitraum-Events); ohne Angabe 2 Std. nach dem Start */
    endAt?: Date | null;
    description?: string | null;
    game?: string | null;
    coverImageUrl?: string | null;
    seriesCoverImageUrl?: string | null;
    omaOriginal?: boolean;
  }
): Promise<boolean> {
  const guildId  = process.env.DISCORD_GUILD_ID;
  const botToken = process.env.DISCORD_BOT_TOKEN;
  if (!guildId || !botToken) return false;

  const endAt = event.endAt && event.endAt > event.startAt ? event.endAt : new Date(event.startAt.getTime() + 2 * 60 * 60 * 1000);

  const source       = await resolveCoverSource(event);
  // Cover ist optional: scheitert sharp (z.B. fehlende Binaries), Event ohne Bild anlegen.
  const imageDataUri = await generateBrandedCoverDataUri(source, { omaOriginal: event.omaOriginal }).catch((err) => {
    console.warn("[discord-events] Cover-Erzeugung fehlgeschlagen:", err);
    return undefined;
  });

  const res = await fetch(
    `https://discord.com/api/v10/guilds/${guildId}/scheduled-events/${discordEventId}`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bot ${botToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: event.title,
        scheduled_start_time: event.startAt.toISOString(),
        scheduled_end_time:   endAt.toISOString(),
        description: event.description ?? undefined,
        image: imageDataUri,
      }),
    }
  );

  if (!res.ok) {
    console.error("[Discord] Scheduled Event aktualisieren fehlgeschlagen:", res.status, await res.text());
    return false;
  }
  return true;
}

/** Spiel-Anzeige eines Events: Platzhalter, solange die Spielwahl (lib/game-vote) läuft. */
export const GAME_VOTE_PLACEHOLDER = "🗳️ Wird per Abstimmung gewählt";

/**
 * Discord nach einer Änderung des Spiels nachziehen (Spielwahl): Scheduled Event (Titel/Cover) und die
 * Ankündigung im Kanal (Embed) aktualisieren. Fehlertolerant — fehlende Teile werden übersprungen.
 */
export async function refreshEventAnnouncement(eventId: string): Promise<void> {
  if (!process.env.DISCORD_BOT_TOKEN) return;
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: { series: { select: { coverImageUrl: true, discordChannelId: true, placementRewardsJson: true, seriesStatConfig: true, omaOriginal: true } }, gameVote: { select: { status: true } } },
  });
  if (!event) return;
  const game = event.game ?? (event.gameVote ? GAME_VOTE_PLACEHOLDER : null);
  if (event.discordEventId) {
    await updateDiscordScheduledEvent(event.discordEventId, {
      title: event.title, startAt: event.startAt, endAt: event.endAt, description: event.description, game: event.game,
      coverImageUrl: event.coverImageUrl, seriesCoverImageUrl: event.series?.coverImageUrl ?? null, omaOriginal: isOmaOriginal(event),
    }).catch(err => console.error("[Discord] Scheduled Event aktualisieren", err));
  }
  if (event.discordMessageId) {
    const rule = await getNotificationRule("event_new");
    const channelId = resolveEventChannelId(event) || rule?.discordChannelId || process.env.DISCORD_NEWS_CHANNEL_ID;
    if (!channelId) return;
    let coins = 10;
    if (event.seriesId) {
      // Reihen-Termin: Teilnahme-Münzen aus der Reihentabelle — genau die zahlt der Event-Abschluss aus
      coins = eventPayout(event).participationCoins;
    } else {
      try {
        const parsed = event.placementRewardsJson ? JSON.parse(event.placementRewardsJson) as { participationCoins?: number } : null;
        if (parsed?.participationCoins != null) coins = parsed.participationCoins;
      } catch { /* Standardwert */ }
    }
    const players = await prisma.eventRegistration.count({ where: { eventId, role: "player" } });
    const embed = await buildNewEventEmbed({
      eventId: event.id, title: event.title, game, format: event.format, genre: event.genre, startAt: event.startAt,
      maxPlayers: event.maxPlayers, pointReward: coins, teilnehmer: players,
    });
    await editDiscordMessage(channelId, event.discordMessageId, embed);
  }
}
