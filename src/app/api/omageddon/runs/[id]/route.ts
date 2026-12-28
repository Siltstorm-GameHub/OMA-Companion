// ============================================
// GET  /api/omageddon/runs/[id] — zählt der Lauf noch?
// POST /api/omageddon/runs/[id] — Lauf einreichen
// ============================================
// Body: { inputs, frames, version }. Der Server spielt den Lauf nach und übernimmt nur sein eigenes Ergebnis.

import { after } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { announceSpecialGoals } from "@/lib/game-goals/service";
import { finishRun, isRunOpen } from "@/lib/omageddon/service";
import { MAX_FRAMES, MAX_INPUTS } from "@/lib/omageddon/verify";

export const runtime = "nodejs";
// Ein Endlos-Lauf bis zur letzten Welle braucht zum Nachspielen mehrere Sekunden
export const maxDuration = 60;

const bodySchema = z.object({
  inputs: z.array(z.number().int().nonnegative()).max(MAX_INPUTS),
  frames: z.number().int().nonnegative().max(MAX_FRAMES),
  version: z.number().int(),
});

export async function GET(_req: Request, ctx: RouteContext<"/api/omageddon/runs/[id]">) {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Du bist nicht mehr angemeldet. Bitte melde dich neu an." }, { status: 401 });
  const { id } = await ctx.params;
  return Response.json({ open: await isRunOpen(session.user.id, id) });
}

export async function POST(req: Request, ctx: RouteContext<"/api/omageddon/runs/[id]">) {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Du bist nicht mehr angemeldet. Bitte melde dich neu an." }, { status: 401 });
  const { id } = await ctx.params;
  const body = bodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Ungültige Daten." }, { status: 400 });
  const r = await finishRun(session.user.id, id, body.data.inputs, body.data.frames, body.data.version);
  if (!("error" in r) && r.goals.some((g) => g.reached)) after(() => announceSpecialGoals().catch((err) => console.error("[omageddon] Meldung zum Community-Ziel", err)));
  return "error" in r ? Response.json({ error: r.error }, { status: r.status }) : Response.json(r);
}
