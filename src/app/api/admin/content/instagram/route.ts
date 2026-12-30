import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { contentAdmin, fail } from "@/lib/content/guard";
import { igAuthorizeUrl } from "@/lib/content/instagram";
import { cleanIgApp, disconnectIg, IG_STATE_COOKIE, igApp, igRedirectUri, saveIgApp } from "@/lib/content/instagram-account";

export const dynamic = "force-dynamic";

/** Startet die Anmeldung bei Instagram für das Konto der Community. ?wechsel=1 fragt die Anmeldung neu ab; das alte Konto bleibt verbunden, bis das neue angemeldet ist. */
export async function GET(req: Request) {
  const user = await contentAdmin();
  if (!user) return fail("Keine Berechtigung", 403);
  const app = await igApp();
  if (!app) return fail("Instagram ist noch nicht eingerichtet", 503);
  const state = randomBytes(16).toString("hex");
  const res = NextResponse.redirect(igAuthorizeUrl(app.id, igRedirectUri(), state, new URL(req.url).searchParams.get("wechsel") === "1"));
  res.cookies.set(IG_STATE_COOKIE, `${state}|${user.id}`, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600 });
  return res;
}

/** Zugangsdaten der Meta-App speichern. Body: { appId, appSecret }. Das Secret wird nie wieder ausgegeben. */
export async function PATCH(req: Request) {
  if (!(await contentAdmin())) return fail("Keine Berechtigung", 403);
  const body = (await req.json().catch(() => null)) as { appId?: unknown; appSecret?: unknown } | null;
  const app = cleanIgApp(body?.appId, body?.appSecret);
  if (typeof app === "string") return fail(app);
  await saveIgApp(app);
  return NextResponse.json({ ok: true });
}

/** Verbindung trennen: Die App postet danach nichts mehr automatisch */
export async function DELETE() {
  if (!(await contentAdmin())) return fail("Keine Berechtigung", 403);
  await disconnectIg();
  return NextResponse.json({ ok: true });
}
