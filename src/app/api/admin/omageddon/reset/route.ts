// ============================================
// /api/admin/omageddon/reset — Fortschritt und Bestwerte aller Mitglieder löschen (nur Admins)
// ============================================

import { z } from "zod";
import { RESET_WORD } from "@/lib/omageddon/reset-shared";
import { resetEverything } from "@/lib/omageddon/reset";
import { requireRole } from "@/lib/roles";

const schema = z.object({ confirm: z.literal(RESET_WORD) });

export async function POST(req: Request) {
  const { id } = await requireRole("admin");
  if (!schema.safeParse(await req.json().catch(() => null)).success) return Response.json({ error: "Die Bestätigung fehlt." }, { status: 400 });
  await resetEverything();
  console.warn("[omageddon] Neustart durch", id);
  return Response.json({ ok: true });
}
