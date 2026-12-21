import { getTwitchUsers } from "@/lib/twitch";

/**
 * Twitch-Profile (Anzeigename + Kanallogo = Profilbild) je Login — für den Multichat von OMA Hub Studio
 * und die Kanallogos im Overlay-Chat. Je Login 6 h zwischengespeichert (auch "gibt es nicht"),
 * fehlende werden gebündelt nachgeladen. Ohne Twitch-Zugang (lokal) oder bei Fehlern: leer.
 * Eigener kleiner Cache statt createCache aus overlay-state, weil overlay-state dieses Modul nutzt.
 */

export type TwitchProfile = { displayName: string; logo: string | null };

const PROFILE_TTL_MS = 6 * 60 * 60_000;
const cache = new Map<string, { at: number; value: TwitchProfile | null }>();

export async function getTwitchProfiles(logins: string[]): Promise<Map<string, TwitchProfile>> {
  const out = new Map<string, TwitchProfile>();
  const missing: string[] = [];
  for (const l of new Set(logins.map(x => x.toLowerCase()))) {
    const hit = cache.get(l);
    if (hit && Date.now() - hit.at < PROFILE_TTL_MS) { if (hit.value) out.set(l, hit.value); } else missing.push(l);
  }
  if (missing.length && process.env.TWITCH_CLIENT_ID && process.env.TWITCH_CLIENT_SECRET) {
    try {
      const users = await getTwitchUsers(missing);
      const byLogin = new Map(users.map(u => [u.login.toLowerCase(), u]));
      for (const l of missing) {
        const u = byLogin.get(l);
        const p = u ? { displayName: u.display_name, logo: u.profile_image_url || null } : null;
        cache.set(l, { at: Date.now(), value: p });
        if (p) out.set(l, p);
      }
    } catch (err) {
      console.error("[twitch-profiles]", err);
    }
  }
  return out;
}
