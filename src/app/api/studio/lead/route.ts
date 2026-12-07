import { NextRequest, NextResponse } from "next/server";
import { leadEvents, leadUser } from "@/lib/studio/lead-server";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/studio/lead — Events, die das Mitglied in OMA Hub Studio leiten kann (Ersteller, Captain, Mod/Admin). */
export async function GET(req: NextRequest) {
  const user = await leadUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  return NextResponse.json({ events: await leadEvents(user) }, { headers: NO_STORE });
}
