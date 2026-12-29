import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { STREAM_KEY_LOGIN_PATH } from "@/lib/studio/stream-key";
import { safeReturnTo } from "@/lib/twitch-viewer";
import { broadcasterAuthorizeUrl, broadcasterRedirectUri, BROADCASTER_STATE_COOKIE } from "@/lib/twitch-broadcaster";

/** Startet "Mit Twitch anmelden" im Profil (Streamer-Login für Follower/Subs/Alerts) — ?returnTo=/profile
 *  &streamKey=1 (nur aus OMA Hub Studio): zusätzlich das Recht, den Stream-Schlüssel zu lesen */
export async function GET(req: NextRequest) {
  const me = await getSessionUser();
  const streamKey = req.nextUrl.searchParams.get("streamKey") === "1";
  // aus der App: nach der OMA-Anmeldung hier weitermachen, sonst käme man nur im Profil an
  const back = streamKey ? STREAM_KEY_LOGIN_PATH : "/profile";
  if (!me) return NextResponse.redirect(new URL(`/login?callbackUrl=${encodeURIComponent(back)}`, req.nextUrl.origin));
  if (!process.env.TWITCH_CLIENT_ID || !process.env.TWITCH_CLIENT_SECRET) {
    return NextResponse.json({ error: "Twitch-Login ist nicht eingerichtet" }, { status: 503 });
  }
  const returnTo = safeReturnTo(req.nextUrl.searchParams.get("returnTo") ?? "/profile");
  // CSRF-Schutz: zufälliger state, an Cookie und OMA-Konto gebunden.
  const state = randomBytes(16).toString("hex");
  const res = NextResponse.redirect(broadcasterAuthorizeUrl(broadcasterRedirectUri(req), state, { streamKey }));
  res.cookies.set(BROADCASTER_STATE_COOKIE, `${state}|${me.id}|${returnTo}`, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600,
  });
  return res;
}
