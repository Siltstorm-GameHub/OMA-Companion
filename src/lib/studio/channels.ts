/**
 * Kanalliste für den Multichat der Desktop-App "OMA Hub Studio": GET /api/studio/channels (Geräte-Schlüssel).
 *
 * Die App liest die Twitch-Chats selbst (anonym über Twitch-IRC). Von uns kommt nur, welche Kanäle es in der
 * Community gibt, wer gerade live ist und das Kanallogo (Twitch-Profilbild) — das gibt es nur über die
 * Twitch-API mit unseren App-Zugangsdaten. Logos werden 6 Stunden zwischengespeichert.
 *
 * ?extra=login1,login2 → zusätzliche Kanäle außerhalb der Community (Gäste), nur Logo/Anzeigename, max. 10.
 *
 * Reine Regeln ohne Datenbank (buildStudioChannels), damit sie testbar bleiben.
 */

export const STUDIO_CHANNELS_MAX_EXTRA = 10;
const LOGIN_RE = /^[a-z0-9_]{2,25}$/;

export type StudioChannel = {
  login: string;
  displayName: string;
  /** Name in der Community (Benutzername) — bei Gästen null */
  member: string | null;
  logo: string | null;
  live: boolean;
  game: string | null;
  title: string | null;
  viewers: number;
};

export function parseExtraLogins(raw: string | null | undefined): string[] {
  return [...new Set(String(raw || "").split(",").map(l => l.trim().toLowerCase()).filter(l => LOGIN_RE.test(l)))]
    .slice(0, STUDIO_CHANNELS_MAX_EXTRA);
}

export function buildStudioChannels({ members, live, profiles, me, extra }: {
  members: { id: string; name: string | null; username: string | null; twitchLogin: string | null }[];
  live: Map<string, { game: string | null; title: string | null; viewers: number }>;
  profiles: Map<string, { displayName: string; logo: string | null }>;
  me: string | null;
  extra: string[];
}): { me: string | null; channels: StudioChannel[]; extra: StudioChannel[] } {
  const seen = new Set<string>();
  const channels: StudioChannel[] = [];
  for (const u of members) {
    const login = u.twitchLogin?.trim().toLowerCase();
    if (!login || !LOGIN_RE.test(login) || seen.has(login)) continue;
    seen.add(login);
    const l = live.get(u.id);
    const p = profiles.get(login);
    channels.push({
      login, displayName: p?.displayName || u.twitchLogin!, member: u.username ?? u.name ?? null, logo: p?.logo ?? null,
      live: !!l, game: l?.game ?? null, title: l?.title ?? null, viewers: l?.viewers ?? 0,
    });
  }
  // eigener Kanal zuerst, dann live (nach Zuschauern), dann alphabetisch
  channels.sort((a, b) => Number(b.login === me) - Number(a.login === me) || Number(b.live) - Number(a.live)
    || b.viewers - a.viewers || a.displayName.localeCompare(b.displayName));
  const extraOut = extra.filter(l => !seen.has(l)).map(login => {
    const p = profiles.get(login);
    return { login, displayName: p?.displayName || login, member: null, logo: p?.logo ?? null, live: false, game: null, title: null, viewers: 0 };
  });
  return { me, channels, extra: extraOut };
}
