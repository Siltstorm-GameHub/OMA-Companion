import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { clearAutoPosts, runAutopilot } from "@/lib/content/autopilot-run";
import { contentAdmin, fail } from "@/lib/content/guard";
import { getSeriesLooks } from "@/lib/content/service";
import { baseLook, cleanLook, isLookKey, LOOKS_KEY } from "@/lib/content/styles";

/**
 * Stilrichtung und Farbe einer Serie, gilt für alle ihre Ideen ohne eigenes Design. Body: { series, look, tone }; series „original“ = Ideen zu OMA Originals.
 * Automatisch geplante Beiträge werden neu angelegt, solange ihre Vorschau noch nicht raus ist.
 */
export async function PATCH(req: Request) {
  if (!(await contentAdmin())) return fail("Keine Berechtigung", 403);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const look = cleanLook(body);
  if (!body || !isLookKey(body.series) || !look) return fail("Design nicht gefunden");
  const looks = await getSeriesLooks(), base = baseLook(body.series);
  if (look.look === base.look && look.tone === base.tone) delete looks[body.series];
  else looks[body.series] = look;
  const value = JSON.stringify(looks);
  await prisma.botConfig.upsert({ where: { key: LOOKS_KEY }, create: { key: LOOKS_KEY, value }, update: { value } });
  if (body.series === "original") return NextResponse.json({ ok: true }); // zu Events plant der Autopilot nichts
  await clearAutoPosts({ series: body.series, previewedAt: null });
  await runAutopilot().catch(err => console.error("[redaktion] Autopilot nach Änderung am Design", err));
  return NextResponse.json({ ok: true });
}
