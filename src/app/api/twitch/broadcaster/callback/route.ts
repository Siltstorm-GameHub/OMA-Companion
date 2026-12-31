import { invalidateDirectChannels } from "@/lib/overlay-clips";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/roles";
import { safeReturnTo } from "@/lib/twitch-viewer";
import { broadcasterFromCode, broadcasterRedirectUri, saveBroadcaster, ensureEventSub, BROADCASTER_STATE_COOKIE } from "@/lib/twitch-broadcaster";
import { invalidateTwitchOverlay } from "@/lib/twitch-events";
import { awardProfileCompletionIfNeeded } from "@/lib/profile-completion-award";
import { claimPendingClipRewards, findUserForTwitch } from "@/lib/clip-rewards";
import { invalidateOverlayUser } from "@/lib/overlay-state";

/** Rückkehr von Twitch: Login speichern, Kanal am Profil setzen, EventSub-Abos anlegen. */
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const [expectedState, stateUser, storedReturn] = (req.cookies.get(BROADCASTER_STATE_COOKIE)?.value ?? "").split("|");
  const returnTo = safeReturnTo(storedReturn || "/profile");
  const back = (status: string) => {
    const url = new URL(returnTo, req.nextUrl.origin);
    url.searchParams.set("twitch", status);
    const res = NextResponse.redirect(url);
    res.cookies.set(BROADCASTER_STATE_COOKIE, "", { path: "/", maxAge: 0 });
    return res;
  };

  if (params.get("error")) return back("abgebrochen");
  const me = await getSessionUser();
  const code = params.get("code");
  if (!me || !code || !expectedState || params.get("state") !== expectedState || stateUser !== me.id) return back("fehler");

  const login = await broadcasterFromCode(code, broadcasterRedirectUri(req));
  if (!login) return back("fehler");

  // Gehört dieser Twitch-Account schon einem anderen OMA-Konto?
  const owner = await findUserForTwitch({ login: login.login, id: login.twitchUserId });
  if (owner && owner !== me.id) return back("vergeben");

  await saveBroadcaster(me.id, login);
  await prisma.user.update({ where: { id: me.id }, data: { twitchLogin: login.login, twitchUserId: login.twitchUserId } });
  await awardProfileCompletionIfNeeded(me.id, "PROFILE_TWITCH").catch(() => {});
  await claimPendingClipRewards(me.id).catch(() => {});
  invalidateOverlayUser(me.id);
  invalidateTwitchOverlay(me.id);
  invalidateDirectChannels();
  // Echtzeit-Ereignisse (nur mit öffentlicher HTTPS-Adresse) — sonst greift die Abfrage.
  await ensureEventSub(me.id).catch(() => false);
  return back("verbunden");
}
