import { NextResponse } from "next/server";
import { requireRole } from "@/lib/roles";
import { runMemberSync } from "@/lib/member-sync";

export const maxDuration = 300;

/** Knopf „Discord abgleichen“ auf „Nutzer & Rollen“. Derselbe Abgleich läuft jeden Montag über api/cron/member-sync. */
export async function POST() {
  await requireRole("admin");
  try {
    return NextResponse.json({ success: true, ...(await runMemberSync("manual")) });
  } catch (err) {
    console.error("[SYNC] Abgleich fehlgeschlagen:", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Abgleich fehlgeschlagen" }, { status: 500 });
  }
}
