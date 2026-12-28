// ============================================
// POST /api/omageddon/runs — Lauf von OMAgeddon starten
// ============================================
// Vergibt den Startwert. Das Ergebnis geht später an /api/omageddon/runs/[id] und wird dort nachgespielt.

import { z } from "zod";
import { auth } from "@/auth";
import { isScenario, MAX_DANGER, type ScenarioId } from "@/lib/omageddon/data";
import { hasMinRole } from "@/lib/roles";
import { startRun } from "@/lib/omageddon/service";

export const runtime = "nodejs";

const bodySchema = z.object({ hero: z.string().max(20), weapon: z.string().max(20), danger: z.number().int().min(1).max(MAX_DANGER), mode: z.enum(["campaign", "endless", "weekly", "workshop"]), story: z.string().max(40).optional(), scenario: z.custom<ScenarioId>(isScenario), version: z.number().int() });

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Du bist nicht mehr angemeldet. Bitte melde dich neu an." }, { status: 401 });
  const body = bodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Ungültige Daten." }, { status: 400 });
  const { version, ...want } = body.data;
  const r = await startRun(session.user.id, want, version, hasMinRole(session.user.role, "admin"));
  return "error" in r ? Response.json({ error: r.error }, { status: r.status }) : Response.json(r);
}
