import { NextRequest, NextResponse } from "next/server";
import { appBaseUrl } from "@/lib/brand";
import { contentAdmin } from "@/lib/content/guard";
import { igLogin } from "@/lib/content/instagram";
import { IG_STATE_COOKIE, igApp, igRedirectUri, saveIgLogin } from "@/lib/content/instagram-account";

export const dynamic = "force-dynamic";

/** Rückkehr von Instagram: Konto speichern. Nur für den Admin, der die Anmeldung gestartet hat. */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const back = (status: string) => {
    const res = NextResponse.redirect(`${appBaseUrl()}/admin/redaktion/autopilot?instagram=${status}`);
    res.cookies.set(IG_STATE_COOKIE, "", { path: "/", maxAge: 0 });
    return res;
  };
  if (q.get("error")) return back("abgebrochen");
  const [state, userId] = (req.cookies.get(IG_STATE_COOKIE)?.value ?? "").split("|");
  const user = await contentAdmin(), app = await igApp(), code = q.get("code");
  if (!user || !app || !code || !state || q.get("state") !== state || userId !== user.id) return back("fehler");
  try { await saveIgLogin(await igLogin(app, code, igRedirectUri())); return back("verbunden"); }
  catch (err) { console.error("[redaktion] Instagram-Anmeldung:", err instanceof Error ? err.message : err); return back("fehler"); }
}
