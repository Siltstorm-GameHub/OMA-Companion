import { NextRequest, NextResponse } from "next/server";
import { runCoachSessionReminders } from "@/lib/coach-service";
import { closeExpiredIdeas } from "@/lib/visionaer-service";
import { publishDueScheduledPosts } from "@/lib/journalist-service";
import { resolveDuePolls } from "@/lib/post-poll-service";
import { runContentDigest } from "@/lib/content-digest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isAuthorized(req: NextRequest): boolean {
  const auth = req.headers.get("authorization");
  return auth === `Bearer ${process.env.CRON_SECRET}`;
}

/**
 * Tägliche Aufgaben des Community-Boards (Zeitplan siehe vercel.json): Erinnerungen an Trainings,
 * abgelaufene Ideen, geplante Beiträge, fällige Umfragen und die Sammel-Benachrichtigung an Verfasser.
 *
 * Jeder Schritt läuft isoliert: wirft einer, laufen die übrigen trotzdem, und die
 * Antwort enthält den Fehler statt eines pauschalen 500.
 */
async function step<T>(name: string, fn: () => Promise<T>): Promise<T | { error: string }> {
  try {
    return await fn();
  } catch (err) {
    console.error(`[community-board] Schritt "${name}" fehlgeschlagen:`, err);
    return { error: err instanceof Error ? err.message : "Unbekannter Fehler" };
  }
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const coachReminders = await step("coachReminders", () => runCoachSessionReminders());
  const ideas = await step("ideas", () => closeExpiredIdeas());
  const scheduledPosts = await step("scheduledPosts", () => publishDueScheduledPosts());
  const pollResolve = await step("pollResolve", () => resolveDuePolls());
  const contentDigest = await step("contentDigest", () => runContentDigest());

  const result = { coachReminders, ideas, scheduledPosts, pollResolve, contentDigest };
  const hasError = Object.values(result).some(r => "error" in r);
  return NextResponse.json(result, { status: hasError ? 500 : 200 });
}
