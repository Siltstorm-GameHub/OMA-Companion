import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { contentAdmin, fail } from "@/lib/content/guard";
import { igAuthorizeUrl } from "@/lib/content/instagram";
import { disconnectIg, IG_STATE_COOKIE, igApp, igRedirectUri } from "@/lib/content/instagram-account";

export const dynamic = "force-dynamic";

/** Startet die Anmeldung bei Instagram für das Konto der Community */
export async function GET() {
  const user = await contentAdmin();
  if (!user) return fail("Keine Berechtigung", 403);
  const app = igApp();
  if (!app) return fail("Instagram ist noch nicht eingerichtet", 503);
  const state = randomBytes(16).toString("hex");
  const res = NextResponse.redirect(igAuthorizeUrl(app.id, igRedirectUri(), state));
  res.cookies.set(IG_STATE_COOKIE, `${state}|${user.id}`, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600 });
  return res;
}

/** Verbindung trennen: Die App postet danach nichts mehr automatisch */
export async function DELETE() {
  if (!(await contentAdmin())) return fail("Keine Berechtigung", 403);
  await disconnectIg();
  return NextResponse.json({ ok: true });
}
