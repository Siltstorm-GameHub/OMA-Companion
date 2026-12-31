const TWITCH_CLIENT_ID = process.env.TWITCH_CLIENT_ID!;
const TWITCH_CLIENT_SECRET = process.env.TWITCH_CLIENT_SECRET!;

let cachedToken: { token: string; expiresAt: number } | null = null;

export async function getAppAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt - 60_000) {
    return cachedToken.token;
  }
  const res = await fetch(
    `https://id.twitch.tv/oauth2/token?client_id=${TWITCH_CLIENT_ID}&client_secret=${TWITCH_CLIENT_SECRET}&grant_type=client_credentials`,
    { method: "POST" }
  );
  if (!res.ok) throw new Error("Twitch token request failed");
  const data = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = { token: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  return cachedToken.token;
}

export type TwitchUser = {
  id: string;
  login: string;
  display_name: string;
  profile_image_url: string;
};

export type TwitchStream = {
  user_login: string;
  user_name: string;
  title: string;
  game_name: string;
  viewer_count: number;
  thumbnail_url: string;
};

export async function getTwitchUser(login: string): Promise<TwitchUser | null> {
  const token = await getAppAccessToken();
  const res = await fetch(`https://api.twitch.tv/helix/users?login=${login}`, {
    headers: { "Client-ID": TWITCH_CLIENT_ID, Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { data: TwitchUser[] };
  return data.data[0] ?? null;
}

/** Video-Adresse eines Clips (Helix „Get Clips Download“, läuft ab). Nur möglich, wenn der Kanalinhaber unserer
 *  Twitch-App das Recht channel:manage:clips erteilt hat — sonst null. */
export async function getClipVideoUrl(broadcasterId: string, clipId: string): Promise<string | null> {
  const token = await getAppAccessToken();
  const q = new URLSearchParams({ editor_id: broadcasterId, broadcaster_id: broadcasterId, clip_id: clipId });
  const res = await fetch(`https://api.twitch.tv/helix/clips/downloads?${q}`, {
    headers: { "Client-ID": TWITCH_CLIENT_ID, Authorization: `Bearer ${token}` }, cache: "no-store",
  });
  if (!res.ok) {
    console.error("[twitch] Get Clips Download", res.status, (await res.text().catch(() => "")).slice(0, 200));
    return null;
  }
  const data = (await res.json()) as { data?: { clip_id: string; landscape_download_url: string | null }[] };
  return data.data?.find(d => d.clip_id === clipId)?.landscape_download_url ?? null;
}

// Löst viele Logins in gebündelten Requests auf (Helix erlaubt bis zu 100 login-Parameter pro Aufruf)
export async function getTwitchUsers(logins: string[]): Promise<TwitchUser[]> {
  if (logins.length === 0) return [];
  const token = await getAppAccessToken();
  const results: TwitchUser[] = [];
  for (let i = 0; i < logins.length; i += 100) {
    const chunk = logins.slice(i, i + 100);
    const params = chunk.map((l) => `login=${encodeURIComponent(l)}`).join("&");
    const res = await fetch(`https://api.twitch.tv/helix/users?${params}`, {
      headers: { "Client-ID": TWITCH_CLIENT_ID, Authorization: `Bearer ${token}` },
    });
    if (!res.ok) continue;
    const data = (await res.json()) as { data: TwitchUser[] };
    results.push(...data.data);
  }
  return results;
}

// Löst Twitch-User-IDs zu vollständigen Profilen (inkl. login) auf — nötig, weil die Clips-API
// nur die Anzeige-Namen (creator_name/broadcaster_name) liefert, nicht den echten Login.
export async function getTwitchUsersByIds(ids: string[]): Promise<TwitchUser[]> {
  if (ids.length === 0) return [];
  const token = await getAppAccessToken();
  const results: TwitchUser[] = [];
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    const params = chunk.map((id) => `id=${encodeURIComponent(id)}`).join("&");
    const res = await fetch(`https://api.twitch.tv/helix/users?${params}`, {
      headers: { "Client-ID": TWITCH_CLIENT_ID, Authorization: `Bearer ${token}` },
    });
    if (!res.ok) continue;
    const data = (await res.json()) as { data: TwitchUser[] };
    results.push(...data.data);
  }
  return results;
}

export type TwitchClip = {
  id: string;
  url: string;
  embed_url: string;
  broadcaster_name: string;
  creator_id: string;
  creator_name: string;
  title: string;
  thumbnail_url: string;
  created_at: string;
};

export async function getPartnerClips(broadcasterId: string, from: Date, to: Date): Promise<TwitchClip[]> {
  const token = await getAppAccessToken();
  const params = new URLSearchParams({
    broadcaster_id: broadcasterId,
    started_at: from.toISOString(),
    ended_at: to.toISOString(),
    first: "20",
  });
  const res = await fetch(`https://api.twitch.tv/helix/clips?${params}`, {
    headers: { "Client-ID": TWITCH_CLIENT_ID, Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return [];
  const data = (await res.json()) as { data: TwitchClip[] };
  return data.data;
}

export async function getLiveStreams(logins: string[]): Promise<TwitchStream[]> {
  if (logins.length === 0) return [];
  const token = await getAppAccessToken();
  const params = logins.map((l) => `user_login=${encodeURIComponent(l)}`).join("&");
  const res = await fetch(`https://api.twitch.tv/helix/streams?${params}&first=20`, {
    headers: { "Client-ID": TWITCH_CLIENT_ID, Authorization: `Bearer ${token}` },
    next: { revalidate: 60 },
  });
  if (!res.ok) return [];
  const data = (await res.json()) as { data: TwitchStream[] };
  return data.data;
}

/**
 * Wie getLiveStreams, aber für beliebig viele Logins (Helix erlaubt 100 je Anfrage) und ohne die
 * 20er-Begrenzung — fürs Overlay, das den Live-Status aller Community-Mitglieder braucht.
 * Ohne Twitch-Zugangsdaten (lokal) oder bei Fehlern: leere Liste statt Ausnahme.
 */
export async function getLiveStreamsForLogins(logins: string[]): Promise<TwitchStream[]> {
  if (logins.length === 0 || !TWITCH_CLIENT_ID || !TWITCH_CLIENT_SECRET) return [];
  try {
    const token = await getAppAccessToken();
    const chunks: string[][] = [];
    for (let i = 0; i < logins.length; i += 100) chunks.push(logins.slice(i, i + 100));
    const results = await Promise.all(chunks.map(async chunk => {
      const params = chunk.map(l => `user_login=${encodeURIComponent(l)}`).join("&");
      const res = await fetch(`https://api.twitch.tv/helix/streams?${params}&first=100`, {
        headers: { "Client-ID": TWITCH_CLIENT_ID, Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!res.ok) return [];
      return ((await res.json()) as { data: TwitchStream[] }).data;
    }));
    return results.flat();
  } catch {
    return [];
  }
}

/** Clip mit allen Feldern, die der Community-Clip-Loop der Overlays braucht. */
export type TwitchClipFull = TwitchClip & {
  broadcaster_id: string;
  game_id: string;
  view_count: number;
  /** Länge in Sekunden (Twitch-Clips: max. 60). */
  duration: number;
};

/**
 * Die meistgesehenen Clips eines Kanals seit `since` (Helix sortiert bei gesetztem Zeitraum nach
 * Aufrufen). Ohne Twitch-Zugangsdaten (lokal) oder bei Fehlern: leere Liste statt Ausnahme.
 */
export async function getBroadcasterClips(broadcasterId: string, since: Date, first = 25): Promise<TwitchClipFull[]> {
  if (!TWITCH_CLIENT_ID || !TWITCH_CLIENT_SECRET) return [];
  try {
    const token = await getAppAccessToken();
    const params = new URLSearchParams({
      broadcaster_id: broadcasterId,
      started_at: since.toISOString(),
      ended_at: new Date().toISOString(),
      first: String(Math.min(100, Math.max(1, first))),
    });
    const res = await fetch(`https://api.twitch.tv/helix/clips?${params}`, {
      headers: { "Client-ID": TWITCH_CLIENT_ID, Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return [];
    return ((await res.json()) as { data: TwitchClipFull[] }).data;
  } catch {
    return [];
  }
}

/** Spielnamen zu Twitch-Game-IDs (100 je Anfrage). Fehler → fehlende Einträge statt Ausnahme. */
export async function getTwitchGameNames(ids: string[]): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0 || !TWITCH_CLIENT_ID || !TWITCH_CLIENT_SECRET) return names;
  try {
    const token = await getAppAccessToken();
    for (let i = 0; i < unique.length; i += 100) {
      const params = unique.slice(i, i + 100).map(id => `id=${encodeURIComponent(id)}`).join("&");
      const res = await fetch(`https://api.twitch.tv/helix/games?${params}`, {
        headers: { "Client-ID": TWITCH_CLIENT_ID, Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!res.ok) continue;
      for (const g of ((await res.json()) as { data: { id: string; name: string }[] }).data) names.set(g.id, g.name);
    }
  } catch { /* ohne Spielnamen weiter */ }
  return names;
}

export type TwitchChannelInfo = {
  broadcaster_id: string;
  broadcaster_login: string;
  game_id: string;
  game_name: string;
  /** Inhaltskennzeichnungen, z.B. "MatureGame" (automatisch bei Spielen ab 18), "ProfanityVulgarity". */
  content_classification_labels: string[];
};

/** Kanal-Infos inkl. Inhaltskennzeichnungen (100 Kanäle je Anfrage). Fehler → fehlende Einträge. */
export async function getChannelInfos(broadcasterIds: string[]): Promise<TwitchChannelInfo[]> {
  const ids = [...new Set(broadcasterIds.filter(Boolean))];
  if (ids.length === 0 || !TWITCH_CLIENT_ID || !TWITCH_CLIENT_SECRET) return [];
  const results: TwitchChannelInfo[] = [];
  try {
    const token = await getAppAccessToken();
    for (let i = 0; i < ids.length; i += 100) {
      const params = ids.slice(i, i + 100).map(id => `broadcaster_id=${encodeURIComponent(id)}`).join("&");
      const res = await fetch(`https://api.twitch.tv/helix/channels?${params}`, {
        headers: { "Client-ID": TWITCH_CLIENT_ID, Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!res.ok) continue;
      results.push(...((await res.json()) as { data: TwitchChannelInfo[] }).data);
    }
  } catch { /* ohne Kanal-Infos weiter */ }
  return results;
}
