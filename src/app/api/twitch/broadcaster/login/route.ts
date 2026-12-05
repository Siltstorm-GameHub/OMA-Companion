import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { safeReturnTo } from "@/lib/twitch-viewer";
import { broadcasterAuthorizeUrl, broadcasterRedirectUri, BROADCASTER_STATE_COOKIE } from "@/lib/twitch-broadcaster";

/** Startet "Mit Twitch anmelden" im Profil (Streamer-Login für Follower/Subs/Alerts) — ?returnTo=/profile */
export async function GET(req: NextRequest) {
  const me = await getSessionUser();
  if (!me) return NextResponse.redirect(new URL("/login?callbackUrl=/profile", req.nextUrl.origin));
  if (!process.env.TWITCH_CLIENT_ID || !process.env.TWITCH_CLIENT_SECRET) {
    return NextResponse.json({ error: "Twitch-Login ist nicht eingerichtet" }, { status: 503 });
  }
  const returnTo = safeReturnTo(req.nextUrl.searchParams.get("returnTo") ?? "/profile");
  // CSRF-Schutz: zufälliger state, an Cookie und OMA-Konto gebunden.
  const state = randomBytes(16).toString("hex");
  const res = NextResponse.redirect(broadcasterAuthorizeUrl(broadcasterRedirectUri(req), state));
  res.cookies.set(BROADCASTER_STATE_COOKIE, `${state}|${me.id}|${returnTo}`, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600,
  });
  return res;
}
