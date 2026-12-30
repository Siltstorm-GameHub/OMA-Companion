import { NextResponse } from "next/server";
import { contentAdmin, fail } from "@/lib/content/guard";
import { parseAutopilot } from "@/lib/content/autopilot";
import { clearAutoPosts, getAutopilot, runAutopilot, saveAutopilot } from "@/lib/content/autopilot-run";

/**
 * Autopilot einstellen. Body: { on, days, time, games }. Wer ihn einschaltet, bekommt die Vorschauen.
 * Noch nicht angekündigte Beiträge werden neu geplant, beim Ausschalten fallen alle automatischen weg.
 */
export async function PATCH(req: Request) {
  const user = await contentAdmin();
  if (!user) return fail("Keine Berechtigung", 403);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body.on !== "boolean" || typeof body.games !== "boolean") return fail("Nichts zu ändern");
  if (!Array.isArray(body.days) || body.days.length === 0 || body.days.some(d => !Number.isInteger(d) || d < 1 || d > 7)) return fail("Wähle mindestens einen Tag");
  if (typeof body.time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(body.time)) return fail("Ungültige Uhrzeit");
  const before = await getAutopilot();
  await saveAutopilot({ ...parseAutopilot(JSON.stringify(body)), byId: body.on ? (before.on && before.byId) || user.id : null, lowAt: before.lowAt });
  await clearAutoPosts(body.on ? { previewedAt: null } : {});
  return NextResponse.json(await runAutopilot());
}
