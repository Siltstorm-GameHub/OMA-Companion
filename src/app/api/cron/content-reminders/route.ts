import { NextRequest, NextResponse } from "next/server";
import { sendDueReminders } from "@/lib/content/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Alle 10 Minuten: erinnert an geplante Social-Media-Beiträge, die jetzt gepostet werden sollen. */
export async function GET(req: NextRequest) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await sendDueReminders());
}
