import { NextRequest, NextResponse } from "next/server";
import { runMemberSync } from "@/lib/member-sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

function isAuthorized(req: NextRequest): boolean {
  return req.headers.get("authorization") === `Bearer ${process.env.CRON_SECRET}`;
}

// Wöchentlicher Mitglieder-Abgleich mit Discord (montags 04:15 UTC, siehe vercel.json). Ergebnis und Fehler
// stehen auf „Nutzer & Rollen“ neben dem Knopf.
export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const counts = await runMemberSync("auto");
    console.log("[SYNC] Cron member-sync", JSON.stringify(counts));
    return NextResponse.json(counts);
  } catch (err) {
    console.error("[SYNC] Cron member-sync fehlgeschlagen:", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Abgleich fehlgeschlagen" }, { status: 500 });
  }
}
