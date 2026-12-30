import { NextResponse } from "next/server";
import { contentAdmin, fail } from "@/lib/content/guard";
import { parseAutopilot, pauseEnd } from "@/lib/content/autopilot";
import { clearAutoPosts, getAutopilot, runAutopilot, saveAutopilot } from "@/lib/content/autopilot-run";
import { fromDatetimeLocalBerlin } from "@/lib/time";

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
  await saveAutopilot({ ...parseAutopilot(JSON.stringify(body)), byId: body.on ? (before.on && before.byId) || user.id : null, lowAt: before.lowAt, pausedUntil: before.pausedUntil });
  await clearAutoPosts(body.on ? { previewedAt: null } : {});
  return NextResponse.json(await runAutopilot());
}

/**
 * Pause: Bis dahin postet die App nichts von selbst, auch keine eigenen Beiträge. Body: { until: "YYYY-MM-DD" | null }, null = jetzt weitermachen.
 * Automatische Beiträge aus der Pause fallen weg, ihre Themen kommen danach wieder dran.
 */
export async function POST(req: Request) {
  if (!(await contentAdmin())) return fail("Keine Berechtigung", 403);
  const body = (await req.json().catch(() => null)) as { until?: unknown } | null;
  const now = new Date(), before = await getAutopilot();
  let until: Date;
  if (body?.until === null) {
    if (!pauseEnd(before, now)) return NextResponse.json({ ok: true });
    until = now;
  } else {
    if (typeof body?.until !== "string" || !/^20\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(body.until)) return fail("Wähle einen Tag");
    until = fromDatetimeLocalBerlin(`${body.until}T00:00`);
    if (Number.isNaN(until.getTime()) || until <= now) return fail("Der Tag muss in der Zukunft liegen");
  }
  await saveAutopilot({ ...before, pausedUntil: until.toISOString() });
  await clearAutoPosts(until > now ? { scheduledAt: { lt: until } } : { previewedAt: null });
  await runAutopilot(now).catch(err => console.error("[redaktion] Autopilot nach Pause", err));
  return NextResponse.json({ ok: true });
}
