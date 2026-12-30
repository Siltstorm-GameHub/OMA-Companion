import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { clearAutoPosts, runAutopilot } from "@/lib/content/autopilot-run";
import { contentAdmin, fail } from "@/lib/content/guard";
import { getSeriesLooks } from "@/lib/content/service";
import { cleanLook, LOOKS_KEY, nativeLook } from "@/lib/content/styles";
import { isSeriesId } from "@/lib/content/types";

/**
 * Stilrichtung und Farbe einer Serie, gilt für alle ihre Ideen ohne eigenes Design. Body: { series, look, tone }.
 * Automatisch geplante Beiträge werden neu angelegt, solange ihre Vorschau noch nicht raus ist.
 */
export async function PATCH(req: Request) {
  if (!(await contentAdmin())) return fail("Keine Berechtigung", 403);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const look = cleanLook(body);
  if (!body || !isSeriesId(body.series) || !look) return fail("Design nicht gefunden");
  const looks = await getSeriesLooks(), base = nativeLook(body.series);
  if (look.look === base.look && look.tone === base.tone) delete looks[body.series];
  else looks[body.series] = look;
  const value = JSON.stringify(looks);
  await prisma.botConfig.upsert({ where: { key: LOOKS_KEY }, create: { key: LOOKS_KEY, value }, update: { value } });
  await clearAutoPosts({ series: body.series, previewedAt: null });
  await runAutopilot().catch(err => console.error("[redaktion] Autopilot nach Änderung am Design", err));
  return NextResponse.json({ ok: true });
}
