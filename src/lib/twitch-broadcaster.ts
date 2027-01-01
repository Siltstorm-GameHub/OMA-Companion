import { CLIP_VIDEO_SCOPE } from "@/lib/overlay-clip-rules";
import type { ModAction } from "@/lib/studio/chat";
import { STREAM_KEY_SCOPE, hasStreamKeyScope, streamKeyFromTwitch, type StreamKeyResult } from "@/lib/studio/stream-key";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAppAccessToken } from "@/lib/twitch";
import { appBaseUrl } from "@/lib/brand";

/**
 * Optionaler Twitch-Login des Streamers ("Mit Twitch anmelden" im Profil) — zusätzlich zum bloßen
 * Kanalnamen. Nur damit sind Follower, Subs, Bits und Raids fürs Overlay (Letzter Follower/Sub,
 * Follower-Ziel, Alerts) zugänglich. Berechtigungen: lesen – und Streamtitel/Kategorie ändern, aber nur auf
 * Knopfdruck des Streamers in OMA Hub Studio (lib/studio/broadcast.ts). Chat-Nachrichten (user:write:chat) schreibt
 * nur OMA Hub Studio und nur, was der Streamer dort selbst einschaltet (lib/studio/chat.ts) – die Webseite postet nichts.
 *
 * Ereignisse kommen per EventSub-Webhook (/api/twitch/eventsub) in Echtzeit; ohne öffentliche URL
 * (lokal) oder falls Twitch die Abos widerruft, fragt lib/twitch-events.ts die Follower ab.
 * Den Stream-Schlüssel darf die Webseite nur lesen, wenn der Streamer das in OMA Hub Studio selbst anstößt
 * (lib/studio/stream-key.ts) – das Recht gehört deshalb nicht zu BROADCASTER_SCOPES.
 *
 * Tokens liegen AES-256-GCM-verschlüsselt in TwitchBroadcaster (Schlüssel aus AUTH_SECRET).
 */

export const BROADCASTER_SCOPES = [
  "moderator:read:followers", "channel:read:subscriptions", "bits:read", "channel:manage:broadcast", "user:write:chat",
  // Moderieren aus OMA Hub Studio (Nachricht löschen, Timeout, Bann) – im eigenen Kanal und dort, wo der Streamer Mod ist
  "moderator:manage:chat_messages", "moderator:manage:banned_users",
  // Clips ab 18 im Overlay ohne Alters-Hinweis: nur Video-Adressen abrufen (lib/overlay-clips.ts), ein reines Leserecht gibt es nicht
  CLIP_VIDEO_SCOPE,
];
export const BROADCASTER_STATE_COOKIE = "oma_twitch_bc_state";

const CLIENT_ID = process.env.TWITCH_CLIENT_ID ?? "";
const CLIENT_SECRET = process.env.TWITCH_CLIENT_SECRET ?? "";

type Tokens = { accessToken: string; refreshToken: string };

function key(): Buffer {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET fehlt");
  return createHash("sha256").update(`${secret}:twitch-broadcaster`).digest();
}

function seal(t: Tokens): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(t), "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map(b => b.toString("base64url")).join(".");
}

function unseal(value: string): Tokens | null {
  try {
    const [iv, tag, data] = value.split(".").map(p => Buffer.from(p, "base64url"));
    const decipher = createDecipheriv("aes-256-gcm", key(), iv);
    decipher.setAuthTag(tag);
    const t = JSON.parse(Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8")) as Tokens;
    return t.accessToken ? t : null;
  } catch {
    return null;
  }
}

/** Gemeinsames Geheimnis für die Signatur der EventSub-Webhooks (10–100 Zeichen). */
export function eventSubSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET fehlt");
  return createHash("sha256").update(`${secret}:twitch-eventsub`).digest("hex").slice(0, 48);
}

/** Muss in der Twitch Developer Console als OAuth-Redirect eingetragen sein. */
export function broadcasterRedirectUri(req: NextRequest): string {
  return `${req.nextUrl.origin}/api/twitch/broadcaster/callback`;
}

export function broadcasterAuthorizeUrl(redirect: string, state: string, { streamKey = false } = {}): string {
  const scopes = streamKey ? [...BROADCASTER_SCOPES, STREAM_KEY_SCOPE] : BROADCASTER_SCOPES;
  const q = new URLSearchParams({
    client_id: CLIENT_ID, redirect_uri: redirect, response_type: "code", scope: scopes.join(" "), state,
    force_verify: "true", // Konto bei Twitch bewusst bestätigen (nicht still das zuletzt angemeldete nehmen)
  });
  return `https://id.twitch.tv/oauth2/authorize?${q}`;
}

type TokenResponse = { access_token: string; refresh_token: string; expires_in: number; scope?: string[] };

async function tokenRequest(params: Record<string, string>): Promise<TokenResponse | null> {
  const res = await fetch("https://id.twitch.tv/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET, ...params }),
    cache: "no-store",
  }).catch(() => null);
  return res?.ok ? ((await res.json()) as TokenResponse) : null;
}

export type BroadcasterLogin = {
  twitchUserId: string; login: string; displayName: string; image: string | null;
  tokens: Tokens; expiresAt: Date; scopes: string[];
};

/** OAuth-Code gegen Token tauschen und den Twitch-Account dazu laden. */
export async function broadcasterFromCode(code: string, redirect: string): Promise<BroadcasterLogin | null> {
  const token = await tokenRequest({ code, grant_type: "authorization_code", redirect_uri: redirect });
  if (!token) return null;
  const res = await fetch("https://api.twitch.tv/helix/users", {
    headers: { "Client-Id": CLIENT_ID, Authorization: `Bearer ${token.access_token}` },
    cache: "no-store",
  }).catch(() => null);
  const user = res?.ok
    ? ((await res.json()) as { data: { id: string; login: string; display_name: string; profile_image_url: string }[] }).data[0]
    : null;
  if (!user) return null;
  return {
    twitchUserId: user.id, login: user.login, displayName: user.display_name, image: user.profile_image_url || null,
    tokens: { accessToken: token.access_token, refreshToken: token.refresh_token },
    expiresAt: new Date(Date.now() + token.expires_in * 1000),
    scopes: token.scope ?? BROADCASTER_SCOPES,
  };
}

/** Login speichern (oder ersetzen) — der Twitch-Account gehört danach zu diesem User. */
export async function saveBroadcaster(userId: string, b: BroadcasterLogin) {
  const data = {
    twitchUserId: b.twitchUserId, login: b.login, scopes: b.scopes.join(" "),
    tokenSealed: seal(b.tokens), expiresAt: b.expiresAt, eventSubAt: null, lastPolledAt: null,
  };
  // Ein Twitch-Account gehört höchstens einem OMA-Konto (twitchUserId ist eindeutig).
  await prisma.twitchBroadcaster.deleteMany({ where: { twitchUserId: b.twitchUserId, NOT: { userId } } });
  await prisma.twitchBroadcaster.upsert({ where: { userId }, create: { userId, ...data }, update: data });
}

/** Gültiges Zugriffstoken des Streamers (bei Bedarf erneuert) — null = nicht angemeldet bzw.
 *  Zugriff bei Twitch widerrufen (dann wird der Login entfernt). */
export async function broadcasterToken(userId: string): Promise<{ token: string; twitchUserId: string } | null> {
  const row = await prisma.twitchBroadcaster.findUnique({ where: { userId } });
  if (!row) return null;
  const tokens = unseal(row.tokenSealed);
  if (!tokens) return null;
  if (row.expiresAt.getTime() - Date.now() > 5 * 60_000) return { token: tokens.accessToken, twitchUserId: row.twitchUserId };

  const fresh = await tokenRequest({ grant_type: "refresh_token", refresh_token: tokens.refreshToken });
  if (!fresh) {
    // Refresh-Token ungültig (Passwort geändert, Zugriff in Twitch entzogen …) → als abgemeldet behandeln.
    await prisma.twitchBroadcaster.delete({ where: { userId } }).catch(() => {});
    return null;
  }
  await prisma.twitchBroadcaster.update({
    where: { userId },
    data: {
      tokenSealed: seal({ accessToken: fresh.access_token, refreshToken: fresh.refresh_token }),
      expiresAt: new Date(Date.now() + fresh.expires_in * 1000),
    },
  });
  return { token: fresh.access_token, twitchUserId: row.twitchUserId };
}

/** Titel und Kategorie des eigenen Kanals (Helix "Get Channel Information"). canEdit = Recht zum Ändern erteilt. */
export async function fetchChannelInfo(userId: string): Promise<
  { connected: false } | { connected: true; login: string; canEdit: boolean; title: string; gameId: string; gameName: string }
> {
  const row = await prisma.twitchBroadcaster.findUnique({ where: { userId }, select: { login: true, scopes: true } });
  if (!row) return { connected: false };
  const auth = await broadcasterToken(userId);
  if (!auth) return { connected: false };
  const res = await fetch(`https://api.twitch.tv/helix/channels?broadcaster_id=${auth.twitchUserId}`, {
    headers: { "Client-ID": CLIENT_ID, Authorization: `Bearer ${auth.token}` }, cache: "no-store",
  }).catch(() => null);
  if (!res?.ok) throw new Error("Twitch antwortet nicht");
  const c = ((await res.json()) as { data?: { title?: string; game_id?: string; game_name?: string }[] }).data?.[0] ?? {};
  return {
    connected: true, login: row.login, canEdit: row.scopes.split(" ").includes("channel:manage:broadcast"),
    title: c.title ?? "", gameId: c.game_id ?? "", gameName: c.game_name ?? "",
  };
}

/** Titel und/oder Kategorie setzen (Helix "Modify Channel Information"). */
export async function updateChannelInfo(userId: string, patch: { title?: string; gameId?: string }): Promise<{ ok: true } | { error: string; status: number }> {
  const row = await prisma.twitchBroadcaster.findUnique({ where: { userId }, select: { scopes: true } });
  if (!row) return { error: "Nicht mit Twitch angemeldet", status: 409 };
  if (!row.scopes.split(" ").includes("channel:manage:broadcast")) return { error: "Bitte im Profil auf oma-app.de einmal neu mit Twitch anmelden (Recht zum Ändern von Titel und Spiel fehlt)", status: 403 };
  const auth = await broadcasterToken(userId);
  if (!auth) return { error: "Twitch-Anmeldung abgelaufen – im Profil neu anmelden", status: 409 };
  const body: Record<string, string> = {};
  if (patch.title !== undefined) body.title = patch.title;
  if (patch.gameId !== undefined) body.game_id = patch.gameId;
  const res = await fetch(`https://api.twitch.tv/helix/channels?broadcaster_id=${auth.twitchUserId}`, {
    method: "PATCH", cache: "no-store",
    headers: { "Client-ID": CLIENT_ID, Authorization: `Bearer ${auth.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => null);
  if (res?.status === 204 || res?.ok) return { ok: true };
  const msg = res ? (((await res.json().catch(() => ({}))) as { message?: string }).message ?? `Twitch: Fehler ${res.status}`) : "Twitch nicht erreichbar";
  return { error: msg, status: res?.status === 400 ? 400 : 502 };
}

/** Stream-Schlüssel des eigenen Kanals lesen (Helix "Get Stream Key") – nur durchreichen, nicht speichern. */
export async function fetchStreamKey(userId: string): Promise<StreamKeyResult> {
  const row = await prisma.twitchBroadcaster.findUnique({ where: { userId }, select: { login: true, scopes: true } });
  if (!row || !hasStreamKeyScope(row.scopes)) return { need: "login" };
  const auth = await broadcasterToken(userId);
  if (!auth) return { need: "login" };
  const res = await fetch(`https://api.twitch.tv/helix/streams/key?broadcaster_id=${auth.twitchUserId}`, {
    headers: { "Client-Id": CLIENT_ID, Authorization: `Bearer ${auth.token}` }, cache: "no-store",
  }).catch(() => null);
  if (!res) return { error: "Twitch nicht erreichbar", status: 502 };
  return streamKeyFromTwitch(res.status, await res.json().catch(() => null), row.login);
}

/** Nachricht im eigenen Twitch-Chat senden (Helix "Send Chat Message", braucht user:write:chat). */
export async function sendChatMessage(userId: string, message: string): Promise<{ ok: true } | { error: string; status: number }> {
  const row = await prisma.twitchBroadcaster.findUnique({ where: { userId }, select: { scopes: true } });
  if (!row) return { error: "Nicht mit Twitch angemeldet", status: 409 };
  if (!row.scopes.split(" ").includes("user:write:chat")) return { error: "Bitte im Profil auf oma-app.de einmal neu mit Twitch anmelden (Recht zum Schreiben im Chat fehlt)", status: 403 };
  const auth = await broadcasterToken(userId);
  if (!auth) return { error: "Twitch-Anmeldung abgelaufen – im Profil neu anmelden", status: 409 };
  const res = await fetch("https://api.twitch.tv/helix/chat/messages", {
    method: "POST", cache: "no-store",
    headers: { "Client-Id": CLIENT_ID, Authorization: `Bearer ${auth.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ broadcaster_id: auth.twitchUserId, sender_id: auth.twitchUserId, message }),
  }).catch(() => null);
  if (!res) return { error: "Twitch nicht erreichbar", status: 502 };
  const body = (await res.json().catch(() => ({}))) as { data?: { is_sent?: boolean; drop_reason?: { message?: string } | null }[]; message?: string };
  if (!res.ok) return { error: body.message ?? `Twitch: Fehler ${res.status}`, status: res.status === 400 || res.status === 429 ? res.status : 502 };
  const d = body.data?.[0];
  if (d && d.is_sent === false) return { error: d.drop_reason?.message ?? "Twitch hat die Nachricht nicht gesendet", status: 422 };
  return { ok: true };
}

/**
 * Moderieren (Helix "Delete Chat Messages" / "Ban User" / "Unban User") – als Moderator ist immer der Streamer selbst
 * eingetragen; broadcasterId ist der Kanal (eigener oder einer, in dem er Mod ist).
 */
export async function moderateChat(userId: string, a: ModAction): Promise<{ ok: true } | { error: string; status: number }> {
  const row = await prisma.twitchBroadcaster.findUnique({ where: { userId }, select: { scopes: true } });
  if (!row) return { error: "Nicht mit Twitch angemeldet", status: 409 };
  const need = a.action === "delete" ? "moderator:manage:chat_messages" : "moderator:manage:banned_users";
  if (!row.scopes.split(" ").includes(need)) return { error: "Bitte im Profil auf oma-app.de einmal neu mit Twitch anmelden (Recht zum Moderieren fehlt)", status: 403 };
  const auth = await broadcasterToken(userId);
  if (!auth) return { error: "Twitch-Anmeldung abgelaufen – im Profil neu anmelden", status: 409 };
  const q = new URLSearchParams({ broadcaster_id: a.broadcasterId, moderator_id: auth.twitchUserId });
  let url: string;
  let init: RequestInit;
  const headers: Record<string, string> = { "Client-Id": CLIENT_ID, Authorization: `Bearer ${auth.token}` };
  if (a.action === "delete") {
    q.set("message_id", a.messageId);
    url = `https://api.twitch.tv/helix/moderation/chat?${q}`;
    init = { method: "DELETE", headers };
  } else if (a.action === "unban") {
    q.set("user_id", a.userId);
    url = `https://api.twitch.tv/helix/moderation/bans?${q}`;
    init = { method: "DELETE", headers };
  } else {
    url = `https://api.twitch.tv/helix/moderation/bans?${q}`;
    const data: Record<string, string | number> = { user_id: a.userId };
    if (a.action === "timeout") data.duration = a.duration;
    if (a.reason) data.reason = a.reason;
    init = { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify({ data }) };
  }
  const res = await fetch(url, { ...init, cache: "no-store" }).catch(() => null);
  if (!res) return { error: "Twitch nicht erreichbar", status: 502 };
  if (res.ok) return { ok: true };
  const msg = ((await res.json().catch(() => ({}))) as { message?: string }).message;
  if (res.status === 403) return { error: "Du bist in diesem Kanal kein Moderator", status: 403 };
  if (res.status === 404) return { error: "Nachricht nicht gefunden (zu alt oder schon gelöscht)", status: 404 };
  if (res.status === 400) return { error: msg ?? "Twitch hat die Aktion abgelehnt", status: 400 };
  if (res.status === 429) return { error: "Zu viele Aktionen – kurz warten", status: 429 };
  return { error: msg ?? `Twitch: Fehler ${res.status}`, status: 502 };
}

/** Follower-Zahl und neuester Follower (Helix "Get Channel Followers", braucht moderator:read:followers). */
export async function fetchFollowers(userId: string): Promise<{ total: number; latest: { id: string; name: string; at: Date } | null } | null> {
  const auth = await broadcasterToken(userId);
  if (!auth) return null;
  const res = await fetch(`https://api.twitch.tv/helix/channels/followers?broadcaster_id=${auth.twitchUserId}&first=1`, {
    headers: { "Client-Id": CLIENT_ID, Authorization: `Bearer ${auth.token}` },
    cache: "no-store",
  }).catch(() => null);
  if (!res?.ok) return null;
  const body = (await res.json()) as { total: number; data: { user_id: string; user_name: string; followed_at: string }[] };
  const f = body.data[0];
  return { total: body.total, latest: f ? { id: f.user_id, name: f.user_name, at: new Date(f.followed_at) } : null };
}

// ── EventSub (Webhook) ────────────────────────────────────────────────────────

/** Öffentliche Webhook-Adresse — null, wenn die App nur lokal läuft (Twitch braucht HTTPS). */
export function eventSubCallbackUrl(): string | null {
  const base = appBaseUrl();
  return base.startsWith("https://") ? `${base}/api/twitch/eventsub` : null;
}

function subscriptionsFor(twitchUserId: string, scopes: string[]) {
  const b = { broadcaster_user_id: twitchUserId };
  const subs: { type: string; version: string; condition: Record<string, string> }[] = [
    { type: "channel.follow", version: "2", condition: { ...b, moderator_user_id: twitchUserId } },
    { type: "channel.raid", version: "1", condition: { to_broadcaster_user_id: twitchUserId } },
  ];
  if (scopes.includes("channel:read:subscriptions")) {
    subs.push(
      { type: "channel.subscribe", version: "1", condition: b },
      { type: "channel.subscription.message", version: "1", condition: b },
      { type: "channel.subscription.gift", version: "1", condition: b },
    );
  }
  if (scopes.includes("bits:read")) subs.push({ type: "channel.cheer", version: "1", condition: b });
  return subs;
}

/** EventSub-Abos anlegen (bestehende zählen als Erfolg). true = alle aktiv. */
export async function ensureEventSub(userId: string): Promise<boolean> {
  const callback = eventSubCallbackUrl();
  const row = await prisma.twitchBroadcaster.findUnique({ where: { userId } });
  if (!callback || !row) return false;
  const appToken = await getAppAccessToken().catch(() => null);
  if (!appToken) return false;
  const results = await Promise.all(subscriptionsFor(row.twitchUserId, row.scopes.split(" ")).map(async sub => {
    const res = await fetch("https://api.twitch.tv/helix/eventsub/subscriptions", {
      method: "POST",
      headers: { "Client-Id": CLIENT_ID, Authorization: `Bearer ${appToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ...sub, transport: { method: "webhook", callback, secret: eventSubSecret() } }),
      cache: "no-store",
    }).catch(() => null);
    return !!res && (res.ok || res.status === 409); // 409 = gibt es schon
  }));
  const ok = results.every(Boolean);
  await prisma.twitchBroadcaster.update({ where: { userId }, data: { eventSubAt: ok ? new Date() : null } }).catch(() => {});
  return ok;
}

/**
 * Dieselben Ereignisse zusätzlich für die direkte Verbindung von OMA Hub Studio anmelden (EventSub-WebSocket). Twitch verlangt
 * dafür den Zugang des Streamers; die Abos enden mit der Verbindung von selbst. Nur vollständig zählt, sonst bleibt die App beim
 * Weg über die Webseite (Webhook oben).
 */
export async function subscribeStudioLine(userId: string, session: string): Promise<{ ok: true } | { error: string; status: number }> {
  const row = await prisma.twitchBroadcaster.findUnique({ where: { userId }, select: { scopes: true } });
  const auth = row ? await broadcasterToken(userId) : null;
  if (!row || !auth) return { error: "Nicht mit Twitch angemeldet", status: 409 };
  const codes = await Promise.all(subscriptionsFor(auth.twitchUserId, row.scopes.split(" ")).map(async sub => {
    const res = await fetch("https://api.twitch.tv/helix/eventsub/subscriptions", {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(8000),
      headers: { "Client-Id": CLIENT_ID, Authorization: `Bearer ${auth.token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ...sub, transport: { method: "websocket", session_id: session } }),
    }).catch(() => null);
    return res?.status ?? 0;
  }));
  const bad = codes.find(c => c < 200 || c > 299);
  return bad === undefined ? { ok: true } : { error: `Twitch nimmt die Anmeldung nicht an (${bad || "keine Antwort"})`, status: 502 };
}

/** Alle EventSub-Abos dieses Kanals entfernen (beim Abmelden). */
export async function removeEventSub(twitchUserId: string) {
  const appToken = await getAppAccessToken().catch(() => null);
  if (!appToken) return;
  const headers = { "Client-Id": CLIENT_ID, Authorization: `Bearer ${appToken}` };
  const res = await fetch(`https://api.twitch.tv/helix/eventsub/subscriptions?user_id=${twitchUserId}`, { headers, cache: "no-store" }).catch(() => null);
  if (!res?.ok) return;
  const body = (await res.json()) as { data: { id: string }[] };
  await Promise.all(body.data.map(s =>
    fetch(`https://api.twitch.tv/helix/eventsub/subscriptions?id=${s.id}`, { method: "DELETE", headers, cache: "no-store" }).catch(() => null),
  ));
}

/** Abmelden: Abos löschen, Token bei Twitch widerrufen, Login entfernen. Der Kanalname bleibt. */
export async function disconnectBroadcaster(userId: string) {
  const row = await prisma.twitchBroadcaster.findUnique({ where: { userId } });
  if (!row) return;
  await removeEventSub(row.twitchUserId);
  const tokens = unseal(row.tokenSealed);
  if (tokens) {
    await fetch("https://id.twitch.tv/oauth2/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: CLIENT_ID, token: tokens.accessToken }),
      cache: "no-store",
    }).catch(() => null);
  }
  await prisma.twitchBroadcaster.delete({ where: { userId } }).catch(() => {});
}
