import { NextRequest, NextResponse } from "next/server";
import {
  cleanupBoardContent,
  cleanupEventClips,
  cleanupEventComments,
  cleanupEventCovers,
} from "@/lib/content-retention";
import { cleanupOldNotifications } from "@/lib/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isAuthorized(req: NextRequest): boolean {
  return req.headers.get("authorization") === `Bearer ${process.env.CRON_SECRET}`;
}

async function step<T>(name: string, fn: () => Promise<T>): Promise<T | { error: string }> {
  try {
    return await fn();
  } catch (err) {
    console.error(`[content-cleanup] Schritt "${name}" fehlgeschlagen:`, err);
    return { error: err instanceof Error ? err.message : "Unbekannter Fehler" };
  }
}

/**
 * Löscht alte Community-Inhalte samt Dateien im Blob-Speicher (Fristen: lib/content-retention-rules.ts):
 *  - Board-Beiträge, Bilder, Clips: 60 Tage nach Veröffentlichung
 *  - Event-Kommentare: 7 Tage nach Abschluss des Events
 *  - eigene Event-/Reihen-Titelbilder und Event-Clips: 60 Tage nach Event-Ende (Ausnahmen: aktive Reihe,
 *    Clip des Monats/Jahres)
 *  - In-App-Benachrichtigungen: gelesen nach 60, ungelesen nach 180 Tagen (lib/notifications.ts)
 * Downloads (hub-downloads/) werden nie angefasst. Läuft täglich (siehe vercel.json), jeder Schritt isoliert.
 */
export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const now = Date.now();
  const board = await step("board", () => cleanupBoardContent(now));
  const eventComments = await step("eventComments", () => cleanupEventComments(now));
  const eventCovers = await step("eventCovers", () => cleanupEventCovers(now));
  const eventClips = await step("eventClips", () => cleanupEventClips(now));
  const notifications = await step("notifications", () => cleanupOldNotifications(now));

  const result = { board, eventComments, eventCovers, eventClips, notifications };
  const hasError = Object.values(result).some((r) => "error" in r);
  return NextResponse.json(result, { status: hasError ? 500 : 200 });
}
