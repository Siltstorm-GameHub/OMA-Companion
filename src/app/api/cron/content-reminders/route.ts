import { NextRequest, NextResponse } from "next/server";
import { pauseEnd } from "@/lib/content/autopilot";
import { getAutopilot, runAutopilot, sendPreviews } from "@/lib/content/autopilot-run";
import { igAccess, keepIgAlive } from "@/lib/content/instagram-account";
import { publishDue } from "@/lib/content/instagram-publish";
import { adminIds, sendDueReminders } from "@/lib/content/service";
import { notifyUsers } from "@/lib/notify-dispatch";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Alle 10 Minuten: Fälliges auf Instagram posten, an Übriges erinnern, Vorschauen schicken. Einmal je Stunde plant der Autopilot nach. */
export async function GET(req: NextRequest) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const now = new Date();
  const failed: string[] = [];
  // Ein Fehler in einem Schritt hält die übrigen nicht auf
  const step = async <T,>(name: string, run: () => Promise<T>) => { try { return await run(); } catch (err) { console.error(`[redaktion] ${name}`, err); failed.push(name); return null; } };
  if (now.getUTCMinutes() < 10) {
    await step("Zugang", async () => { const warning = await keepIgAlive(now); if (warning) await notifyUsers(await adminIds(), "admin", { title: "Instagram-Zugang", body: warning, url: "/admin/redaktion/autopilot" }); });
    await step("Autopilot", () => runAutopilot(now));
  }
  const previews = await step("Vorschau", () => sendPreviews(now));
  const reminders = await step("Erinnerungen", async () => {
    const paused = !!pauseEnd(await getAutopilot(), now);
    return sendDueReminders(now, !paused && !!(await igAccess(now)), paused);
  });
  const instagram = await step("Instagram", () => publishDue(now));
  return NextResponse.json({ ...previews, ...reminders, ...instagram, failed }, { status: failed.length ? 500 : 200 });
}
