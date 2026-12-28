// ============================================
// /api/blocks/stream-link — Stream-Ansicht für OBS (/overlay/blocks/[userId]?token=…)
// ============================================
// POST (eingeloggt): der eigene feste Link. Er nutzt den Overlay-Token des Nutzers, wird also mit
// „Link neu erzeugen“ in den Overlay-Einstellungen ungültig.
// GET ?user&token (OBS, ohne Login): tauscht den Overlay-Token gegen ein kurzlebiges Token für den Versus-Server.

import { auth } from "@/auth";
import { signFollowToken } from "@/lib/blocks/mp-token";
import { versusConfig } from "@/lib/blocks/mp-url";
import { appBaseUrl } from "@/lib/brand";
import { ensureUserOverlayToken } from "@/lib/overlay";
import { getStreamerConfig, invalidateStreamerConfig } from "@/lib/overlay-state";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { headers: { "Cache-Control": "no-store" } };

export async function POST() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return Response.json({ error: "Nicht eingeloggt." }, { status: 401 });
  const token = await ensureUserOverlayToken(userId);
  invalidateStreamerConfig(userId);
  return Response.json({ url: `${appBaseUrl()}/overlay/blocks/${userId}?token=${token}` }, NO_STORE);
}

export async function GET(req: Request) {
  const query = new URL(req.url).searchParams, userId = query.get("user") ?? "", token = query.get("token");
  const stored = userId && token ? await getStreamerConfig(userId) : null;
  if (!stored?.token || stored.token !== token) return Response.json({ error: "Link ungültig." }, { status: 404 });
  const versus = versusConfig();
  if (!versus) return Response.json({ error: "Der Versus-Modus ist noch nicht eingerichtet." }, { status: 503 });
  return Response.json({ url: versus.url, token: signFollowToken(versus.secret, userId) }, NO_STORE);
}
