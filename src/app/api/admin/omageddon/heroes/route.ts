// /api/admin/omageddon/heroes — Beschreibungen der User-Figuren anpassen (nur Admins). PATCH { id, text, lore, note }

import { z } from "zod";
import { saveHeroText } from "@/lib/omageddon/hero-texts-store";
import { refreshHeroTexts } from "@/lib/omageddon/stories-cache";
import { requireRole } from "@/lib/roles";

const schema = z.object({ id: z.string().max(40), text: z.string().max(1000), lore: z.string().max(1000), note: z.string().max(1000) });

export async function PATCH(req: Request) {
  await requireRole("admin");
  const body = schema.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Ungültige Daten." }, { status: 400 });
  const { id, ...text } = body.data, r = await saveHeroText(id, text);
  if ("error" in r) return Response.json(r, { status: r.status });
  refreshHeroTexts();
  return Response.json(r);
}
