import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { dismissTip } from "@/lib/office-tips-server";

export const dynamic = "force-dynamic";

/** POST { itemKey } — blendet einen Vorschlag im Büro dauerhaft für diesen User aus. */
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const { itemKey } = await req.json().catch(() => ({}));
  if (typeof itemKey !== "string" || !itemKey || itemKey.length > 200) {
    return NextResponse.json({ error: "itemKey erforderlich" }, { status: 400 });
  }
  await dismissTip(user.id, itemKey);
  return NextResponse.json({ ok: true });
}
