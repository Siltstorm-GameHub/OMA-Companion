import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { markBoardSeen } from "@/lib/board-news-server";

/** Community-Board geöffnet: "Neu seit deinem letzten Besuch" auf der Startseite zurücksetzen */
export async function POST() {
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  await markBoardSeen(me.id);
  return NextResponse.json({ ok: true });
}
