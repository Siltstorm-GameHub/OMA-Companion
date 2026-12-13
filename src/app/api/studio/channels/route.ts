import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStudioUser } from "@/lib/studio/auth";
import { createCache, getCommunityLive } from "@/lib/overlay-state";
import { getTwitchUsers } from "@/lib/twitch";
import { buildStudioChannels, parseExtraLogins } from "@/lib/studio/channels";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const LOGO_TTL_MS = 6 * 60 * 60_000;
type Profile = { displayName: string; logo: string | null };
const profileCache = createCache<Profile | null>();

/** Twitch-Profilbilder (Kanallogos) — je Login 6 h zwischengespeichert, fehlende gebündelt nachladen. */
async function profilesFor(logins: string[]): Promise<Map<string, Profile>> {
  const out = new Map<string, Profile>();
  const missing: string[] = [];
  for (const l of logins) {
    const hit = profileCache.peek(l);
    if (hit && Date.now() - hit.at < LOGO_TTL_MS) { if (hit.value) out.set(l, hit.value); } else missing.push(l);
  }
  if (missing.length && process.env.TWITCH_CLIENT_ID && process.env.TWITCH_CLIENT_SECRET) {
    try {
      const users = await getTwitchUsers(missing);
      const byLogin = new Map(users.map(u => [u.login.toLowerCase(), u]));
      for (const l of missing) {
        const u = byLogin.get(l);
        const p = u ? { displayName: u.display_name, logo: u.profile_image_url || null } : null;
        profileCache.set(l, p);
        if (p) out.set(l, p);
      }
    } catch (err) {
      console.error("[studio/channels] Twitch-Profile", err);
    }
  }
  return out;
}

/** GET /api/studio/channels — Community-Kanäle für den Multichat der App (siehe lib/studio/channels.ts). */
export async function GET(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  const extra = parseExtraLogins(req.nextUrl.searchParams.get("extra"));
  const [members, live, me] = await Promise.all([
    prisma.user.findMany({
      where: { twitchLogin: { not: null }, leftServerAt: null },
      select: { id: true, name: true, username: true, twitchLogin: true },
    }),
    getCommunityLive(),
    prisma.user.findUnique({ where: { id: user.id }, select: { twitchLogin: true } }),
  ]);
  const logins = [...new Set([...members.map(m => m.twitchLogin!.toLowerCase()), ...extra])];
  const profiles = await profilesFor(logins);
  const body = buildStudioChannels({
    members,
    live: new Map([...live].map(([id, l]) => [id, { game: l.game, title: l.title, viewers: l.viewers }])),
    profiles, me: me?.twitchLogin?.toLowerCase() ?? null, extra,
  });
  return NextResponse.json(body, { headers: NO_STORE });
}
