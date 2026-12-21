import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStudioUser } from "@/lib/studio/auth";
import { getCommunityLive } from "@/lib/overlay-state";
import { getTwitchProfiles } from "@/lib/twitch-profiles";
import { buildStudioChannels, parseExtraLogins } from "@/lib/studio/channels";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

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
  const profiles = await getTwitchProfiles(logins);
  const body = buildStudioChannels({
    members,
    live: new Map([...live].map(([id, l]) => [id, { game: l.game, title: l.title, viewers: l.viewers }])),
    profiles, me: me?.twitchLogin?.toLowerCase() ?? null, extra,
  });
  return NextResponse.json(body, { headers: NO_STORE });
}
